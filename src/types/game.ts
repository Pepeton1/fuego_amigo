export type GameMode = 'competitivo' | 'libre';

export type IntensityLevel = 'verde' | 'amarillo' | 'naranja' | 'rojo';

export type QuestionType = 'eleccion' | 'ranking';

export interface Question {
  id: number;
  nivel: IntensityLevel;
  tipo: QuestionType;
  texto_pregunta: string;
  custom?: boolean;
  authorName?: string;
}

export interface PlayerStats {
  correctGuesses: number;
  totalGuesses: number;
  timesAsSupremo: number;
  fooledGuesses: number; // Adivinadores that failed to guess this Supremo's verdict
  totalAdivinadoresFaced: number;
  timesAsProvocador: number;
  debatesTriggered: number;
  roundsPlayed: number;
  splitScoreSum: number; // Sum of 0..1 tension scores (1 = perfect 50/50 split)
  splitCasesCount: number; // Resolved competitive cases launched with >=1 response
  obviousPenalties: number; // Times this Provocador triggered Castigo por Obviedad
  chaosCases: number; // Times this Provocador's case ended in Castigo por Caos
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  isHost: boolean;
  score: number;
  isReady?: boolean;
  connected?: boolean;
  stayPending?: boolean; // Asked after "Nueva partida" whether to stay or exit
  stats: PlayerStats;
}

export interface CaseScoreBreakdown {
  playerId: string;
  points: number;
  role: 'supremo' | 'adivinador' | 'provocador' | 'implicado';
  reasons: string[];
}

export interface Case {
  caseId: string;
  provocadorId: string;
  supremoId: string;
  question: Question;
  implicadosIds: string[]; // List of players on the banquillo
  // For 'eleccion': string (implicadoId). For 'ranking': string[] (ordered implicadosIds)
  verdict?: string | string[];
  guesses: Record<string, string | string[]>; // adivinadorId -> guess
  scoresAwarded?: Record<string, CaseScoreBreakdown>;
  status: 'waiting' | 'in_progress' | 'submitted' | 'resolved';
  customSavedToCsv?: boolean;
}

export type RoundStage =
  | 'lobby'
  | 'propuesta_cruzada'
  | 'exposicion'
  | 'suspenso'
  | 'resolucion'
  | 'fin_ronda_libre'
  | 'podio';

export type RevealStage = 'respuestas' | 'marcador';

export interface HonorTitle {
  title: string;
  subtitle: string;
  winnerPlayerId: string;
  winnerPlayerName: string;
  winnerAvatar: string;
  metricLabel: string;
  metricValue: string | number;
  description: string;
  icon: string;
}

export interface RoomState {
  code: string;
  pin: string;
  mode: GameMode;
  activeLevels: IntensityLevel[];
  stage: RoundStage;
  players: Player[];
  hostPlayerId: string;
  roundNumber: number;
  totalRounds: number;
  casesQueue: Case[];
  currentCaseIndex: number;
  suspensePhrase: string;
  verdictDeadline?: number; // Epoch ms when post-verdict 3s guessing countdown ends (competitivo)
  revealStage?: RevealStage; // Synced resolution sub-stage in competitivo mode
  assignmentMap: Record<string, string>; // provocadorId -> supremoId
  honorTitles?: HonorTitle[];
  usedQuestionIds: number[];
  lastUpdateTimestamp: number;
}

// WebSocket event payloads
export type WsMessage =
  | {
      type: 'create_room';
      payload?: {
        roomCode?: string;
        pin?: string;
        mode?: GameMode;
        activeLevels?: IntensityLevel[];
        totalRounds?: number;
      };
    }
  | { type: 'join'; payload: { roomCode: string; pin?: string; player?: { name: string; avatar: string }; isTv?: boolean; playerId?: string } }
  | { type: 'watch_room_avatars'; payload: { roomCode: string } }
  | { type: 'room_avatars'; payload: { roomCode: string; exists: boolean; takenAvatars: string[] } }
  | { type: 'set_config'; payload: { mode?: GameMode; activeLevels?: IntensityLevel[]; totalRounds?: number } }
  | { type: 'start_game'; payload?: {} }
  | { type: 'submit_proposal'; payload: { caseId?: string; question: Question; implicadosIds: string[] } }
  | { type: 'start_exposure'; payload?: {} }
  | { type: 'submit_verdict'; payload: { verdict: string | string[] } }
  | { type: 'submit_guess'; payload: { guess: string | string[] } }
  | { type: 'set_reveal_stage'; payload: { revealStage: RevealStage } }
  | { type: 'next_case'; payload?: {} }
  | { type: 'continue_next_round'; payload?: {} }
  | { type: 'repeat_game'; payload?: {} }
  | { type: 'new_game'; payload?: {} }
  | { type: 'confirm_stay'; payload: { stay: boolean } }
  | { type: 'exit_game'; payload?: {} }
  | { type: 'save_case_to_csv'; payload: { caseId: string; nivel?: IntensityLevel } }
  | { type: 'end_game'; payload?: {} }
  | { type: 'restart_game'; payload?: {} }
  | { type: 'remove_player'; payload: { playerId: string } }
  | { type: 'room_state'; payload: RoomState }
  | { type: 'room_closed'; payload?: {} }
  | { type: 'error'; payload: { message: string } };
