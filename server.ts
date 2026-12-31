import express, { Request, Response } from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import {
  GameMode,
  IntensityLevel,
  Question,
  Player,
  PlayerStats,
  Case,
  RoomState,
  WsMessage,
  HonorTitle,
  CaseScoreBreakdown,
} from './src/types/game.ts';
import { parseCsvQuestions, formatQuestionToCsvRow } from './src/utils/csvParser.ts';

const ROOT_DIR = process.cwd();
const PUBLIC_CSV_PATH = path.resolve(ROOT_DIR, 'public/assets/aistudio/preguntas_fuego_7636ab31.csv');
const DIST_CSV_PATH = path.resolve(ROOT_DIR, 'dist/assets/aistudio/preguntas_fuego_7636ab31.csv');
const CSV_FILE_PATH = fs.existsSync(PUBLIC_CSV_PATH) ? PUBLIC_CSV_PATH : DIST_CSV_PATH;

// Load questions from CSV
let questionsDatabase: Question[] = [];

function loadQuestions() {
  try {
    if (fs.existsSync(CSV_FILE_PATH)) {
      const content = fs.readFileSync(CSV_FILE_PATH, 'utf-8');
      questionsDatabase = parseCsvQuestions(content);
      console.log(`Loaded ${questionsDatabase.length} questions from CSV.`);
    } else {
      console.warn(`CSV file not found at ${CSV_FILE_PATH}`);
    }
  } catch (err) {
    console.error('Error loading questions CSV:', err);
  }
}

loadQuestions();

const SUSPENSE_PHRASES = [
  'El Supremo está sopesando las consecuencias de su inminente veredicto...',
  'Analizando lealtades rotas, hipocresías y sesgos familiares...',
  'El banquillo suda frío mientras el mazo de la justicia se prepara...',
  'Calibrando el nivel de traición y verdades incómodas en el aire...',
  'Un silencio sepulcral cae sobre la mesa mientras el Supremo juzga...',
  '¿Decisión puramente honesta o venganza premeditada? Pronto lo sabremos...',
  'Los acusados ensayan miradas de inocencia poco convincentes...',
  'Consultando con su conciencia... y con sus viejos rencores acumulados...',
];

interface ConnectedClient {
  ws: WebSocket;
  roomCode: string;
  playerId?: string;
  isTv: boolean;
  watchingRoomCode?: string;
}

const clients = new Set<ConnectedClient>();
const rooms = new Map<string, RoomState>();
const exposureTimers = new Map<string, NodeJS.Timeout>();
const verdictTimers = new Map<string, NodeJS.Timeout>();

const VERDICT_COUNTDOWN_MS = 3000;
const VERDICT_TIMEOUT_GRACE_MS = 200;

function clearExposureTimer(roomCode: string) {
  const existing = exposureTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    exposureTimers.delete(roomCode);
  }
}

function clearVerdictTimer(roomCode: string) {
  const existing = verdictTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    verdictTimers.delete(roomCode);
  }
  const room = rooms.get(roomCode);
  if (room) {
    room.verdictDeadline = undefined;
  }
}

function scheduleVerdictReveal(room: RoomState) {
  if (room.mode !== 'competitivo') return;
  if (verdictTimers.has(room.code)) return;

  const currentCase = room.casesQueue[room.currentCaseIndex];
  if (!currentCase || !currentCase.verdict || currentCase.status === 'resolved') return;

  const adivinadorIds = room.players.map((p) => p.id).filter((id) => id !== currentCase.supremoId);
  const hasPendingGuessers = adivinadorIds.some((id) => currentCase.guesses[id] === undefined);
  if (!hasPendingGuessers) return;

  const targetCaseId = currentCase.caseId;
  room.verdictDeadline = Date.now() + VERDICT_COUNTDOWN_MS;

  const timer = setTimeout(() => {
    verdictTimers.delete(room.code);
    const activeRoom = rooms.get(room.code);
    if (!activeRoom) return;

    const activeCase = activeRoom.casesQueue[activeRoom.currentCaseIndex];
    if (
      !activeCase ||
      activeCase.caseId !== targetCaseId ||
      activeCase.status === 'resolved' ||
      (activeRoom.stage !== 'exposicion' && activeRoom.stage !== 'suspenso')
    ) {
      activeRoom.verdictDeadline = undefined;
      return;
    }

    activeRoom.verdictDeadline = undefined;
    resolveCaseScoring(activeCase, activeRoom);
    activeRoom.stage = 'resolucion';
    activeRoom.revealStage = 'respuestas';
    broadcastRoom(activeRoom.code);
  }, VERDICT_COUNTDOWN_MS + VERDICT_TIMEOUT_GRACE_MS);

  verdictTimers.set(room.code, timer);
}

function getDefaultImplicados(players: Player[], supremoId: string): string[] {
  const excludingSupremo = players
    .filter((p) => p.id !== supremoId)
    .map((p) => p.id);
  if (excludingSupremo.length >= 2) return excludingSupremo;

  return players.map((p) => p.id);
}

function scheduleRoundExposure(room: RoomState) {
  if (exposureTimers.has(room.code)) return;

  room.casesQueue.sort(() => Math.random() - 0.5);
  room.currentCaseIndex = 0;

  const timer = setTimeout(() => {
    exposureTimers.delete(room.code);
    const activeRoom = rooms.get(room.code);
    if (activeRoom && activeRoom.stage === 'propuesta_cruzada') {
      activeRoom.stage = 'exposicion';
      activeRoom.suspensePhrase = pickRandomSuspensePhrase();
      broadcastRoom(activeRoom.code);
    }
  }, 5200);

  exposureTimers.set(room.code, timer);
}

function generateUniqueRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  let attempts = 0;
  do {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    attempts++;
  } while (rooms.has(code) && attempts < 100);
  return code;
}

function generateSuggestedPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sendError(ws: WebSocket, message: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'error', payload: { message } }));
  }
}

function sendRoomAvatars(ws: WebSocket, roomCode: string) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const code = (roomCode || '').toUpperCase().trim();
  const room = rooms.get(code);
  const payload: WsMessage = {
    type: 'room_avatars',
    payload: {
      roomCode: code,
      exists: !!room,
      takenAvatars: room ? room.players.map((p) => p.avatar) : [],
    },
  };
  ws.send(JSON.stringify(payload));
}

function broadcastRoomAvatars(roomCode: string) {
  const code = (roomCode || '').toUpperCase().trim();
  const room = rooms.get(code);
  const payload: WsMessage = {
    type: 'room_avatars',
    payload: {
      roomCode: code,
      exists: !!room,
      takenAvatars: room ? room.players.map((p) => p.avatar) : [],
    },
  };
  const msgStr = JSON.stringify(payload);

  for (const client of clients) {
    if (client.watchingRoomCode === code && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msgStr);
    }
  }
}

function broadcastRoom(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;
  room.lastUpdateTimestamp = Date.now();

  const payload: WsMessage = {
    type: 'room_state',
    payload: room,
  };
  const msgStr = JSON.stringify(payload);

  for (const client of clients) {
    if (client.roomCode === roomCode && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msgStr);
    }
  }
}

function pickRandomSuspensePhrase(): string {
  return SUSPENSE_PHRASES[Math.floor(Math.random() * SUSPENSE_PHRASES.length)];
}

// Generates derangement/circular mapping so every player is Provocador for a distinct Supremo
function assignCrossRoles(players: Player[]): Record<string, string> {
  const map: Record<string, string> = {};
  const n = players.length;
  if (n < 2) return map;

  // Shuffle players order
  const shuffled = [...players].sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) {
    const provocador = shuffled[i];
    const supremo = shuffled[(i + 1) % n];
    map[provocador.id] = supremo.id;
  }
  return map;
}

function createEmptyStats(timesAsProvocador = 0): PlayerStats {
  return {
    correctGuesses: 0,
    totalGuesses: 0,
    timesAsSupremo: 0,
    fooledGuesses: 0,
    totalAdivinadoresFaced: 0,
    timesAsProvocador,
    debatesTriggered: 0,
    roundsPlayed: 0,
    splitScoreSum: 0,
    splitCasesCount: 0,
    obviousPenalties: 0,
    chaosCases: 0,
  };
}

// Evaluates scores according to the agreed balanced competitive scoring rules
function resolveCaseScoring(c: Case, room: RoomState) {
  if (room.mode === 'libre') {
    c.status = 'resolved';
    return;
  }

  const { question, supremoId, provocadorId, verdict, guesses } = c;
  const adivinadorIds = room.players.map((p) => p.id).filter((id) => id !== supremoId);
  const guesserCount = adivinadorIds.length; // A = N - 1
  const penalty = Math.floor(guesserCount / 2); // floor(A / 2)

  const scoreMap: Record<string, CaseScoreBreakdown> = {};

  // Initialize breakdown for all participants
  room.players.forEach((p) => {
    let role: 'supremo' | 'adivinador' | 'provocador' | 'implicado' = 'implicado';
    if (p.id === supremoId) role = 'supremo';
    else if (p.id === provocadorId) role = 'provocador';
    else if (adivinadorIds.includes(p.id)) role = 'adivinador';

    scoreMap[p.id] = {
      playerId: p.id,
      points: 0,
      role,
      reasons: [],
    };
  });

  const supremo = room.players.find((p) => p.id === supremoId);
  const provocador = room.players.find((p) => p.id === provocadorId);
  const getName = (id: string) => room.players.find((p) => p.id === id)?.name || 'un jugador';
  const supremoName = supremo?.name || 'el Supremo';
  const ptWord = (n: number) => (Math.abs(n) === 1 ? 'pt' : 'pts');

  const submittedCount = adivinadorIds.filter((id) => guesses[id] !== undefined).length;
  let aciertosCount = 0;
  let fallosCount = 0;

  if (question.tipo === 'eleccion') {
    const correctVerdict = typeof verdict === 'string' ? verdict : (verdict?.[0] || '');
    const chosenName = getName(correctVerdict);

    for (const adivId of adivinadorIds) {
      const hasGuess = guesses[adivId] !== undefined;
      const playerGuess = hasGuess
        ? (typeof guesses[adivId] === 'string' ? guesses[adivId] : (guesses[adivId]?.[0] || ''))
        : '';
      const player = room.players.find((p) => p.id === adivId);
      if (player) player.stats.totalGuesses++;

      if (hasGuess && playerGuess && playerGuess === correctVerdict) {
        aciertosCount++;
        scoreMap[adivId].points = 1;
        scoreMap[adivId].reasons.push(
          `¡Adivinaste! Predijiste que ${supremoName} elegiría a ${chosenName} y acertaste (+1 pt).`
        );
        if (player) player.stats.correctGuesses++;
      } else {
        fallosCount++;
        const guessedName = getName(playerGuess);
        scoreMap[adivId].reasons.push(
          hasGuess
            ? `No coincidiste: apostaste por ${guessedName}, pero ${supremoName} eligió a ${chosenName} (0 pts).`
            : `Se acabó el tiempo antes de que enviaras tu predicción, así que cuenta como fallo (0 pts).`
        );
      }
    }
  } else {
    // Ranking Question
    const officialRanking = Array.isArray(verdict) ? verdict : [verdict || ''];
    const K = officialRanking.length;
    const firstOfficial = officialRanking[0];
    const lastOfficial = officialRanking[K - 1];
    const firstOfficialName = getName(firstOfficial);
    const lastOfficialName = getName(lastOfficial);

    for (const adivId of adivinadorIds) {
      const hasGuess = guesses[adivId] !== undefined;
      const guessArray = hasGuess
        ? (Array.isArray(guesses[adivId])
            ? (guesses[adivId] as string[])
            : [guesses[adivId] as string])
        : [];
      const player = room.players.find((p) => p.id === adivId);
      if (player) player.stats.totalGuesses++;

      if (!hasGuess) {
        fallosCount++;
        scoreMap[adivId].reasons.push(
          'Se acabó el tiempo antes de que enviaras tu ordenamiento, así que cuenta como fallo (0 pts).'
        );
        continue;
      }

      const firstMatch = K >= 2 && Boolean(guessArray[0]) && guessArray[0] === firstOfficial;
      const lastMatch = K >= 2 && Boolean(guessArray[K - 1]) && guessArray[K - 1] === lastOfficial;
      const isExtremeMatch = firstMatch && lastMatch;

      if (!isExtremeMatch) {
        fallosCount++;
        const midMatched = K > 3
          ? officialRanking
              .slice(1, K - 1)
              .filter((id, idx) => guessArray[idx + 1] === id).length
          : 0;

        if (firstMatch && !lastMatch) {
          scoreMap[adivId].reasons.push(
            `Fallo (0 pts): acertaste el 1º (${firstOfficialName}), pero fallaste el último lugar (era ${lastOfficialName}). Para sumar necesitas acertar ambos extremos.`
          );
        } else if (!firstMatch && lastMatch) {
          scoreMap[adivId].reasons.push(
            `Fallo (0 pts): acertaste el último lugar (${lastOfficialName}), pero fallaste el 1º (era ${firstOfficialName}). Para sumar necesitas acertar ambos extremos.`
          );
        } else {
          scoreMap[adivId].reasons.push(
            `Fallo (0 pts): no coincidieron ni el 1º (${firstOfficialName}) ni el último lugar (${lastOfficialName}) del ordenamiento de ${supremoName}.`
          );
        }
        if (midMatched > 0) {
          scoreMap[adivId].reasons.push(
            `Acertaste ${midMatched} ${midMatched === 1 ? 'posición' : 'posiciones'} de en medio, pero no cuentan sin ambos extremos.`
          );
        }
        continue;
      }

      // Acierto (at least both extremes matched)
      aciertosCount++;
      if (player) player.stats.correctGuesses++;

      if (K <= 3) {
        // Small tables (2 or 3 players): auto-completes once extremes match, so always +1 pt
        scoreMap[adivId].points = 1;
        scoreMap[adivId].reasons.push(
          `¡Acertaste! Coincidiste en ambos extremos: 1º (${firstOfficialName}) y ${K}º (${lastOfficialName}) (+1 pt). En tablas de ${K} jugadores se otorga 1 pt base porque las demás posiciones quedan definidas solas.`
        );
      } else {
        const matchedMiddle: string[] = [];
        for (let idx = 1; idx < K - 1; idx++) {
          if (guessArray[idx] && guessArray[idx] === officialRanking[idx]) {
            matchedMiddle.push(`${idx + 1}º (${getName(officialRanking[idx])})`);
          }
        }
        const midCount = matchedMiddle.length;
        const isTotalMatch = midCount === K - 2;

        if (isTotalMatch) {
          scoreMap[adivId].points = K;
          scoreMap[adivId].reasons.push(
            `¡Acierto total (+${K} pts)! Ordenaste exactamente las ${K} posiciones de ${supremoName}.`
          );
        } else {
          const totalPts = 1 + midCount;
          scoreMap[adivId].points = totalPts;
          scoreMap[adivId].reasons.push(
            `+1 pt por acertar ambos extremos: 1º (${firstOfficialName}) y ${K}º (${lastOfficialName}).`
          );
          if (midCount > 0) {
            scoreMap[adivId].reasons.push(
              `+${midCount} ${ptWord(midCount)} extra por acertar también: ${matchedMiddle.join(', ')}.`
            );
          }
        }
      }
    }
  }

  // Apply Obviedad / Caos / Normal resolution (same logic for Elección and Ranking)
  const isAllTimedOut = guesserCount > 0 && submittedCount === 0;
  const isChaos = guesserCount > 0 && submittedCount > 0 && aciertosCount === 0;
  const isObvious = guesserCount > 0 && aciertosCount === guesserCount;

  if (supremo) {
    supremo.stats.timesAsSupremo++;
    supremo.stats.fooledGuesses += fallosCount;
    supremo.stats.totalAdivinadoresFaced += guesserCount;
  }

  if (provocador && guesserCount > 0 && submittedCount > 0) {
    // 1.0 = perfect 50/50 split between hits and misses; 0.0 = unanimous (Caos or Obviedad)
    const caseSplit = 1 - Math.abs(aciertosCount - fallosCount) / guesserCount;
    provocador.stats.splitScoreSum += caseSplit;
    provocador.stats.splitCasesCount++;
    if (isObvious) {
      provocador.stats.obviousPenalties++;
    } else if (isChaos) {
      provocador.stats.chaosCases++;
    }
  }

  if (isAllTimedOut) {
    scoreMap[supremoId].points = 0;
    scoreMap[supremoId].reasons.push(
      'Nadie alcanzó a responder antes de que terminara el tiempo, así que no recibes puntos ni Castigo por Caos (0 pts).'
    );
  } else if (isChaos) {
    // Supremo gets NO points from failed guesses, ONLY -floor(A / 2)
    scoreMap[supremoId].points = -penalty;
    scoreMap[supremoId].reasons.push(
      `Castigo por Caos (-${penalty} ${ptWord(penalty)}): Ningún jugador coincidió contigo; por sospecha de que no respondiste honestamente no sumas los fallos y recibes una penalización.`
    );
  } else if (isObvious) {
    // Every guesser achieved at least basic hit:
    // - Other guessers keep their points
    // - Provocador loses their case points and receives -floor(A / 2)
    // - Supremo earns +1 pt for honesty (stealing Provocador's point)
    scoreMap[supremoId].points = 1;
    scoreMap[supremoId].reasons.push(
      `+1 pt por honestidad: toda la mesa acertó, así que le robaste el punto al Provocador (${getName(provocadorId)}) por hacer un caso demasiado obvio.`
    );

    if (scoreMap[provocadorId]) {
      scoreMap[provocadorId].points = -penalty;
      scoreMap[provocadorId].reasons = [
        `Castigo por Obviedad (-${penalty} ${ptWord(penalty)}): Toda la sala acertó tu ${question.tipo === 'ranking' ? 'ranking (mínimo extremos)' : 'pregunta'}. Perdiste tus puntos de este caso (tu punto pasó a ${supremoName}) y recibes una penalización por hacerlo demasiado obvio.`,
      ];
    }
  } else {
    // Normal case: Supremo gets +1 pt for each guesser who failed
    scoreMap[supremoId].points = fallosCount;
    if (fallosCount > 0) {
      scoreMap[supremoId].reasons.push(
        `+${fallosCount} ${ptWord(fallosCount)} porque ${fallosCount} de ${guesserCount} jugadores fallaron (${aciertosCount} ${aciertosCount === 1 ? 'acierto' : 'aciertos'}).`
      );
    }
  }

  // Commit final round points to cumulative player totals (negative totals allowed)
  room.players.forEach((p) => {
    const breakdown = scoreMap[p.id];
    if (breakdown) {
      p.score += breakdown.points;
    }
  });

  c.scoresAwarded = scoreMap;
  c.status = 'resolved';
}

function calculateHonorTitles(room: RoomState): HonorTitle[] {
  const titles: HonorTitle[] = [];
  const players = room.players;
  if (players.length === 0) return titles;

  // 1. "El Psicólogo de la Célula": Mayor % de aciertos adivinando Supremos
  let bestPsychologist = players[0];
  let highestRatio = -1;
  players.forEach((p) => {
    const ratio = p.stats.totalGuesses > 0 ? (p.stats.correctGuesses / p.stats.totalGuesses) : 0;
    if (ratio > highestRatio) {
      highestRatio = ratio;
      bestPsychologist = p;
    }
  });

  titles.push({
    title: 'El Psicólogo de la Célula',
    subtitle: 'Lee la mente del grupo antes de que hablen',
    winnerPlayerId: bestPsychologist.id,
    winnerPlayerName: bestPsychologist.name,
    winnerAvatar: bestPsychologist.avatar,
    metricLabel: 'Tasa de Acierto Psicológico',
    metricValue: `${Math.round(highestRatio * 100)}% (${bestPsychologist.stats.correctGuesses}/${bestPsychologist.stats.totalGuesses || 1})`,
    description: 'Nadie puede esconderle nada. Descifró la moral y los sesgos de cada Supremo con precisión quirúrgica.',
    icon: '🧠',
  });

  // 2. "El Provocador Serial": Quien mejor dividió a la mesa entre aciertos y fallos (cercano a 50/50)
  const hasCompetitiveCases = players.some((p) => p.stats.splitCasesCount > 0);
  let bestProvocateur = players[0];
  let bestAvgSplit = 0;

  if (hasCompetitiveCases) {
    const EPS = 1e-6;
    const getAvgSplit = (p: Player) =>
      p.stats.splitCasesCount > 0 ? p.stats.splitScoreSum / p.stats.splitCasesCount : -1;

    const candidates = players.filter((p) => p.stats.splitCasesCount > 0);
    candidates.sort((a, b) => {
      const diffSplit = getAvgSplit(b) - getAvgSplit(a);
      if (Math.abs(diffSplit) > EPS) return diffSplit;
      if (a.stats.obviousPenalties !== b.stats.obviousPenalties) {
        return a.stats.obviousPenalties - b.stats.obviousPenalties;
      }
      if (a.stats.chaosCases !== b.stats.chaosCases) {
        return a.stats.chaosCases - b.stats.chaosCases;
      }
      return b.stats.splitCasesCount - a.stats.splitCasesCount;
    });

    const top = candidates[0];
    const topSplit = getAvgSplit(top);
    const tied = candidates.filter(
      (p) =>
        Math.abs(getAvgSplit(p) - topSplit) <= EPS &&
        p.stats.obviousPenalties === top.stats.obviousPenalties &&
        p.stats.chaosCases === top.stats.chaosCases &&
        p.stats.splitCasesCount === top.stats.splitCasesCount
    );
    bestProvocateur = tied[Math.floor(Math.random() * tied.length)];
    bestAvgSplit = Math.max(0, getAvgSplit(bestProvocateur));

    titles.push({
      title: 'El Provocador Serial',
      subtitle: 'El pirómano de la incomodidad divertida',
      winnerPlayerId: bestProvocateur.id,
      winnerPlayerName: bestProvocateur.name,
      winnerAvatar: bestProvocateur.avatar,
      metricLabel: 'División de la Mesa',
      metricValue: `${Math.round(bestAvgSplit * 100)}% dividida`,
      description: 'Sus dilemas partieron a la mesa en dos: logró la mezcla más reñida entre aciertos y fallos, sin caer en lo obvio.',
      icon: '🔥',
    });
  } else {
    const maxCases = Math.max(...players.map((p) => p.stats.timesAsProvocador));
    const tied = players.filter((p) => p.stats.timesAsProvocador === maxCases);
    bestProvocateur = tied[Math.floor(Math.random() * tied.length)];

    titles.push({
      title: 'El Provocador Serial',
      subtitle: 'El pirómano de la incomodidad divertida',
      winnerPlayerId: bestProvocateur.id,
      winnerPlayerName: bestProvocateur.name,
      winnerAvatar: bestProvocateur.avatar,
      metricLabel: 'Nivel de Incendio Social',
      metricValue: `${bestProvocateur.stats.timesAsProvocador} ${bestProvocateur.stats.timesAsProvocador === 1 ? 'caso lanzado' : 'casos lanzados'}`,
      description: 'Armó los banquillos más letales y puso a sudar frío a toda la mesa con sus dilemas.',
      icon: '🔥',
    });
  }

  // 3. "El Supremo Impredecible": Mayor % de la mesa que falló ante su veredicto (arquitecto del caos)
  let mostUnpredictable = players[0];
  let highestDeceptionRate = -1;
  players.forEach((p) => {
    const rate = p.stats.totalAdivinadoresFaced > 0
      ? (p.stats.fooledGuesses / p.stats.totalAdivinadoresFaced)
      : 0;
    if (rate > highestDeceptionRate) {
      highestDeceptionRate = rate;
      mostUnpredictable = p;
    }
  });

  titles.push({
    title: 'El Supremo Impredecible',
    subtitle: 'Arquitecto absoluto del caos y la duda',
    winnerPlayerId: mostUnpredictable.id,
    winnerPlayerName: mostUnpredictable.name,
    winnerAvatar: mostUnpredictable.avatar,
    metricLabel: 'Víctimas Despistadas',
    metricValue: `${mostUnpredictable.stats.fooledGuesses} ${mostUnpredictable.stats.fooledGuesses === 1 ? 'adivinador burlado' : 'adivinadores burlados'}`,
    description: 'Nadie supo qué esperar de su moral. Descolocó al grupo y cosechó puntos en el desconcierto.',
    icon: '🎭',
  });

  // 4. "El Cómplice del Caos": Puntaje más equilibrado que operó con astucia en las sombras
  const avgScore = players.reduce((sum, p) => sum + p.score, 0) / players.length;
  let bestAccomplice = players[0];
  let minDiffFromMean = Infinity;
  players.forEach((p) => {
    const diff = Math.abs(p.score - avgScore);
    if (diff < minDiffFromMean && p.id !== bestPsychologist.id) {
      minDiffFromMean = diff;
      bestAccomplice = p;
    }
  });

  titles.push({
    title: 'El Cómplice del Caos',
    subtitle: 'Maestro de las sombras y el bajo perfil',
    winnerPlayerId: bestAccomplice.id,
    winnerPlayerName: bestAccomplice.name,
    winnerAvatar: bestAccomplice.avatar,
    metricLabel: 'Equilibrio Táctico',
    metricValue: `${bestAccomplice.score} ${Math.abs(bestAccomplice.score) === 1 ? 'pt acumulado' : 'pts acumulados'}`,
    description: 'Sin levantar sospechas ni escándalos, navegó las aguas del conflicto social con astucia silenciosa.',
    icon: '🕵️',
  });

  return titles;
}

// Check if all players for current case have submitted
function checkCaseProgress(room: RoomState) {
  const currentCase = room.casesQueue[room.currentCaseIndex];
  if (!currentCase) return;

  const hasSupremoVote = !!currentCase.verdict;
  const adivinadorIds = room.players.map((p) => p.id).filter((id) => id !== currentCase.supremoId);

  // In 'libre' mode, only the Supremo needs to submit
  // In 'competitivo' mode, both Supremo and all Adivinadores submit
  const allAdivinadoresDone =
    room.mode === 'libre' ||
    adivinadorIds.every((id) => currentCase.guesses[id] !== undefined);

  if (hasSupremoVote && allAdivinadoresDone) {
    clearVerdictTimer(room.code);
    resolveCaseScoring(currentCase, room);
    room.stage = 'resolucion';
    room.revealStage = 'respuestas';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // API Endpoints
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  // Master questions endpoint with filters
  app.get('/api/questions', (req: Request, res: Response) => {
    const nivel = req.query.nivel as string;
    const tipo = req.query.tipo as string;
    const search = (req.query.search as string || '').toLowerCase();

    let filtered = questionsDatabase;
    if (nivel) {
      filtered = filtered.filter((q) => q.nivel === nivel);
    }
    if (tipo) {
      filtered = filtered.filter((q) => q.tipo === tipo);
    }
    if (search) {
      filtered = filtered.filter((q) => q.texto_pregunta.toLowerCase().includes(search));
    }

    res.json({
      total: filtered.length,
      questions: filtered,
    });
  });

  // Physical persistence into CSV file (GDD Section 7)
  app.post('/api/questions/save', (req: Request, res: Response) => {
    const { nivel, tipo, texto_pregunta, authorName } = req.body;
    if (!texto_pregunta || !nivel || !tipo) {
      return res.status(400).json({ error: 'Faltan campos requeridos: nivel, tipo, texto_pregunta' });
    }

    const nextId = questionsDatabase.length > 0
      ? Math.max(...questionsDatabase.map((q) => q.id)) + 1
      : 1;

    const newQuestion: Question = {
      id: nextId,
      nivel: nivel as IntensityLevel,
      tipo: tipo as ('eleccion' | 'ranking'),
      texto_pregunta: texto_pregunta.trim(),
      custom: true,
      authorName: authorName || 'Mesa Anónima',
    };

    questionsDatabase.push(newQuestion);

    // Physically append to CSV
    try {
      const csvRow = '\n' + formatQuestionToCsvRow(newQuestion);
      fs.appendFileSync(CSV_FILE_PATH, csvRow, 'utf-8');
      console.log(`Saved new question #${nextId} to ${CSV_FILE_PATH}`);
      return res.json({ success: true, question: newQuestion });
    } catch (err) {
      console.error('Error writing question to CSV file:', err);
      return res.status(500).json({ error: 'Error al persistir en archivo CSV físico' });
    }
  });

  // Export live question bank (base + custom saved during runtime) as downloadable CSV
  app.get('/api/questions/export', (_req: Request, res: Response) => {
    const header = 'id,nivel,tipo,texto_pregunta';
    const rows = questionsDatabase.map((q) => formatQuestionToCsvRow(q));
    const csvContent = [header, ...rows].join('\n') + '\n';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="preguntas_fuego_amigo.csv"');
    res.send(csvContent);
  });

  // Suggest unique room code & PIN
  app.get('/api/rooms/suggest', (_req: Request, res: Response) => {
    res.json({
      code: generateUniqueRoomCode(),
      pin: generateSuggestedPin(),
    });
  });

  // Check if room code is available
  app.get('/api/rooms/check/:code', (req: Request, res: Response) => {
    const code = (req.params.code || '').toUpperCase().trim();
    if (!code) {
      return res.json({ available: false });
    }
    res.json({ available: !rooms.has(code) });
  });

  // Taken avatars for a room (used on join screen before authenticating)
  app.get('/api/rooms/:code/avatars', (req: Request, res: Response) => {
    const code = (req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      return res.json({ roomCode: code, exists: false, takenAvatars: [] });
    }
    res.json({
      roomCode: code,
      exists: true,
      takenAvatars: room.players.map((p) => p.avatar),
    });
  });

  // Room status endpoint
  app.get('/api/room/:code', (req: Request, res: Response) => {
    const code = (req.params.code || '').toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      return res.status(404).json({ error: 'Sala no encontrada' });
    }
    res.json(room);
  });

  // WebSocket Server Handler
  wss.on('connection', (ws: WebSocket) => {
    let clientInfo: ConnectedClient = {
      ws,
      roomCode: '',
      isTv: false,
    };
    clients.add(clientInfo);

    ws.on('message', (raw: string) => {
      try {
        const msg: WsMessage = JSON.parse(raw);
        const { type, payload } = msg;

        if (type === 'create_room') {
          const requestedCode = (payload?.roomCode || '').toUpperCase().trim().replace(/[^A-Z0-9]/g, '');
          const code = requestedCode || generateUniqueRoomCode();
          const pin = (payload?.pin || '').trim() || generateSuggestedPin();
          const mode: GameMode = payload?.mode || 'libre';

          if (code.length < 3) {
            sendError(ws, 'El código de la sala debe tener al menos 3 caracteres alfanuméricos.');
            return;
          }
          if (rooms.has(code)) {
            sendError(ws, `El código "${code}" ya está en uso por otra sala activa. Elige otro.`);
            return;
          }
          if (pin.length < 3) {
            sendError(ws, 'El PIN debe tener al menos 3 caracteres.');
            return;
          }

          const newRoom: RoomState = {
            code,
            pin,
            mode,
            activeLevels: (payload?.activeLevels && payload.activeLevels.length > 0)
              ? payload.activeLevels
              : ['verde', 'amarillo', 'naranja', 'rojo'],
            stage: 'lobby',
            players: [],
            hostPlayerId: '',
            roundNumber: 1,
            totalRounds: mode === 'competitivo' ? (payload?.totalRounds || 5) : 1,
            casesQueue: [],
            currentCaseIndex: 0,
            suspensePhrase: SUSPENSE_PHRASES[0],
            assignmentMap: {},
            usedQuestionIds: [],
            lastUpdateTimestamp: Date.now(),
          };

          rooms.set(code, newRoom);
          clientInfo.roomCode = code;
          clientInfo.isTv = true;
          broadcastRoom(code);
        } else if (type === 'watch_room_avatars') {
          const code = (payload?.roomCode || '').toUpperCase().trim();
          clientInfo.watchingRoomCode = code;
          sendRoomAvatars(ws, code);
        } else if (type === 'join') {
          const { roomCode, pin, player, isTv, playerId } = payload;
          const code = (roomCode || '').toUpperCase().trim();
          const room = rooms.get(code);

          if (!room) {
            if (!isTv) {
              sendError(ws, `La sala "${code}" no existe o aún no ha sido creada.`);
            }
            return;
          }

          if (!isTv && player) {
            let existing = room.players.find((p) => p.id === (playerId || ''));
            if (!existing && playerId) {
              existing = room.players.find((p) => p.name.toLowerCase() === player.name.toLowerCase());
            }

            // Validate PIN for new joins
            if (!existing && room.pin && (pin || '').trim().toUpperCase() !== room.pin.trim().toUpperCase()) {
              sendError(ws, 'PIN incorrecto. Verifica el PIN que aparece en la Smart TV.');
              return;
            }

            // Enforce unique avatar per room for new joins
            if (!existing) {
              const chosenAvatar = player.avatar || '🔥';
              const avatarTaken = room.players.some((p) => p.avatar === chosenAvatar);
              if (avatarTaken) {
                sendError(ws, 'Ese avatar ya fue elegido por otro jugador. Selecciona uno disponible.');
                sendRoomAvatars(ws, code);
                return;
              }

              const newPlayerId = playerId || 'p_' + Math.random().toString(36).substring(2, 9);
              const isFirst = room.players.length === 0;
              const newPlayer: Player = {
                id: newPlayerId,
                name: player.name.trim() || `Jugador ${room.players.length + 1}`,
                avatar: chosenAvatar,
                isHost: isFirst,
                score: 0,
                connected: true,
                stayPending: false,
                stats: createEmptyStats(0),
              };
              if (isFirst) {
                room.hostPlayerId = newPlayerId;
              }
              room.players.push(newPlayer);
              clientInfo.roomCode = code;
              clientInfo.isTv = false;
              clientInfo.playerId = newPlayerId;
              clientInfo.watchingRoomCode = undefined;
              broadcastRoomAvatars(code);
            } else {
              existing.connected = true;
              clientInfo.roomCode = code;
              clientInfo.isTv = false;
              clientInfo.playerId = existing.id;
              clientInfo.watchingRoomCode = undefined;
            }
          } else {
            clientInfo.roomCode = code;
            clientInfo.isTv = !!isTv;
          }

          broadcastRoom(code);
        } else if (type === 'set_config') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && room.stage === 'lobby') {
            if (payload.mode) {
              room.mode = payload.mode;
              if (payload.mode === 'competitivo' && (!room.totalRounds || room.totalRounds < 1)) {
                room.totalRounds = 5;
              }
            }
            if (payload.activeLevels && payload.activeLevels.length > 0) {
              room.activeLevels = payload.activeLevels;
            }
            if (payload.totalRounds && payload.totalRounds >= 1) {
              room.totalRounds = Math.min(9, Math.max(1, Math.floor(payload.totalRounds)));
            }
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'start_game') {
          const room = rooms.get(clientInfo.roomCode);
          const allConfirmed = room ? room.players.every((p) => !p.stayPending) : false;
          if (room && room.players.length >= 5 && allConfirmed) {
            clearExposureTimer(room.code);
            room.stage = 'propuesta_cruzada';
            room.casesQueue = [];
            room.currentCaseIndex = 0;
            room.assignmentMap = assignCrossRoles(room.players);

            room.players.forEach((p) => {
              p.isReady = false;
              p.stats.timesAsProvocador++;
            });

            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'submit_proposal') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && clientInfo.playerId) {
            const provocadorId = clientInfo.playerId;
            const supremoId = room.assignmentMap[provocadorId];
            const alreadySubmitted = room.casesQueue.some((c) => c.provocadorId === provocadorId);

            if (supremoId && !alreadySubmitted) {
              const filteredImplicados = Array.isArray(payload.implicadosIds)
                ? payload.implicadosIds.filter((id: string) => id !== supremoId && room.players.some((p) => p.id === id))
                : [];
              const implicados = filteredImplicados.length >= 2
                ? filteredImplicados
                : getDefaultImplicados(room.players, supremoId);

              const newCase: Case = {
                caseId: 'case_' + Math.random().toString(36).substring(2, 9),
                provocadorId,
                supremoId,
                question: payload.question,
                implicadosIds: implicados,
                guesses: {},
                status: 'waiting',
              };

              room.casesQueue.push(newCase);
              room.usedQuestionIds.push(payload.question.id);

              const player = room.players.find((p) => p.id === provocadorId);
              if (player) player.isReady = true;

              if (room.casesQueue.length >= room.players.length) {
                scheduleRoundExposure(room);
              }

              broadcastRoom(clientInfo.roomCode);
            }
          }
        } else if (type === 'start_exposure') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            clearExposureTimer(room.code);
            clearVerdictTimer(room.code);
            room.stage = 'exposicion';
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'submit_verdict') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && clientInfo.playerId) {
            const currentCase = room.casesQueue[room.currentCaseIndex];
            if (
              currentCase &&
              currentCase.status !== 'resolved' &&
              currentCase.supremoId === clientInfo.playerId
            ) {
              currentCase.verdict = payload.verdict;

              // Only enter suspense stage in competitivo mode; in libre reveal immediately
              if (room.mode === 'competitivo' && room.stage === 'exposicion') {
                room.stage = 'suspenso';
                room.suspensePhrase = pickRandomSuspensePhrase();
              }

              checkCaseProgress(room);

              // If other players still haven't guessed in competitivo, start the 3s countdown
              if (room.stage !== 'resolucion' && room.mode === 'competitivo') {
                scheduleVerdictReveal(room);
              }

              broadcastRoom(clientInfo.roomCode);
            }
          }
        } else if (type === 'submit_guess') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && room.mode === 'competitivo' && clientInfo.playerId) {
            const currentCase = room.casesQueue[room.currentCaseIndex];
            if (
              currentCase &&
              currentCase.status !== 'resolved' &&
              room.stage !== 'resolucion' &&
              currentCase.supremoId !== clientInfo.playerId
            ) {
              currentCase.guesses[clientInfo.playerId] = payload.guess;

              checkCaseProgress(room);
              broadcastRoom(clientInfo.roomCode);
            }
          }
        } else if (type === 'set_reveal_stage') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && room.stage === 'resolucion' && room.mode === 'competitivo') {
            const currentCase = room.casesQueue[room.currentCaseIndex];
            const isAuthorized =
              clientInfo.isTv ||
              (clientInfo.playerId && clientInfo.playerId === room.hostPlayerId) ||
              (clientInfo.playerId && currentCase && clientInfo.playerId === currentCase.supremoId);
            if (isAuthorized && (payload.revealStage === 'respuestas' || payload.revealStage === 'marcador')) {
              room.revealStage = payload.revealStage;
              broadcastRoom(clientInfo.roomCode);
            }
          }
        } else if (type === 'next_case') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            if (room.currentCaseIndex + 1 < room.casesQueue.length) {
              room.currentCaseIndex += 1;
              room.stage = 'exposicion';
              room.suspensePhrase = pickRandomSuspensePhrase();
            } else if (room.mode === 'libre') {
              room.stage = 'fin_ronda_libre';
            } else {
              if (room.roundNumber < room.totalRounds) {
                room.roundNumber += 1;
                room.stage = 'propuesta_cruzada';
                room.casesQueue = [];
                room.currentCaseIndex = 0;
                room.assignmentMap = assignCrossRoles(room.players);
                room.players.forEach((p) => {
                  p.isReady = false;
                  p.stats.timesAsProvocador++;
                });
              } else {
                room.stage = 'podio';
                room.honorTitles = calculateHonorTitles(room);
              }
            }
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'continue_next_round') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && room.players.length >= 5) {
            clearExposureTimer(room.code);
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            room.roundNumber += 1;
            room.stage = 'propuesta_cruzada';
            room.casesQueue = [];
            room.currentCaseIndex = 0;
            room.assignmentMap = assignCrossRoles(room.players);
            room.players.forEach((p) => {
              p.isReady = false;
              p.stats.timesAsProvocador++;
            });
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'repeat_game') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && room.players.length >= 5) {
            clearExposureTimer(room.code);
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            room.roundNumber = 1;
            room.casesQueue = [];
            room.currentCaseIndex = 0;
            room.honorTitles = undefined;
            room.usedQuestionIds = [];
            room.assignmentMap = assignCrossRoles(room.players);
            room.players.forEach((p) => {
              p.score = 0;
              p.isReady = false;
              p.stayPending = false;
              p.stats = createEmptyStats(1);
            });
            room.stage = 'propuesta_cruzada';
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'new_game') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            clearExposureTimer(room.code);
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            room.roundNumber = 1;
            room.casesQueue = [];
            room.currentCaseIndex = 0;
            room.assignmentMap = {};
            room.honorTitles = undefined;
            room.usedQuestionIds = [];
            room.stage = 'lobby';
            // Keep existing players in room & ask each phone if they want to stay or leave
            room.players.forEach((p) => {
              p.score = 0;
              p.isReady = false;
              p.stayPending = true;
              p.stats = createEmptyStats(0);
            });
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'confirm_stay') {
          const room = rooms.get(clientInfo.roomCode);
          if (room && clientInfo.playerId) {
            if (payload.stay) {
              const player = room.players.find((p) => p.id === clientInfo.playerId);
              if (player) {
                player.stayPending = false;
                player.connected = true;
              }
              broadcastRoom(room.code);
            } else {
              const leavingId = clientInfo.playerId;
              room.players = room.players.filter((p) => p.id !== leavingId);
              if (room.hostPlayerId === leavingId) {
                room.hostPlayerId = room.players.length > 0 ? room.players[0].id : '';
                if (room.players.length > 0) room.players[0].isHost = true;
              }
              clientInfo.roomCode = '';
              clientInfo.playerId = undefined;
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'room_closed' }));
              }
              broadcastRoom(room.code);
              broadcastRoomAvatars(room.code);
            }
          }
        } else if (type === 'exit_game') {
          const code = clientInfo.roomCode;
          if (code && rooms.has(code)) {
            clearExposureTimer(code);
            clearVerdictTimer(code);
            const closedMsg = JSON.stringify({ type: 'room_closed' });
            for (const c of clients) {
              if (c.roomCode === code) {
                if (c.ws.readyState === WebSocket.OPEN) {
                  c.ws.send(closedMsg);
                }
                c.roomCode = '';
                c.playerId = undefined;
              }
            }
            rooms.delete(code);
            broadcastRoomAvatars(code);
          }
        } else if (type === 'save_case_to_csv') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            const currentCase = room.casesQueue[room.currentCaseIndex];
            if (currentCase && currentCase.question?.custom && !currentCase.customSavedToCsv) {
              const q = currentCase.question;
              const allowedLevels: IntensityLevel[] = ['verde', 'amarillo', 'naranja', 'rojo'];
              const chosenNivel: IntensityLevel =
                payload.nivel && allowedLevels.includes(payload.nivel) ? payload.nivel : q.nivel;
              const nextId = questionsDatabase.length > 0
                ? Math.max(...questionsDatabase.map((item) => item.id)) + 1
                : 1;

              const persistedQ: Question = {
                ...q,
                id: nextId,
                nivel: chosenNivel,
                custom: true,
              };

              currentCase.question.nivel = chosenNivel;
              questionsDatabase.push(persistedQ);
              currentCase.customSavedToCsv = true;

              try {
                const csvRow = '\n' + formatQuestionToCsvRow(persistedQ);
                fs.appendFileSync(CSV_FILE_PATH, csvRow, 'utf-8');
                console.log(`Saved round question #${nextId} to ${CSV_FILE_PATH}`);
              } catch (err) {
                console.error('Error saving round question to CSV:', err);
              }
              broadcastRoom(clientInfo.roomCode);
            }
          }
        } else if (type === 'end_game') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            room.stage = 'podio';
            room.honorTitles = calculateHonorTitles(room);
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'restart_game') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            clearExposureTimer(room.code);
            clearVerdictTimer(room.code);
            room.revealStage = undefined;
            room.stage = 'lobby';
            room.roundNumber = 1;
            room.casesQueue = [];
            room.currentCaseIndex = 0;
            room.players.forEach((p) => {
              p.score = 0;
              p.isReady = false;
              p.stayPending = false;
              p.stats = createEmptyStats(0);
            });
            broadcastRoom(clientInfo.roomCode);
          }
        } else if (type === 'remove_player') {
          const room = rooms.get(clientInfo.roomCode);
          if (room) {
            room.players = room.players.filter((p) => p.id !== payload.playerId);
            if (room.hostPlayerId === payload.playerId) {
              room.hostPlayerId = room.players.length > 0 ? room.players[0].id : '';
              if (room.players.length > 0) room.players[0].isHost = true;
            }
            broadcastRoom(clientInfo.roomCode);
            broadcastRoomAvatars(room.code);
          }
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    });

    ws.on('close', () => {
      clients.delete(clientInfo);
      if (clientInfo.playerId) {
        const room = rooms.get(clientInfo.roomCode);
        if (room) {
          const player = room.players.find((p) => p.id === clientInfo.playerId);
          if (player) {
            player.connected = false;
            broadcastRoom(clientInfo.roomCode);
          }
        }
      }
    });
  });

  // Serve Vite in development, static in production
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    app.use(express.static(path.resolve(ROOT_DIR, 'public')));
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const PORT = parseInt(process.env.PORT || '3000', 10);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fuego Amigo server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
