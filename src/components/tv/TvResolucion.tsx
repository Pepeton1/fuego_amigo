import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Save,
  ArrowRight,
  Trophy,
  BarChart3,
  Eye,
  X,
  TrendingUp,
  TrendingDown,
  Download,
} from 'lucide-react';
import { RoomState, IntensityLevel, RevealStage } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvResolucionProps {
  room: RoomState;
  onSetRevealStage: (revealStage: RevealStage) => void;
  onNextCase: () => void;
  onSaveCaseToCsv: (caseId: string, nivel?: IntensityLevel) => void;
}

const CSV_CATEGORIES: Array<{
  key: IntensityLevel;
  emoji: string;
  label: string;
  desc: string;
  activeClass: string;
}> = [
  {
    key: 'verde',
    emoji: '🟢',
    label: 'Verde',
    desc: 'Suave / Rompehielos',
    activeClass: 'bg-emerald-950/80 border-emerald-500 text-emerald-200 shadow-lg',
  },
  {
    key: 'amarillo',
    emoji: '🟡',
    label: 'Amarillo',
    desc: 'Carrilla Leve',
    activeClass: 'bg-yellow-950/80 border-yellow-500 text-yellow-200 shadow-lg',
  },
  {
    key: 'naranja',
    emoji: '🟠',
    label: 'Naranja',
    desc: 'Confianza & Secretos',
    activeClass: 'bg-orange-950/80 border-orange-500 text-orange-200 shadow-lg',
  },
  {
    key: 'rojo',
    emoji: '🔴',
    label: 'Rojo',
    desc: 'Alto Voltaje',
    activeClass: 'bg-red-950/80 border-red-500 text-red-200 shadow-lg',
  },
];

export const TvResolucion: React.FC<TvResolucionProps> = ({
  room,
  onSetRevealStage,
  onNextCase,
  onSaveCaseToCsv,
}) => {
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [selectedCsvLevel, setSelectedCsvLevel] = useState<IntensityLevel>('amarillo');
  const [revealedVerdictCount, setRevealedVerdictCount] = useState(0);
  const [barsAnimated, setBarsAnimated] = useState(false);
  const [orderAnimated, setOrderAnimated] = useState(false);

  const currentCase = room.casesQueue[room.currentCaseIndex];
  const caseId = currentCase?.caseId || `${room.roundNumber}-${room.currentCaseIndex}`;
  const revealStage: RevealStage = room.revealStage === 'marcador' ? 'marcador' : 'respuestas';

  // Reset animations when moving to a new case
  useEffect(() => {
    setRevealedVerdictCount(0);
    setBarsAnimated(false);
    setOrderAnimated(false);
    setShowCsvModal(false);
    setSavedSuccess(false);
    setSelectedCsvLevel(currentCase?.question.nivel || 'amarillo');
    sound.playSuccess();
  }, [caseId]);

  const isRanking = currentCase?.question.tipo === 'ranking';
  const verdictList = useMemo(
    () => (Array.isArray(currentCase?.verdict) ? currentCase.verdict : []),
    [currentCase?.verdict]
  );

  // Stage 1: Stagger official ranking reveal
  useEffect(() => {
    if (revealStage !== 'respuestas') return;
    if (!isRanking || verdictList.length === 0) return;
    if (revealedVerdictCount >= verdictList.length) return;

    const timer = setTimeout(() => {
      setRevealedVerdictCount((prev) => prev + 1);
      sound.playClick();
    }, revealedVerdictCount === 0 ? 240 : 360);

    return () => clearTimeout(timer);
  }, [revealStage, isRanking, verdictList.length, revealedVerdictCount]);

  // Stage 2 (Marcador): 1) Show previous order & bars -> 2) Fill bars -> 3) Reorder ranks smoothly!
  useEffect(() => {
    if (room.mode !== 'competitivo' || revealStage !== 'marcador') return;
    setBarsAnimated(false);
    setOrderAnimated(false);

    const barTimer = setTimeout(() => {
      setBarsAnimated(true);
      sound.playSuccess();
    }, 450);

    const orderTimer = setTimeout(() => {
      setOrderAnimated(true);
      sound.playClick();
    }, 1500);

    return () => {
      clearTimeout(barTimer);
      clearTimeout(orderTimer);
    };
  }, [room.mode, revealStage, caseId]);

  // Pre-compute scoreboard rows with BOTH previous rank and new rank
  const scoreboardData = useMemo(() => {
    if (!currentCase) {
      return {
        rows: [],
        prevRankMap: {} as Record<string, number>,
        finalRankMap: {} as Record<string, number>,
        minVal: 0,
        maxVal: 1,
      };
    }

    const rows = room.players.map((p) => {
      const delta = currentCase.scoresAwarded?.[p.id]?.points ?? 0;
      const prevScore = p.score - delta;
      return { player: p, prevScore, delta, finalScore: p.score };
    });

    const prevSorted = [...rows].sort((a, b) => {
      if (b.prevScore !== a.prevScore) return b.prevScore - a.prevScore;
      return a.player.name.localeCompare(b.player.name);
    });

    const finalSorted = [...rows].sort((a, b) => {
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      if (b.delta !== a.delta) return b.delta - a.delta;
      return a.player.name.localeCompare(b.player.name);
    });

    const prevRankMap: Record<string, number> = {};
    const finalRankMap: Record<string, number> = {};
    prevSorted.forEach((r, idx) => {
      prevRankMap[r.player.id] = idx;
    });
    finalSorted.forEach((r, idx) => {
      finalRankMap[r.player.id] = idx;
    });

    const minVal = Math.min(0, ...rows.map((r) => Math.min(r.prevScore, r.finalScore)));
    const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.prevScore, r.finalScore)));

    return { rows, prevRankMap, finalRankMap, minVal, maxVal };
  }, [room.players, currentCase?.scoresAwarded]);

  if (!currentCase) return null;

  const supremo = room.players.find((p) => p.id === currentCase.supremoId);
  const provocador = room.players.find((p) => p.id === currentCase.provocadorId);
  const isLastCaseInQueue = room.currentCaseIndex + 1 >= room.casesQueue.length;
  const isPodioNext =
    room.mode === 'competitivo' &&
    isLastCaseInQueue &&
    room.roundNumber >= room.totalRounds;

  const nextButtonLabel =
    room.mode === 'libre'
      ? isLastCaseInQueue
        ? 'Finalizar Ronda'
        : 'Siguiente Caso'
      : isPodioNext
      ? 'Ver Podio Final'
      : isLastCaseInQueue
      ? 'Siguiente Ronda'
      : 'Siguiente Caso';

  const getPlayer = (id: string) => room.players.find((p) => p.id === id);

  const openCsvPicker = () => {
    sound.playClick();
    setSelectedCsvLevel(currentCase.question.nivel || 'amarillo');
    setShowCsvModal(true);
  };

  const confirmSaveCsv = () => {
    sound.playClick();
    onSaveCaseToCsv(currentCase.caseId, selectedCsvLevel);
    setSavedSuccess(true);
    setShowCsvModal(false);
  };

  const csvModal = showCsvModal && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-stone-900 border-2 border-amber-500/70 shadow-2xl p-6 space-y-5 text-left">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase font-black tracking-widest text-amber-400 block mb-1">
              Guardar Pregunta Personalizada
            </span>
            <h3 className="text-xl font-black text-stone-100 font-serif">
              ¿A qué categoría consideras que pertenece?
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowCsvModal(false);
            }}
            className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800">
          <p className="text-sm font-serif text-stone-200 leading-snug">
            "{currentCase.question.texto_pregunta}"
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {CSV_CATEGORIES.map((cat) => {
            const isSelected = selectedCsvLevel === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSelectedCsvLevel(cat.key);
                }}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  isSelected
                    ? cat.activeClass
                    : 'bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xl">{cat.emoji}</span>
                  <span className="font-black text-sm">{cat.label}</span>
                </div>
                <span className="text-[11px] opacity-80 block">{cat.desc}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowCsvModal(false);
            }}
            className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmSaveCsv}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Confirmar y guardar</span>
          </button>
        </div>
      </div>
    </div>
  );

  // MODO LIBRE: Single clean verdict reveal screen
  if (room.mode === 'libre') {
    return (
      <div className="h-full w-full max-w-6xl mx-auto px-4 py-3 sm:py-4 flex flex-col justify-between gap-3 overflow-hidden">
        {csvModal}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-1 rounded-full bg-red-950/80 border border-orange-600/50 text-amber-400 text-xs font-black tracking-widest uppercase">
              Resolución del Caso #{room.currentCaseIndex + 1} de {room.casesQueue.length}
            </span>
            <span className="text-xs text-stone-400 font-semibold">
              Ronda #{room.roundNumber} • Modo Libre
            </span>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              onNextCase();
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg hover:brightness-110 transition-all cursor-pointer"
          >
            <span>{nextButtonLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col justify-center gap-4">
          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-b from-amber-950/40 via-stone-900 to-stone-950 border-2 border-amber-500/80 shadow-2xl text-center">
            <span className="text-xs uppercase font-black tracking-widest text-amber-400 block mb-2">
              El Supremo {supremo?.name} ha dictado su fallo:
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-stone-100 font-serif mb-6 max-w-4xl mx-auto leading-snug">
              "{currentCase.question.texto_pregunta}"
            </h2>

            {!isRanking ? (
              <div className="inline-block p-6 rounded-3xl bg-stone-950/90 border-2 border-amber-500 shadow-xl shadow-amber-950/50">
                <span className="text-xs uppercase font-extrabold text-amber-400 tracking-wider block mb-2">
                  🏆 El Elegido del Supremo:
                </span>
                {(() => {
                  const chosenPlayer = getPlayer(currentCase.verdict as string);
                  return chosenPlayer ? (
                    <div className="flex items-center justify-center gap-4">
                      <span className="text-5xl">{chosenPlayer.avatar}</span>
                      <div className="text-left">
                        <span className="text-3xl font-black text-amber-300 block">
                          {chosenPlayer.name}
                        </span>
                        <span className="text-xs text-stone-400">
                          Veredicto Oficial Inapelable
                        </span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xl text-stone-300 font-bold">
                      {String(currentCase.verdict || 'Sin veredicto')}
                    </span>
                  );
                })()}
              </div>
            ) : (
              <div>
                <span className="text-xs uppercase font-extrabold text-amber-400 tracking-wider block mb-3">
                  🏆 Ranking Oficial del Supremo (1º al Último):
                </span>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {verdictList.map((id, idx) => {
                    const p = getPlayer(id);
                    return (
                      <div
                        key={id}
                        className="p-3.5 rounded-2xl bg-stone-950/90 border border-amber-500/60 flex items-center gap-2.5 shadow-md"
                      >
                        <span className="w-7 h-7 rounded-full bg-amber-900/60 text-amber-300 text-xs font-black flex items-center justify-center border border-amber-600/50">
                          {idx + 1}º
                        </span>
                        <span className="text-2xl">{p?.avatar}</span>
                        <span className="font-extrabold text-stone-200 text-base">{p?.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-4 shadow-xl grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="p-3.5 rounded-2xl bg-stone-950/80 border border-orange-900/40 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-950/80 border border-orange-600/50 flex items-center justify-center text-xl shrink-0">
                🔥
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-black tracking-widest text-orange-400 block">
                  Provocador que lanzó la bomba
                </span>
                <span className="text-base font-black text-stone-100 truncate block">
                  {provocador?.avatar} {provocador?.name}
                </span>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-950/80 border border-amber-900/40">
              <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 block mb-0.5">
                Hora de la Carrilla en Vivo
              </span>
              <p className="text-xs sm:text-sm text-stone-300 leading-snug">
                ¿Coinciden con el veredicto de <strong>{supremo?.name}</strong>? Debatan las razones antes de continuar.
              </p>
            </div>
          </div>
        </div>

        {currentCase.question.custom && (
          <div className="p-2.5 px-4 rounded-2xl bg-stone-900/60 border border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <p className="text-[11px] text-stone-400">
              <span className="uppercase font-extrabold text-stone-300 mr-2">Persistencia CSV:</span>
              Guarda esta pregunta personalizada en el archivo maestro eligiendo su categoría.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                disabled={currentCase.customSavedToCsv || savedSuccess}
                onClick={openCsvPicker}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  currentCase.customSavedToCsv || savedSuccess
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 cursor-default'
                    : 'bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-800/40 hover:border-amber-600'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {currentCase.customSavedToCsv || savedSuccess
                    ? '✓ Guardada en CSV'
                    : 'Guardar caso en CSV'}
                </span>
              </button>
              <a
                href="/api/questions/export"
                download="preguntas_fuego_amigo.csv"
                className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 hover:border-amber-600/60 transition-all"
                title="Descargar CSV actualizado con todas las preguntas"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Descargar CSV</span>
              </a>
            </div>
          </div>
        )}
      </div>
    );
  }

  // MODO COMPETITIVO: Clean 2-Stage Reveal (1. Respuestas -> 2. Marcador con reordenamiento animado)
  const guessers = room.players.filter((p) => p.id !== currentCase.supremoId);
  const { rows, prevRankMap, finalRankMap, minVal, maxVal } = scoreboardData;
  const range = Math.max(1, maxVal - minVal);
  const toPct = (val: number) => Math.max(0, Math.min(100, ((val - minVal) / range) * 100));

  // Compute row slot height dynamically so 5-10 players fit cleanly without overflowing 720p TV
  const rowCount = rows.length;
  const rowHeight = rowCount <= 6 ? 68 : rowCount <= 8 ? 56 : 48;
  const rowGap = rowCount <= 6 ? 10 : 6;
  const totalListHeight = rowCount * rowHeight + Math.max(0, rowCount - 1) * rowGap;

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-4 py-3 flex flex-col justify-between gap-3 overflow-hidden">
      {csvModal}

      {/* Top Header with 2-Stage Stepper + Action Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-red-950/80 border border-orange-600/50 text-amber-400 text-[11px] font-black tracking-widest uppercase">
            Caso #{room.currentCaseIndex + 1} de {room.casesQueue.length}
          </span>
          <span className="text-xs text-stone-400 font-semibold hidden sm:inline">
            Ronda {room.roundNumber} de {room.totalRounds}
          </span>
        </div>

        {/* Minimal 2-Stage Stepper */}
        <div className="flex items-center gap-1 bg-stone-950/90 border border-stone-800 p-1 rounded-2xl">
          {(
            [
              { id: 'respuestas' as RevealStage, label: '1. Respuestas', icon: Eye },
              { id: 'marcador' as RevealStage, label: '2. Marcador', icon: BarChart3 },
            ]
          ).map(({ id, label, icon: Icon }) => {
            const active = revealStage === id;
            return (
              <button
                key={id}
                onClick={() => {
                  sound.playClick();
                  onSetRevealStage(id);
                }}
                className={`px-3.5 py-1 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-stone-950 shadow'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Context Action Button */}
        <div className="flex items-center gap-2">
          {revealStage === 'respuestas' ? (
            <button
              onClick={() => {
                sound.playClick();
                onSetRevealStage('marcador');
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg hover:brightness-110 transition-all cursor-pointer"
            >
              <span>Ver Marcador</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => {
                sound.playClick();
                onNextCase();
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg hover:brightness-110 transition-all cursor-pointer"
            >
              <span>{nextButtonLabel}</span>
              {isPodioNext ? <Trophy className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* STAGE 1: REVELACIÓN DE RESPUESTAS */}
      {revealStage === 'respuestas' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          {/* Official Verdict Spotlight */}
          <div className="flex-1 min-h-0 p-5 sm:p-7 rounded-3xl bg-gradient-to-b from-amber-950/45 via-stone-900 to-stone-950 border-2 border-amber-500/80 shadow-2xl flex flex-col justify-center items-center text-center relative overflow-hidden">
            <div className="flex items-center gap-2 mb-2 text-amber-400 text-[11px] uppercase font-black tracking-widest">
              <span>👑 El Supremo {supremo?.name} dictó su fallo</span>
              <span className="text-stone-600">•</span>
              <span className="text-orange-400">🔥 Provocó {provocador?.name}</span>
            </div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-stone-100 font-serif mb-5 max-w-4xl leading-snug">
              "{currentCase.question.texto_pregunta}"
            </h2>

            {!isRanking ? (
              <div className="p-5 sm:p-6 px-8 rounded-3xl bg-stone-950/90 border-2 border-amber-500 shadow-2xl shadow-amber-950/60 flex items-center gap-5">
                <span className="text-5xl sm:text-6xl">{getPlayer(currentCase.verdict as string)?.avatar || '⚖️'}</span>
                <div className="text-left">
                  <span className="text-[11px] uppercase font-black tracking-widest text-amber-400 block mb-0.5">
                    🏆 Elegido Oficial
                  </span>
                  <span className="text-3xl sm:text-4xl font-black text-amber-200 block">
                    {getPlayer(currentCase.verdict as string)?.name || String(currentCase.verdict || 'Sin veredicto')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-4xl">
                <span className="text-[11px] uppercase font-extrabold text-amber-400 tracking-wider block mb-3">
                  🏆 Ranking Oficial del Supremo (1º al Último)
                </span>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {verdictList.map((id, idx) => {
                    const p = getPlayer(id);
                    const visible = idx < revealedVerdictCount;
                    return (
                      <div
                        key={id}
                        className={`p-3 px-4 rounded-2xl border flex items-center gap-2.5 shadow-lg transition-all duration-500 ${
                          visible
                            ? 'bg-stone-950/95 border-amber-500/80 opacity-100 scale-100 translate-y-0'
                            : 'bg-stone-950/40 border-stone-800 opacity-0 scale-90 translate-y-3'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-full bg-amber-900/70 text-amber-300 text-xs font-black flex items-center justify-center border border-amber-500/60">
                          {idx + 1}º
                        </span>
                        <span className="text-2xl">{p?.avatar}</span>
                        <span className="font-extrabold text-stone-100 text-base">{p?.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Table Predictions Summary */}
          <div className="bg-stone-900/85 border border-stone-800 rounded-3xl p-4 shadow-xl shrink-0">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-stone-300">
                Predicciones de la Mesa
              </span>
              <span className="text-[11px] text-stone-400 font-medium">
                Revisa en tu celular cuántos puntos ganaste y el motivo exacto
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {guessers.map((p) => {
                const guess = currentCase.guesses[p.id];
                const hasGuess = guess !== undefined;
                const guessedPlayer = !isRanking && hasGuess ? getPlayer(guess as string) : undefined;
                const isExactEleccion = !isRanking && hasGuess && guess === currentCase.verdict;
                const guessList = isRanking && Array.isArray(guess) ? guess : [];
                const exactMatches = isRanking && hasGuess
                  ? verdictList.filter((id, idx) => guessList[idx] === id).length
                  : 0;
                const isExtremeHit =
                  isRanking &&
                  hasGuess &&
                  verdictList.length >= 2 &&
                  guessList[0] === verdictList[0] &&
                  guessList[verdictList.length - 1] === verdictList[verdictList.length - 1];
                const isFullRankingMatch = isRanking && hasGuess && exactMatches === verdictList.length;
                const isHit = isExactEleccion || isExtremeHit;

                return (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-2xl border flex flex-col gap-1 ${
                      isHit
                        ? 'bg-emerald-950/35 border-emerald-500/60'
                        : !hasGuess
                        ? 'bg-stone-950/60 border-stone-800 opacity-75'
                        : 'bg-stone-950/85 border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-lg">{p.avatar}</span>
                        <span className="text-xs font-bold text-stone-200 truncate">{p.name}</span>
                      </div>
                      {!hasGuess ? (
                        <XCircle className="w-4 h-4 text-stone-500 shrink-0" />
                      ) : isHit ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400/80 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] font-semibold truncate">
                      {!hasGuess ? (
                        <span className="text-stone-500">Tiempo agotado</span>
                      ) : !isRanking ? (
                        <span className={isExactEleccion ? 'text-emerald-300' : 'text-stone-300'}>
                          {guessedPlayer ? `${guessedPlayer.avatar} ${guessedPlayer.name}` : '—'}
                        </span>
                      ) : isFullRankingMatch ? (
                        <span className="text-emerald-300">
                          {verdictList.length <= 3 ? 'Extremos exactos' : `¡Total! ${verdictList.length}/${verdictList.length}`}
                        </span>
                      ) : isExtremeHit ? (
                        <span className="text-emerald-300">
                          Extremos ✓ ({exactMatches}/{verdictList.length})
                        </span>
                      ) : (
                        <span className="text-red-300/90">
                          Falló extremos
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: MARCADOR COMPARATIVO CON BARRAS Y REORDENAMIENTO ANIMADO */}
      {revealStage === 'marcador' && (
        <div className="flex-1 min-h-0 bg-stone-900/85 border border-stone-800 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800 mb-3 shrink-0">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-amber-400" />
              <h3 className="font-black text-base sm:text-lg text-stone-100 tracking-wide uppercase">
                Tabla General y Cambios de Posición
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-stone-300">
                <span className="w-3 h-3 rounded-sm bg-amber-600/80 inline-block"></span>
                Acumulado previo
              </span>
              <span className="flex items-center gap-1.5 text-emerald-300">
                <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block"></span>
                Sumados ahora
              </span>
              {rows.some((r) => r.delta < 0) && (
                <span className="flex items-center gap-1.5 text-red-300">
                  <span className="w-3 h-3 rounded-sm bg-red-500/70 inline-block"></span>
                  Penalización
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-y-auto pr-1">
            <div
              className="relative w-full"
              style={{ height: `${totalListHeight}px` }}
            >
              {rows.map(({ player, prevScore, delta, finalScore }) => {
                const prevRank = prevRankMap[player.id] ?? 0;
                const finalRank = finalRankMap[player.id] ?? 0;
                const activeRank = orderAnimated ? finalRank : prevRank;
                const rankShift = prevRank - finalRank; // >0 moved up, <0 moved down

                const prevPct = toPct(prevScore);
                const finalPct = toPct(finalScore);

                const rankBadge =
                  activeRank === 0 ? '🥇' : activeRank === 1 ? '🥈' : activeRank === 2 ? '🥉' : `${activeRank + 1}º`;

                return (
                  <div
                    key={player.id}
                    className={`absolute left-0 right-0 px-4 rounded-2xl border flex items-center gap-3 sm:gap-4 transition-all duration-700 ease-in-out ${
                      activeRank === 0
                        ? 'bg-amber-950/40 border-amber-500/70 shadow-lg z-10'
                        : 'bg-stone-950/85 border-stone-800 z-0'
                    }`}
                    style={{
                      height: `${rowHeight}px`,
                      transform: `translateY(${activeRank * (rowHeight + rowGap)}px)`,
                    }}
                  >
                    {/* Rank & Player */}
                    <div className="flex items-center gap-2 w-40 sm:w-52 shrink-0">
                      <span className="w-7 text-center font-black text-base text-amber-300">
                        {rankBadge}
                      </span>
                      <span className="text-2xl shrink-0">{player.avatar}</span>
                      <span className="font-extrabold text-sm sm:text-base text-stone-100 truncate">
                        {player.name}
                      </span>
                      {orderAnimated && rankShift !== 0 && (
                        <span
                          className={`ml-auto px-1.5 py-0.5 rounded-md text-[10px] font-black flex items-center gap-0.5 shrink-0 ${
                            rankShift > 0
                              ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                              : 'bg-red-950/90 text-red-300 border border-red-500/40'
                          }`}
                        >
                          {rankShift > 0 ? (
                            <>
                              <TrendingUp className="w-3 h-3" />+{rankShift}
                            </>
                          ) : (
                            <>
                              <TrendingDown className="w-3 h-3" />{rankShift}
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Animated Comparative Bar (supports negative scores anchored at 0) */}
                    {(() => {
                      const zeroPct = toPct(0);
                      const displayedScore = barsAnimated ? finalScore : prevScore;
                      const posStart = Math.max(zeroPct, Math.min(prevPct, finalPct));
                      const prevPosWidth = Math.max(0, prevPct - zeroPct);
                      const finalPosWidth = Math.max(0, finalPct - zeroPct);
                      const negPrevWidth = Math.max(0, zeroPct - prevPct);
                      const negFinalWidth = Math.max(0, zeroPct - finalPct);
                      const addedPosWidth = delta > 0 ? Math.max(0, finalPosWidth - prevPosWidth) : 0;
                      const showZeroAxis = minVal < 0;

                      if (!showZeroAxis) {
                        const basePct = delta >= 0 ? prevPct : finalPct;
                        const addedPct = delta > 0 ? Math.max(0, finalPct - prevPct) : 0;
                        const lostPct = delta < 0 ? Math.max(0, prevPct - finalPct) : 0;
                        return (
                          <div className="flex-1 h-7 rounded-xl bg-stone-900 border border-stone-800 overflow-hidden flex items-center relative">
                            <div
                              className="h-full bg-gradient-to-r from-amber-700 to-amber-500 transition-all duration-700 ease-out shrink-0"
                              style={{ width: `${basePct}%` }}
                            />
                            {delta > 0 && (
                              <div
                                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.65)] transition-all duration-1000 ease-out shrink-0 flex items-center justify-end pr-1.5 overflow-hidden"
                                style={{ width: `${barsAnimated ? addedPct : 0}%` }}
                              >
                                {barsAnimated && addedPct >= 7 && (
                                  <span className="text-[10px] font-black text-emerald-950 whitespace-nowrap">
                                    +{delta}
                                  </span>
                                )}
                              </div>
                            )}
                            {delta < 0 && (
                              <div
                                className="h-full bg-red-500/60 transition-all duration-1000 ease-out shrink-0"
                                style={{ width: `${barsAnimated ? 0 : lostPct}%` }}
                              />
                            )}
                          </div>
                        );
                      }

                      // Diverging bar anchored at 0 when any player has a negative score
                      const activeNegWidth = barsAnimated ? negFinalWidth : negPrevWidth;
                      const activePosBaseWidth = delta >= 0 ? prevPosWidth : finalPosWidth;
                      const activePosAddedWidth = barsAnimated ? addedPosWidth : 0;
                      const hasNegFill = displayedScore < 0;

                      return (
                        <div className="flex-1 h-7 rounded-xl bg-stone-900 border border-stone-800 overflow-hidden relative">
                          {/* Negative fill (extends left from 0) */}
                          {activeNegWidth > 0 && (
                            <div
                              className="absolute top-0 bottom-0 bg-gradient-to-l from-red-600 to-red-500 transition-all duration-1000 ease-out flex items-center justify-start pl-1.5 overflow-hidden"
                              style={{
                                left: `${zeroPct - activeNegWidth}%`,
                                width: `${activeNegWidth}%`,
                              }}
                            >
                              {hasNegFill && activeNegWidth >= 8 && (
                                <span className="text-[10px] font-black text-red-50 whitespace-nowrap">
                                  {displayedScore}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Positive prior base (extends right from 0) */}
                          <div
                            className="absolute top-0 bottom-0 bg-gradient-to-r from-amber-700 to-amber-500 transition-all duration-700 ease-out"
                            style={{
                              left: `${zeroPct}%`,
                              width: `${activePosBaseWidth}%`,
                            }}
                          />

                          {/* Positive delta added this case */}
                          {delta > 0 && finalPosWidth > 0 && (
                            <div
                              className="absolute top-0 bottom-0 bg-gradient-to-r from-emerald-500 to-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.65)] transition-all duration-1000 ease-out flex items-center justify-end pr-1.5 overflow-hidden"
                              style={{
                                left: `${posStart}%`,
                                width: `${activePosAddedWidth}%`,
                              }}
                            >
                              {barsAnimated && activePosAddedWidth >= 7 && (
                                <span className="text-[10px] font-black text-emerald-950 whitespace-nowrap">
                                  +{delta}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Zero axis divider */}
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-stone-400/80 z-10 pointer-events-none"
                            style={{ left: `${zeroPct}%` }}
                          />
                        </div>
                      );
                    })()}

                    {/* Delta Badge & Final Total */}
                    <div className="flex items-center justify-end gap-2.5 w-32 sm:w-40 shrink-0 tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-xs font-black min-w-[46px] text-center transition-opacity duration-500 ${
                          barsAnimated ? 'opacity-100' : 'opacity-0'
                        } ${
                          delta > 0
                            ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50'
                            : delta < 0
                            ? 'bg-red-950/90 text-red-300 border border-red-500/50'
                            : 'bg-stone-900 text-stone-500 border border-stone-800'
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                      <div className="text-right min-w-[54px]">
                        <span className="text-lg sm:text-xl font-black text-stone-100 block leading-none">
                          {barsAnimated ? finalScore : prevScore}
                        </span>
                        <span className="text-[10px] text-stone-400 font-bold uppercase">
                          pts
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Compact Footer for custom questions only on Stage 1 */}
      {revealStage === 'respuestas' && currentCase.question.custom && (
        <div className="p-2 px-4 rounded-2xl bg-stone-900/60 border border-stone-800 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-stone-400 truncate">
            <span className="uppercase font-extrabold text-stone-300 mr-2">Persistencia CSV:</span>
            Guarda esta pregunta personalizada eligiendo su categoría de intensidad.
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              disabled={currentCase.customSavedToCsv || savedSuccess}
              onClick={openCsvPicker}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                currentCase.customSavedToCsv || savedSuccess
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 cursor-default'
                  : 'bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-800/40 hover:border-amber-600'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {currentCase.customSavedToCsv || savedSuccess
                  ? '✓ Guardada en CSV'
                  : 'Guardar caso en CSV'}
              </span>
            </button>
            <a
              href="/api/questions/export"
              download="preguntas_fuego_amigo.csv"
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 hover:border-amber-600/60 transition-all shrink-0"
              title="Descargar CSV actualizado con todas las preguntas"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Descargar CSV</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
