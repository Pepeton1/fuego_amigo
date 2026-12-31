import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Lock,
  ChevronRight,
  ChevronLeft,
  KeyRound,
  AlertCircle,
  RotateCw,
  Check,
  Send,
  Play,
  Users,
  LogOut,
  RefreshCw,
  MessageCircle,
  Sparkles,
  Lightbulb,
  Sliders,
  Shield,
  Zap,
  X,
  GripVertical,
} from 'lucide-react';
import {
  RoomState,
  Question,
  IntensityLevel,
  QuestionType,
  GameMode,
  Player,
  RevealStage,
} from '../../types/game';
import { RoomAvatarsInfo } from '../../hooks/useGameSocket';
import { AVATAR_OPTIONS } from '../../constants/avatars';
import { sound } from '../../utils/sound';
import { BrandLogo } from '../common/BrandLogo';

interface MobileControllerProps {
  room: RoomState | null;
  error: string | null;
  roomAvatarsInfo: RoomAvatarsInfo | null;
  clearError: () => void;
  onWatchRoomAvatars: (code: string) => void;
  onJoinRoom: (code: string, player: { name: string; avatar: string }, isTv: boolean, playerId?: string, pin?: string) => void;
  onSetConfig: (config: { mode?: GameMode; activeLevels?: IntensityLevel[]; totalRounds?: number }) => void;
  onSubmitProposal: (question: Question, implicadosIds: string[]) => void;
  onSubmitVerdict: (verdict: string | string[]) => void;
  onSubmitGuess: (guess: string | string[]) => void;
  onSetRevealStage: (revealStage: RevealStage) => void;
  onStartGame: () => void;
  onNextCase: () => void;
  onContinueNextRound: () => void;
  onRepeatGame: () => void;
  onNewGame: () => void;
  onConfirmStay: (stay: boolean) => void;
  onExitGame: () => void;
  onBackToHome: () => void;
}

const MIN_PLAYERS = 5;

export const MobileController: React.FC<MobileControllerProps> = ({
  room,
  error,
  roomAvatarsInfo,
  clearError,
  onWatchRoomAvatars,
  onJoinRoom,
  onSetConfig,
  onSubmitProposal,
  onSubmitVerdict,
  onSubmitGuess,
  onSetRevealStage,
  onStartGame,
  onNextCase,
  onContinueNextRound,
  onRepeatGame,
  onNewGame,
  onConfirmStay,
  onExitGame,
  onBackToHome,
}) => {
  // Detect initial QR query params
  const [initialQrParams] = useState<{ code: string; pin: string }>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return {
        code: (params.get('join') || '').toUpperCase().trim(),
        pin: (params.get('pin') || '').toUpperCase().trim(),
      };
    }
    return { code: '', pin: '' };
  });

  const [usingQrJoin, setUsingQrJoin] = useState<boolean>(
    () => !!(initialQrParams.code && initialQrParams.pin)
  );

  // Local stored player info
  const [playerId, setPlayerId] = useState<string>(() => {
    return localStorage.getItem('fuego_player_id') || '';
  });
  const [playerName, setPlayerName] = useState<string>(() => {
    return localStorage.getItem('fuego_player_name') || '';
  });
  const [playerAvatar, setPlayerAvatar] = useState<string>(() => {
    return localStorage.getItem('fuego_player_avatar') || AVATAR_OPTIONS[0];
  });
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() => {
    return initialQrParams.code || room?.code || '';
  });
  const [pinInput, setPinInput] = useState<string>(() => {
    return initialQrParams.pin || '';
  });

  // Proposal State (Simplified: Write custom OR open 3-suggestion picker -> Step 2 Targets)
  const [proposalStep, setProposalStep] = useState<1 | 2>(1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [catalogQuestions, setCatalogQuestions] = useState<Question[]>([]);
  const [suggestionsList, setSuggestionsList] = useState<Question[]>([]);
  const [discardedIds, setDiscardedIds] = useState<number[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);

  // Custom question state
  const [customText, setCustomText] = useState('');
  const [customTipo, setCustomTipo] = useState<QuestionType>('eleccion');

  // Selected implicados
  const [selectedImplicados, setSelectedImplicados] = useState<string[]>([]);

  // Voting / Guessing State
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [rankingOrder, setRankingOrder] = useState<string[]>([]);
  const [draggedRankId, setDraggedRankId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [voteSubmitted, setVoteSubmitted] = useState(false);
  const [verdictCountdown, setVerdictCountdown] = useState<number | null>(null);
  const activeCaseIdRef = useRef<string | null>(null);
  const rankingOrderRef = useRef<string[]>([]);
  const rankingListRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    id: string;
    pointerId: number;
    startY: number;
    stepHeight: number;
  } | null>(null);

  useEffect(() => {
    rankingOrderRef.current = rankingOrder;
  }, [rankingOrder]);

  // Load catalog questions from server API
  useEffect(() => {
    fetch('/api/questions')
      .then((res) => res.json())
      .then((data) => {
        if (data.questions) {
          setCatalogQuestions(data.questions);
        }
      })
      .catch((err) => console.error('Error fetching questions:', err));
  }, []);

  // Check if player is already registered in the room
  const currentPlayer: Player | undefined = room?.players.find((p) => p.id === playerId);
  const isHost = currentPlayer?.isHost || room?.hostPlayerId === playerId;
  const wasInRoomRef = useRef(false);

  // Watch taken avatars live while on the join screen
  useEffect(() => {
    if (currentPlayer) return;
    const cleanCode = roomCodeInput.trim().toUpperCase();
    if (cleanCode.length >= 3) {
      const timer = setTimeout(() => {
        onWatchRoomAvatars(cleanCode);
      }, 200);
      return () => clearTimeout(timer);
    } else {
      onWatchRoomAvatars('');
    }
  }, [roomCodeInput, currentPlayer, onWatchRoomAvatars]);

  // Compute taken avatars for the room being joined
  const cleanJoinCode = roomCodeInput.trim().toUpperCase();
  const takenAvatars =
    roomAvatarsInfo && roomAvatarsInfo.roomCode === cleanJoinCode
      ? roomAvatarsInfo.takenAvatars
      : [];

  // Auto-select first available avatar if current selection becomes taken
  useEffect(() => {
    if (currentPlayer) return;
    if (takenAvatars.includes(playerAvatar)) {
      const firstFree = AVATAR_OPTIONS.find((av) => !takenAvatars.includes(av));
      if (firstFree) {
        setPlayerAvatar(firstFree);
      }
    }
  }, [takenAvatars, playerAvatar, currentPlayer]);

  useEffect(() => {
    if (currentPlayer) {
      wasInRoomRef.current = true;
    } else if (wasInRoomRef.current) {
      wasInRoomRef.current = false;
      setVoteSubmitted(false);
      setSelectedChoice('');
      localStorage.removeItem('fuego_room_code');
      if (!room) {
        if (!usingQrJoin) {
          setRoomCodeInput('');
          setPinInput('');
        }
      } else {
        setRoomCodeInput(room.code);
      }
    }
  }, [currentPlayer, room, usingQrJoin]);

  // Re-join automatically only if room already exists and player was inside this exact room
  useEffect(() => {
    const savedRoom = localStorage.getItem('fuego_room_code');
    if (
      playerId &&
      playerName &&
      room &&
      savedRoom === room.code &&
      !currentPlayer &&
      room.players.some((p) => p.id === playerId)
    ) {
      onJoinRoom(room.code, { name: playerName, avatar: playerAvatar }, false, playerId, pinInput);
    }
  }, [playerId, playerName, currentPlayer, room, onJoinRoom, playerAvatar, pinInput]);

  // Handle joining room
  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!playerName.trim() || !roomCodeInput.trim() || !pinInput.trim()) return;
    if (takenAvatars.includes(playerAvatar)) return;
    sound.playClick();

    const cleanCode = roomCodeInput.trim().toUpperCase();
    const cleanPin = pinInput.trim().toUpperCase();
    const newId = playerId || 'p_' + Math.random().toString(36).substring(2, 9);
    setPlayerId(newId);
    localStorage.setItem('fuego_player_id', newId);
    localStorage.setItem('fuego_player_name', playerName.trim());
    localStorage.setItem('fuego_player_avatar', playerAvatar);
    localStorage.setItem('fuego_room_code', cleanCode);

    onJoinRoom(cleanCode, { name: playerName.trim(), avatar: playerAvatar }, false, newId, cleanPin);
  };

  // Pick a random question matching room activeLevels and avoiding already shown/used IDs
  const pickRandomFilteredQuestion = (excludeIds: number[]): Question | null => {
    if (catalogQuestions.length === 0) return null;
    const activeSet = new Set(room?.activeLevels || ['verde', 'amarillo', 'naranja', 'rojo']);
    const levelPool = catalogQuestions.filter((q) => activeSet.has(q.nivel));
    const basePool = levelPool.length > 0 ? levelPool : catalogQuestions;

    const usedSet = new Set([...(room?.usedQuestionIds || []), ...excludeIds]);
    const freshPool = basePool.filter((q) => !usedSet.has(q.id));
    const pool = freshPool.length > 0 ? freshPool : basePool.filter((q) => !excludeIds.includes(q.id));
    const finalPool = pool.length > 0 ? pool : basePool;
    return finalPool[Math.floor(Math.random() * finalPool.length)] || null;
  };

  const dealThreeSuggestions = (alreadyDiscarded: number[] = []) => {
    const picked: Question[] = [];
    const exclude = [...alreadyDiscarded];
    for (let i = 0; i < 3; i++) {
      const q = pickRandomFilteredQuestion(exclude);
      if (q) {
        picked.push(q);
        exclude.push(q.id);
      }
    }
    setSuggestionsList(picked);
  };

  // Reset proposal state whenever entering propuesta_cruzada or a new round starts
  useEffect(() => {
    if (room?.stage !== 'propuesta_cruzada') return;
    setProposalStep(1);
    setShowSuggestions(false);
    setSelectedQuestion(null);
    setCustomText('');
    setCustomTipo('eleccion');
    setSelectedImplicados([]);
    setDiscardedIds([]);
    setSuggestionsList([]);
  }, [room?.stage, room?.roundNumber]);

  const handleOpenSuggestions = () => {
    sound.playClick();
    if (suggestionsList.length === 0) {
      dealThreeSuggestions(discardedIds);
    }
    setShowSuggestions(true);
  };

  const handleDiscardSuggestion = (idx: number) => {
    sound.playClick();
    const removed = suggestionsList[idx];
    const nextDiscarded = removed ? [...discardedIds, removed.id] : discardedIds;
    setDiscardedIds(nextDiscarded);

    const otherIds = suggestionsList.filter((_, i) => i !== idx).map((q) => q.id);
    const replacement = pickRandomFilteredQuestion([...nextDiscarded, ...otherIds]);
    if (replacement) {
      const updated = [...suggestionsList];
      updated[idx] = replacement;
      setSuggestionsList(updated);
    }
  };

  // Reset vote state ONLY when moving to a new case (never wipe selection on exposicion -> suspenso)
  const currentCaseId = room?.casesQueue?.[room.currentCaseIndex]?.caseId || null;
  useEffect(() => {
    const isNewCase = activeCaseIdRef.current !== currentCaseId;
    activeCaseIdRef.current = currentCaseId;

    if (isNewCase) {
      setSelectedChoice('');
      setVoteSubmitted(false);
      dragStateRef.current = null;
      setDraggedRankId(null);
      setDragOffsetY(0);

      if (room?.casesQueue && room.casesQueue[room.currentCaseIndex]) {
        const currentCase = room.casesQueue[room.currentCaseIndex];
        setRankingOrder([...currentCase.implicadosIds]);
      }
    }

    if (room?.casesQueue && room.casesQueue[room.currentCaseIndex] && currentPlayer) {
      const currentCase = room.casesQueue[room.currentCaseIndex];
      const hasVoted =
        currentCase.supremoId === currentPlayer.id
          ? Boolean(currentCase.verdict)
          : currentCase.guesses[currentPlayer.id] !== undefined;
      if (hasVoted) {
        setVoteSubmitted(true);
      }
    }
  }, [currentCaseId, room?.stage, currentPlayer?.id]);

  // Live 3-second countdown after Supremo emits verdict in Modo Competitivo
  useEffect(() => {
    const deadline = room?.verdictDeadline;
    if (!deadline || room?.mode !== 'competitivo' || room?.stage === 'resolucion') {
      setVerdictCountdown(null);
      return;
    }

    const updateRemaining = () => {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        setVerdictCountdown(0);
      } else {
        setVerdictCountdown(Math.min(3, Math.ceil(remainingMs / 1000)));
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 100);
    return () => clearInterval(interval);
  }, [room?.verdictDeadline, room?.mode, room?.stage]);

  // Move item in ranking order
  const moveRankingItem = (index: number, direction: 'up' | 'down') => {
    sound.playClick();
    const newOrder = [...rankingOrder];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newOrder.length) {
      const temp = newOrder[index];
      newOrder[index] = newOrder[targetIndex];
      newOrder[targetIndex] = temp;
      setRankingOrder(newOrder);
    }
  };

  // Drag-and-drop handlers (Pointer Events: works on touchscreens and mouse)
  const handleRankPointerDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (rankingOrderRef.current.length < 2) return;

    let stepHeight = 70;
    const container = rankingListRef.current;
    if (container && container.children.length >= 2) {
      const r0 = (container.children[0] as HTMLElement).getBoundingClientRect();
      const r1 = (container.children[1] as HTMLElement).getBoundingClientRect();
      const measured = r1.top - r0.top;
      if (measured > 20) stepHeight = measured;
    }

    dragStateRef.current = {
      id,
      pointerId: e.pointerId,
      startY: e.clientY,
      stepHeight,
    };
    setDraggedRankId(id);
    setDragOffsetY(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on unsupported environments
    }
  };

  const handleRankPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;

    const currentOrder = rankingOrderRef.current;
    let currentIndex = currentOrder.indexOf(ds.id);
    if (currentIndex === -1) return;

    let dy = e.clientY - ds.startY;
    const threshold = ds.stepHeight * 0.55;
    let swapped = false;
    let nextOrder = currentOrder;

    while (dy >= threshold && currentIndex < nextOrder.length - 1) {
      if (!swapped) nextOrder = [...nextOrder];
      const tmp = nextOrder[currentIndex];
      nextOrder[currentIndex] = nextOrder[currentIndex + 1];
      nextOrder[currentIndex + 1] = tmp;
      currentIndex += 1;
      ds.startY += ds.stepHeight;
      dy -= ds.stepHeight;
      swapped = true;
    }

    while (dy <= -threshold && currentIndex > 0) {
      if (!swapped) nextOrder = [...nextOrder];
      const tmp = nextOrder[currentIndex];
      nextOrder[currentIndex] = nextOrder[currentIndex - 1];
      nextOrder[currentIndex - 1] = tmp;
      currentIndex -= 1;
      ds.startY -= ds.stepHeight;
      dy += ds.stepHeight;
      swapped = true;
    }

    if (swapped) {
      sound.playClick();
      rankingOrderRef.current = nextOrder;
      setRankingOrder(nextOrder);
    }

    // Clamp slight overscroll past first/last card
    const minOffset = currentIndex === 0 ? -ds.stepHeight * 0.25 : -ds.stepHeight * 0.85;
    const maxOffset = currentIndex === nextOrder.length - 1 ? ds.stepHeight * 0.25 : ds.stepHeight * 0.85;
    setDragOffsetY(Math.max(minOffset, Math.min(maxOffset, dy)));
  };

  const handleRankPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    dragStateRef.current = null;
    setDraggedRankId(null);
    setDragOffsetY(0);
  };

  // Submit Proposal
  const handleProposalSubmit = () => {
    sound.playClick();
    if (!selectedQuestion || selectedImplicados.length < 2) return;
    onSubmitProposal(selectedQuestion, selectedImplicados);
  };

  // Submit Vote/Guess
  const handleVoteSubmit = () => {
    if (!room || !currentPlayer) return;
    const currentCase = room.casesQueue[room.currentCaseIndex];
    if (!currentCase) return;

    sound.playClick();
    const isSupremo = currentCase.supremoId === currentPlayer.id;
    const isRanking = currentCase.question.tipo === 'ranking';

    const valueToSend = isRanking ? rankingOrder : selectedChoice;
    if (!isRanking && !selectedChoice) {
      return;
    }

    if (isSupremo) {
      onSubmitVerdict(valueToSend);
    } else {
      onSubmitGuess(valueToSend);
    }
    setVoteSubmitted(true);
  };

  // Helper to toggle intensity level from host phone in lobby
  const toggleLevel = (lvl: IntensityLevel) => {
    if (!room) return;
    sound.playClick();
    const next = new Set(room.activeLevels);
    if (next.has(lvl)) {
      if (next.size > 1) next.delete(lvl);
    } else {
      next.add(lvl);
    }
    onSetConfig({ activeLevels: Array.from(next) });
  };

  // VIEW 1: JOIN FORM (If not connected as a player)
  if (!currentPlayer) {
    const allAvatarsTaken = AVATAR_OPTIONS.every((av) => takenAvatars.includes(av));

    return (
      <div className="max-w-md mx-auto px-4 py-5 sm:py-8">
        <div className="bg-stone-900/90 border border-amber-900/40 rounded-3xl p-5 sm:p-6 shadow-2xl backdrop-blur-md">
          {/* Back button to landing */}
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onBackToHome();
              }}
              className="text-xs font-bold text-stone-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Volver</span>
            </button>
            {usingQrJoin && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setUsingQrJoin(false);
                }}
                className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer"
              >
                Cambiar sala
              </button>
            )}
          </div>

          {/* Header */}
          <div className="text-center mb-5">
            <BrandLogo size="mobile" />
            <h2 className="text-lg font-black text-amber-300 font-serif">
              Unirse a la Partida
            </h2>
            {usingQrJoin ? (
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-600/50 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Sala {roomCodeInput} detectada por QR</span>
              </div>
            ) : (
              <p className="text-xs text-stone-400 mt-1">
                Ingresa el código de sala y el NIP que ves en la Smart TV.
              </p>
            )}
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-950/90 border border-red-600/70 text-red-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Room code & PIN inputs (hidden if player entered via QR with both code & PIN) */}
            {!usingQrJoin && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400 block mb-1.5">
                    Código Sala:
                  </label>
                  <input
                    type="text"
                    value={roomCodeInput}
                    onChange={(e) => {
                      clearError();
                      setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    }}
                    placeholder="EJ: A4F9K"
                    maxLength={10}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-3 font-mono text-lg font-black tracking-widest text-amber-400 text-center uppercase focus:outline-none focus:border-amber-500 shadow-inner"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400 flex items-center gap-1 mb-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-orange-400" />
                    <span>NIP:</span>
                  </label>
                  <input
                    type="text"
                    value={pinInput}
                    onChange={(e) => {
                      clearError();
                      setPinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    }}
                    placeholder="1234"
                    maxLength={8}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-3 font-mono text-lg font-black tracking-widest text-orange-300 text-center uppercase focus:outline-none focus:border-amber-500 shadow-inner"
                    required
                  />
                </div>
              </div>
            )}

            {/* Player name input */}
            <div>
              <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400 block mb-1.5">
                Tu Nombre o Apodo:
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => {
                  clearError();
                  setPlayerName(e.target.value);
                }}
                placeholder="Ej: Juan, Sofía, El Chino"
                maxLength={20}
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-4 py-3 text-stone-100 font-bold focus:outline-none focus:border-amber-500 shadow-inner"
                required
              />
            </div>

            {/* Avatar picker (28 unique avatars, taken ones disabled live) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
                  Elige tu Avatar:
                </label>
                {takenAvatars.length > 0 && (
                  <span className="text-[10px] text-stone-400 font-semibold">
                    {takenAvatars.length} en uso (bloqueados)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {AVATAR_OPTIONS.map((av) => {
                  const isTaken = takenAvatars.includes(av);
                  const isSelected = playerAvatar === av && !isTaken;
                  return (
                    <button
                      key={av}
                      type="button"
                      disabled={isTaken}
                      onClick={() => {
                        sound.playClick();
                        clearError();
                        setPlayerAvatar(av);
                      }}
                      title={isTaken ? 'Avatar ya elegido por otro jugador' : 'Elegir este avatar'}
                      className={`relative h-10 rounded-xl text-xl flex items-center justify-center transition-all ${
                        isTaken
                          ? 'bg-stone-950/40 border border-stone-800/60 opacity-25 grayscale cursor-not-allowed'
                          : isSelected
                          ? 'bg-amber-500/25 border-2 border-amber-500 scale-110 shadow-md cursor-pointer'
                          : 'bg-stone-950 border border-stone-800 hover:border-stone-600 cursor-pointer'
                      }`}
                    >
                      <span>{av}</span>
                      {isTaken && (
                        <Lock className="w-2.5 h-2.5 text-stone-300 absolute bottom-0.5 right-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
              {allAvatarsTaken && (
                <p className="text-xs text-red-400 font-bold mt-2">
                  Todos los avatares de esta sala están ocupados.
                </p>
              )}
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={allAvatarsTaken || takenAvatars.includes(playerAvatar)}
              className={`w-full py-4 rounded-2xl font-black text-base tracking-wider uppercase shadow-xl flex items-center justify-center gap-2 mt-2 transition-all ${
                allAvatarsTaken || takenAvatars.includes(playerAvatar)
                  ? 'bg-stone-800 text-stone-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white shadow-red-950/60 hover:brightness-110 cursor-pointer'
              }`}
            >
              <span>¡Entrar al Fuego!</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // VIEW 1.5: STAY OR EXIT CONFIRMATION (After Host/TV hits "Nueva partida")
  if (currentPlayer.stayPending && room) {
    return (
      <div className="max-w-md mx-auto px-4 py-10 text-center">
        <div className="bg-stone-900/95 border border-amber-500/60 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-full bg-amber-950/80 border-2 border-amber-500/70 flex items-center justify-center text-4xl mx-auto shadow">
            {currentPlayer.avatar}
          </div>
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 block mb-1">
              Sala {room.code} • Nueva Partida
            </span>
            <h2 className="text-2xl font-black text-stone-100 font-serif">
              ¿Sigues en el juego, {currentPlayer.name}?
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">
              Se ha abierto una nueva partida en el Lobby. ¿Deseas mantenerte conectado o salir del juego?
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onConfirmStay(true);
              }}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-sm uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Seguir conectado</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onConfirmStay(false);
              }}
              className="w-full py-3.5 rounded-2xl bg-stone-950 hover:bg-red-950/50 border border-stone-700 hover:border-red-600/60 text-stone-300 hover:text-red-200 font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-400" />
              <span>Salir del juego</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // VIEW 2: LOBBY (Waiting for 5+ players; Host can configure room right from their phone)
  if (room?.stage === 'lobby') {
    const pendingCount = room.players.filter((p) => p.stayPending).length;
    const canStart = room.players.length >= MIN_PLAYERS && pendingCount === 0;

    return (
      <div className="max-w-md mx-auto px-4 py-5 pb-12 space-y-4">
        <div className="bg-stone-900/90 border border-stone-800 rounded-3xl p-5 shadow-2xl text-center">
          <div className="w-14 h-14 rounded-full bg-stone-950 border-2 border-amber-500/60 flex items-center justify-center text-3xl mx-auto mb-2 shadow">
            {currentPlayer.avatar}
          </div>
          <h2 className="text-xl font-black text-stone-100 font-serif">
            ¡Hola, {currentPlayer.name}!
          </h2>
          <p className="text-xs text-emerald-400 font-bold flex items-center justify-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            Conectado a la Sala {room.code} {isHost ? '• Anfitrión ★' : ''}
          </p>

          <div className="my-4 p-3.5 rounded-2xl bg-stone-950/80 border border-stone-800 text-left">
            <span className="text-[11px] uppercase font-extrabold text-stone-400 tracking-wider block mb-2">
              Jugadores en la mesa ({room.players.length} / mín. {MIN_PLAYERS}):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {room.players.map((p) => (
                <span
                  key={p.id}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                    p.stayPending
                      ? 'bg-amber-950/30 border-amber-700/60 text-amber-200'
                      : p.id === currentPlayer.id
                      ? 'bg-amber-950/60 border-amber-600 text-amber-300'
                      : 'bg-stone-900 border-stone-800 text-stone-300'
                  }`}
                >
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                  {p.isHost && <span className="text-[10px] text-amber-400">★</span>}
                  {p.stayPending && <span className="text-[9px] text-amber-400">...</span>}
                </span>
              ))}
            </div>
          </div>

          {!isHost && (
            <p className="text-xs text-stone-400 leading-relaxed">
              Observa la <strong>Smart TV</strong> para ver el código QR y la configuración.
              Esperando a que se reúnan al menos <strong>{MIN_PLAYERS} jugadores</strong> para iniciar...
            </p>
          )}
        </div>

        {/* Editable Match Configuration for Host (First Player Joined) */}
        {isHost && (
          <div className="bg-stone-900/90 border border-amber-800/40 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-800 pb-2">
              <Sliders className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm text-stone-100">
                Configurar Partida (Sincronizado con TV)
              </h3>
            </div>

            {/* Game Mode */}
            <div>
              <label className="text-[10px] font-extrabold text-stone-400 uppercase tracking-wider block mb-1.5">
                Modo de Juego:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSetConfig({ mode: 'libre' });
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    room.mode === 'libre'
                      ? 'bg-amber-950/60 border-amber-500 text-white'
                      : 'bg-stone-950 border-stone-800 text-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-amber-300">Libre</span>
                    <Shield className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <span className="text-[10px] text-stone-300 block mt-0.5">Sin puntos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSetConfig({ mode: 'competitivo', totalRounds: room.totalRounds >= 1 ? room.totalRounds : 5 });
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    room.mode === 'competitivo'
                      ? 'bg-red-950/60 border-orange-500 text-white'
                      : 'bg-stone-950 border-stone-800 text-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-orange-300">Competitivo</span>
                    <Zap className="w-3.5 h-3.5 text-orange-400" />
                  </div>
                  <span className="text-[10px] text-stone-300 block mt-0.5">Con puntos</span>
                </button>
              </div>
            </div>

            {/* Intensity Levels */}
            <div>
              <label className="text-[10px] font-extrabold text-stone-400 uppercase tracking-wider block mb-1.5">
                Niveles de Intensidad:
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { key: 'verde', label: 'Verde', emoji: '🟢', active: 'bg-emerald-950/80 border-emerald-500 text-emerald-300' },
                    { key: 'amarillo', label: 'Amar.', emoji: '🟡', active: 'bg-yellow-950/80 border-yellow-500 text-yellow-300' },
                    { key: 'naranja', label: 'Nar.', emoji: '🟠', active: 'bg-orange-950/80 border-orange-500 text-orange-300' },
                    { key: 'rojo', label: 'Rojo', emoji: '🔴', active: 'bg-red-950/80 border-red-500 text-red-300' },
                  ] as const
                ).map((lvl) => (
                  <button
                    key={lvl.key}
                    type="button"
                    onClick={() => toggleLevel(lvl.key)}
                    className={`p-1.5 rounded-xl border text-[10px] font-bold text-center cursor-pointer ${
                      room.activeLevels.includes(lvl.key)
                        ? lvl.active
                        : 'bg-stone-950 border-stone-800 text-stone-500'
                    }`}
                  >
                    <span className="block text-sm">{lvl.emoji}</span>
                    <span>{lvl.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Total Rounds (Competitivo only) */}
            {room.mode === 'competitivo' && (
              <div className="pt-2 border-t border-stone-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-stone-300 uppercase tracking-wider">
                    Rondas totales:
                  </span>
                  <span className="text-xs font-black text-orange-400 tabular-nums">
                    {room.totalRounds} {room.totalRounds === 1 ? 'ronda' : 'rondas'}
                  </span>
                </div>
                <div className="grid grid-cols-9 gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((rounds) => (
                    <button
                      key={rounds}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onSetConfig({ totalRounds: rounds });
                      }}
                      className={`py-1.5 rounded-lg font-bold cursor-pointer tabular-nums ${
                        room.totalRounds === rounds
                          ? 'bg-orange-600 text-white'
                          : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      {rounds}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              disabled={!canStart}
              onClick={() => {
                sound.playGong();
                onStartGame();
              }}
              className={`w-full py-3.5 rounded-2xl font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                canStart
                  ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white shadow-lg cursor-pointer'
                  : 'bg-stone-800 text-stone-500 cursor-not-allowed'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {canStart
                  ? 'Iniciar Partida 🔥'
                  : pendingCount > 0
                  ? `Confirmando (${pendingCount} pend.)`
                  : `Faltan jugadores (${room.players.length}/${MIN_PLAYERS})`}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // VIEW 3: PROPUESTA CRUZADA (Simplified: Write custom OR open 3-suggestion screen -> Target Players)
  if (room?.stage === 'propuesta_cruzada') {
    const assignedSupremoId = room.assignmentMap[currentPlayer.id];
    const assignedSupremo = room.players.find((p) => p.id === assignedSupremoId);
    const hasAlreadySubmitted = room.casesQueue.some((c) => c.provocadorId === currentPlayer.id);
    const allCasesClosed = room.casesQueue.length >= room.players.length;

    if (hasAlreadySubmitted) {
      return (
        <div className="max-w-md mx-auto px-4 py-10 text-center">
          <div className="bg-stone-900/90 border border-emerald-700/50 rounded-3xl p-7 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-emerald-950 border border-emerald-500/60 flex items-center justify-center mx-auto mb-4 text-emerald-400">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-black text-emerald-300 font-serif mb-2">
              ¡Caso Enviado!
            </h3>
            <p className="text-sm text-stone-300 mb-6 leading-relaxed">
              {allCasesClosed
                ? '¡Todos los casos están cerrados! Observa la cuenta regresiva en la Smart TV para iniciar la ronda.'
                : `Tu caso para ${assignedSupremo?.avatar || ''} ${assignedSupremo?.name || 'el Supremo'} ya aparece en verde en la Smart TV. Esperando a los demás jugadores...`}
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-amber-400 font-bold bg-stone-950 px-4 py-2 rounded-full border border-stone-800">
              <Clock className="w-4 h-4 animate-spin" />
              <span>{allCasesClosed ? 'Comenzando ronda en Smart TV...' : 'Mira la Smart TV para ver quién falta'}</span>
            </div>
          </div>
        </div>
      );
    }

    // Target player pool: ALL players EXCEPT the assigned Supremo (Provocador CAN be selected!)
    const eligibleImplicados = room.players.filter((p) => p.id !== assignedSupremoId);

    const levelIcons: Record<IntensityLevel, string> = {
      verde: '🟢',
      amarillo: '🟡',
      naranja: '🟠',
      rojo: '🔴',
    };

    const handleContinueWithCustom = () => {
      if (!customText.trim()) return;
      sound.playClick();
      setSelectedQuestion({
        id: Date.now(),
        nivel: room.activeLevels?.[0] || 'amarillo',
        tipo: customTipo,
        texto_pregunta: customText.trim(),
        custom: true,
        authorName: currentPlayer.name,
      });
      setProposalStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handlePickSuggestion = (q: Question) => {
      sound.playClick();
      setSelectedQuestion(q);
      setShowSuggestions(false);
      setProposalStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Suggestions Screen (dedicated clean overlay/view with 3 random suggestions)
    if (proposalStep === 1 && showSuggestions) {
      return (
        <div className="max-w-lg mx-auto px-4 py-4 pb-12 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-black text-amber-300 font-serif">
                Elige una pregunta sugerida
              </h3>
              <p className="text-xs text-stone-400">
                Para el Supremo <strong className="text-white">{assignedSupremo?.avatar} {assignedSupremo?.name}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setShowSuggestions(false);
              }}
              className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-white flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
              <span>Cerrar</span>
            </button>
          </div>

          <div className="space-y-3">
            {suggestionsList.length === 0 ? (
              <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-400">
                Cargando sugerencias del banco de preguntas...
              </div>
            ) : (
              suggestionsList.map((q, idx) => (
                <div
                  key={`${idx}-${q.id}`}
                  onClick={() => handlePickSuggestion(q)}
                  className="p-4 rounded-2xl bg-stone-900/90 hover:bg-amber-950/35 border border-stone-800 hover:border-amber-500 transition-all cursor-pointer space-y-2.5 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-stone-400 flex items-center gap-1.5">
                      <span>{levelIcons[q.nivel] || '🔥'}</span>
                      <span>{q.nivel}</span>
                      <span>•</span>
                      <span className="text-amber-300">{q.tipo === 'ranking' ? 'Ranking' : 'Elección'}</span>
                    </span>
                    <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                      Elegir <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <p className="text-sm font-bold text-stone-100 leading-snug">
                    "{q.texto_pregunta}"
                  </p>

                  <div className="flex items-center justify-end pt-2 border-t border-stone-800/80">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDiscardSuggestion(idx);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-amber-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Otra pregunta</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowSuggestions(false);
            }}
            className="w-full py-3.5 rounded-2xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver a redactar mi propia pregunta</span>
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-lg mx-auto px-4 py-4 pb-12 space-y-4">
        {/* Supremo Assignment Banner */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-red-950/80 via-orange-950/60 to-stone-950 border border-orange-500/60 shadow-lg text-center space-y-1.5">
          <p className="text-xs uppercase font-bold tracking-wider text-orange-300">
            Responderá tu pregunta o dilema
          </p>
          <div className="text-lg sm:text-xl font-black text-amber-300 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-white bg-amber-950/80 border border-amber-500/40 px-3 py-1 rounded-xl">
              <span>{assignedSupremo?.avatar}</span>
              <span>{assignedSupremo?.name}</span>
            </span>
          </div>
          <p className="text-[11px] text-stone-300 leading-snug">
            Escribe tu propia pregunta o dilema, o toca el botón para explorar sugerencias del banco.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-between px-1 text-[11px] font-extrabold uppercase tracking-wider">
          <span className="text-amber-400">
            {proposalStep === 1 ? 'Paso 1 de 2 • Tu Pregunta o Dilema' : 'Paso 2 de 2 • Jugadores Objetivo'}
          </span>
          <div className="flex items-center gap-1.5">
            <span className={`w-6 h-1.5 rounded-full ${proposalStep === 1 ? 'bg-amber-400' : 'bg-emerald-500'}`} />
            <span className={`w-6 h-1.5 rounded-full ${proposalStep === 2 ? 'bg-amber-400' : 'bg-stone-800'}`} />
          </div>
        </div>

        {proposalStep === 1 ? (
          <div className="space-y-4">
            {/* Custom Question Box */}
            <div className="rounded-3xl p-4 sm:p-5 bg-stone-900/90 border border-stone-800 space-y-3 shadow-xl">
              <label className="text-xs font-extrabold uppercase tracking-wider text-amber-300 block">
                ✍️ Redacta tu propia pregunta o dilema
              </label>

              <textarea
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Ej: ¿Quién de ellos sería el último en sobrevivir a un apocalipsis?"
                rows={4}
                className="w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500 shadow-inner"
              />

              {/* Type selector appears ONLY once the player starts writing */}
              {customText.trim().length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                    Tipo de respuesta del Supremo:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setCustomTipo('eleccion');
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        customTipo === 'eleccion'
                          ? 'bg-amber-950/90 border-amber-500 text-amber-200 shadow'
                          : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">Elección</span>
                      <span className="block text-[10px] opacity-80 leading-tight">Elige a 1 jugador</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setCustomTipo('ranking');
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        customTipo === 'ranking'
                          ? 'bg-amber-950/90 border-amber-500 text-amber-200 shadow'
                          : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">Ranking</span>
                      <span className="block text-[10px] opacity-80 leading-tight">Ordena de mayor a menor</span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={customText.trim().length === 0}
                onClick={handleContinueWithCustom}
                className={`w-full py-3.5 rounded-2xl font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                  customText.trim().length > 0
                    ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white shadow-lg hover:brightness-110 cursor-pointer'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed opacity-60'
                }`}
              >
                <span>Siguiente: Elegir jugadores</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Divider & Button to open Suggestions Screen */}
            <div className="flex items-center gap-3 px-2">
              <div className="h-px flex-1 bg-stone-800" />
              <span className="text-[10px] uppercase font-bold tracking-widest text-stone-500">o si prefieres</span>
              <div className="h-px flex-1 bg-stone-800" />
            </div>

            <button
              type="button"
              onClick={handleOpenSuggestions}
              className="w-full py-4 px-5 rounded-2xl bg-stone-900 hover:bg-amber-950/40 border border-amber-700/50 hover:border-amber-500 text-amber-300 font-black text-sm flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer"
            >
              <Lightbulb className="w-5 h-5" />
              <span>Ver sugerencias de preguntas</span>
            </button>
          </div>
        ) : (
          /* STEP 2: Select Target Players (Implicados) - Provocador IS allowed, only Supremo excluded */
          <div className="space-y-4">
            {selectedQuestion && (
              <div className="p-4 rounded-2xl bg-stone-900/90 border border-amber-600/40 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-amber-400 tracking-wider block">
                  Tu pregunta elegida ({selectedQuestion.tipo === 'ranking' ? 'Ranking' : 'Elección'}):
                </span>
                <p className="text-sm font-bold text-stone-100 leading-snug">
                  "{selectedQuestion.texto_pregunta}"
                </p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-stone-200 block">
                    ¿Sobre quiénes responderá? ({selectedImplicados.length})
                  </span>
                  <span className="text-[11px] text-stone-400">
                    Mínimo 2 jugadores. Puedes incluirte a ti mismo.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    if (selectedImplicados.length === eligibleImplicados.length) {
                      setSelectedImplicados([]);
                    } else {
                      setSelectedImplicados(eligibleImplicados.map((p) => p.id));
                    }
                  }}
                  className="text-[11px] font-bold text-amber-400 hover:text-amber-300 px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 shrink-0 cursor-pointer"
                >
                  {selectedImplicados.length === eligibleImplicados.length ? 'Limpiar' : 'Todos'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {eligibleImplicados.map((p) => {
                  const isSelected = selectedImplicados.includes(p.id);
                  const isSelf = p.id === currentPlayer.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        if (isSelected) {
                          setSelectedImplicados(selectedImplicados.filter((id) => id !== p.id));
                        } else {
                          setSelectedImplicados([...selectedImplicados, p.id]);
                        }
                      }}
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-red-950/60 border-2 border-red-500 text-red-100 shadow'
                          : 'bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-xl">{p.avatar}</span>
                        <span className="truncate">
                          {p.name}
                          {isSelf && <span className="text-[10px] text-amber-400 ml-1">(Tú)</span>}
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-red-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setProposalStep(1);
                }}
                className="sm:w-2/5 py-3.5 px-4 rounded-2xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Cambiar pregunta</span>
              </button>

              <button
                type="button"
                disabled={selectedImplicados.length < 2}
                onClick={handleProposalSubmit}
                className={`sm:w-3/5 py-4 px-4 rounded-2xl font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                  selectedImplicados.length >= 2
                    ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white shadow-xl shadow-red-950/60 hover:brightness-110 cursor-pointer'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed opacity-60'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>
                  {selectedImplicados.length >= 2
                    ? 'Enviar Caso al Supremo 🔥'
                    : `Elige mínimo 2 (${selectedImplicados.length}/2)`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // VIEW: FIN DE RONDA (MODO LIBRE)
  if (room?.stage === 'fin_ronda_libre') {
    return (
      <div className="max-w-md mx-auto px-4 py-8 text-center space-y-6">
        <div className="bg-stone-900/90 border border-amber-600/50 rounded-3xl p-6 shadow-2xl space-y-5">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-amber-950/80 border border-amber-500/60 flex items-center justify-center mx-auto mb-3 text-amber-400">
              <Sparkles className="w-7 h-7" />
            </div>
            <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 block mb-1">
              Modo Libre • Fin de Ronda #{room.roundNumber}
            </span>
            <h3 className="text-2xl font-black text-stone-100 font-serif">
              ¡Ronda Completada!
            </h3>
            <p className="text-xs text-stone-400 mt-1.5 leading-relaxed">
              {isHost
                ? 'Como Anfitrión, decide qué hará la mesa a continuación:'
                : 'Decidiendo en la Smart TV si continúan con otra ronda...'}
            </p>
          </div>

          {isHost ? (
            <div className="space-y-3 text-left">
              <button
                onClick={() => {
                  sound.playGong();
                  onContinueNextRound();
                }}
                className="w-full p-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-sm flex items-center justify-between shadow-lg cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Play className="w-5 h-5 fill-current shrink-0" />
                  <div>
                    <span className="block">Continuar nueva ronda</span>
                    <span className="text-[11px] font-medium text-amber-100">Mismos jugadores (Por defecto)</span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 shrink-0" />
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  onNewGame();
                }}
                className="w-full p-4 rounded-2xl bg-stone-950 hover:bg-stone-800 border border-stone-700 text-stone-100 font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <span className="block">Nueva partida</span>
                    <span className="text-[11px] font-normal text-stone-400">Volver al Lobby con configuración y QR</span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-stone-500 shrink-0" />
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  onExitGame();
                }}
                className="w-full p-4 rounded-2xl bg-stone-950 hover:bg-red-950/50 border border-stone-800 hover:border-red-600/60 text-stone-300 font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <LogOut className="w-5 h-5 text-red-400 shrink-0" />
                  <div>
                    <span className="block">Salir del juego</span>
                    <span className="text-[11px] font-normal text-stone-400">Cerrar sala actual</span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-stone-600 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 text-xs text-stone-300">
              Observa la <strong>Smart TV</strong> para continuar con la siguiente ronda o iniciar una nueva partida.
            </div>
          )}
        </div>
      </div>
    );
  }

  // VIEW 6: PODIO (MODO COMPETITIVO)
  if (room?.stage === 'podio') {
    const titlesWon = (room.honorTitles || []).filter((t) => t.winnerPlayerId === currentPlayer.id);
    const sortedPlayers = [...room.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.stats.correctGuesses !== a.stats.correctGuesses) {
        return b.stats.correctGuesses - a.stats.correctGuesses;
      }
      return a.name.localeCompare(b.name);
    });
    const myRank = Math.max(1, sortedPlayers.findIndex((p) => p.id === currentPlayer.id) + 1);
    const totalPlayers = sortedPlayers.length;
    const isTop3 = myRank <= 3;

    const rankEmoji = myRank === 1 ? '🥇' : myRank === 2 ? '🥈' : myRank === 3 ? '🥉' : '🏅';
    const cardBorder =
      myRank === 1
        ? 'border-amber-400/90 bg-gradient-to-b from-amber-950/60 via-stone-900 to-stone-950 shadow-[0_0_30px_rgba(245,158,11,0.2)]'
        : myRank === 2
        ? 'border-slate-400/70 bg-gradient-to-b from-slate-800/60 via-stone-900 to-stone-950'
        : myRank === 3
        ? 'border-amber-700/80 bg-gradient-to-b from-amber-950/45 via-stone-900 to-stone-950'
        : 'border-stone-700 bg-stone-900/95';
    const badgeStyle =
      myRank === 1
        ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
        : myRank === 2
        ? 'bg-slate-400/15 border-slate-300/60 text-slate-100'
        : myRank === 3
        ? 'bg-amber-700/25 border-amber-600/60 text-amber-300'
        : 'bg-stone-800 border-stone-700 text-stone-300';
    const scoreColor =
      currentPlayer.score < 0
        ? 'text-red-400'
        : myRank === 1
        ? 'text-amber-300'
        : myRank === 2
        ? 'text-slate-100'
        : 'text-amber-400';

    return (
      <div className="max-w-md mx-auto px-4 py-6 text-center space-y-5">
        <div className={`border rounded-3xl p-6 shadow-2xl ${cardBorder}`}>
          <span className="text-5xl block mb-2 leading-none">{rankEmoji}</span>

          <div className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-xs font-black uppercase tracking-wider mb-3 ${badgeStyle}`}>
            <span>{myRank}º lugar</span>
            <span className="opacity-60">•</span>
            <span className="opacity-80">de {totalPlayers}</span>
          </div>

          <h3 className="text-2xl font-black text-stone-100 font-serif leading-tight">
            {currentPlayer.avatar} {currentPlayer.name}
          </h3>
          <p className="text-[11px] uppercase tracking-widest text-stone-400 font-bold mt-0.5 mb-4">
            {isTop3 ? '¡Llegaste al podio final!' : 'Fin de la partida'}
          </p>

          {/* Final Score & Stats */}
          <div className="p-4 rounded-2xl bg-stone-950/85 border border-stone-800 mb-4">
            <div className="flex items-baseline justify-center gap-1.5 tabular-nums">
              <span className={`font-mono text-4xl font-black leading-none ${scoreColor}`}>
                {currentPlayer.score}
              </span>
              <span className="text-xs font-bold uppercase text-stone-400">
                {Math.abs(currentPlayer.score) === 1 ? 'pt' : 'pts'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-stone-800/80 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-500 block">Aciertos</span>
                <span className="font-mono font-extrabold text-stone-200">
                  {currentPlayer.stats.correctGuesses}/{currentPlayer.stats.totalGuesses || 0}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-500 block">Confundidos</span>
                <span className="font-mono font-extrabold text-stone-200">
                  {currentPlayer.stats.fooledGuesses}
                </span>
              </div>
            </div>
          </div>

          {/* Menciones honoríficas */}
          {titlesWon.length > 0 ? (
            <div className="space-y-2.5 text-left">
              <span className="text-[11px] uppercase font-black text-amber-400 tracking-wider block text-center">
                {titlesWon.length === 1
                  ? '🏆 Mención honorífica recibida'
                  : `🏆 ${titlesWon.length} menciones honoríficas recibidas`}
              </span>
              {titlesWon.map((t, i) => (
                <div key={i} className="p-3.5 rounded-2xl bg-stone-950/90 border border-amber-500/50 text-left space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-amber-950/60 border border-amber-600/40 flex items-center justify-center text-xl shrink-0">
                      {t.icon}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[9px] uppercase font-black tracking-widest text-amber-400/80 block">
                        Título Oficial
                      </span>
                      <span className="font-extrabold text-amber-200 text-sm block truncate">
                        {t.title}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-stone-300 leading-snug">{t.description}</p>
                  <div className="pt-1.5 border-t border-stone-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-stone-400">{t.metricLabel}:</span>
                    <span className="font-mono font-bold text-amber-400">{t.metricValue}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800 text-xs text-stone-400">
              No obtuviste mención honorífica en esta partida. Mira la <strong className="text-stone-200">Smart TV</strong> para ver el podio y la premiación completa.
            </div>
          )}

          {isHost && (
            <div className="space-y-2.5 mt-5 pt-4 border-t border-stone-800 text-left">
              <button
                onClick={() => {
                  sound.playGong();
                  onRepeatGame();
                }}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Repetir juego (Mismos jugadores)</span>
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  onNewGame();
                }}
                className="w-full p-3.5 rounded-2xl bg-stone-950 hover:bg-stone-800 border border-stone-700 text-stone-100 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4 text-amber-400" />
                <span>Nueva partida (Volver al Lobby)</span>
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  onExitGame();
                }}
                className="w-full p-3.5 rounded-2xl bg-stone-950 hover:bg-red-950/50 border border-stone-800 text-stone-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-red-400" />
                <span>Salir del juego</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ACTIVE CASE: Check current case and roles
  const currentCase = room?.casesQueue[room.currentCaseIndex];
  if (!currentCase) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center text-stone-400">
        Esperando a que la Smart TV active el siguiente caso...
      </div>
    );
  }

  const isSupremo = currentCase.supremoId === currentPlayer.id;
  const isProvocador = currentCase.provocadorId === currentPlayer.id;
  const isImplicado = currentCase.implicadosIds.includes(currentPlayer.id);
  const isRanking = currentCase.question.tipo === 'ranking';
  const implicados = room.players.filter((p) => currentCase.implicadosIds.includes(p.id));
  const supremoPlayer = room.players.find((p) => p.id === currentCase.supremoId);

  const hasCurrentPlayerVoted = isSupremo
    ? Boolean(currentCase.verdict)
    : currentCase.guesses[currentPlayer.id] !== undefined;

  // VIEW 5: RESOLUCIÓN (check before suspense so clients transition immediately on reveal)
  if (room.stage === 'resolucion') {
    const breakdown = currentCase.scoresAwarded?.[currentPlayer.id];
    const isLastCaseInQueue = room.currentCaseIndex + 1 >= room.casesQueue.length;
    const nextCaseObj = !isLastCaseInQueue ? room.casesQueue[room.currentCaseIndex + 1] : undefined;
    const isNextSupremo = Boolean(nextCaseObj && nextCaseObj.supremoId === currentPlayer.id);
    const isPodioNext =
      room.mode === 'competitivo' &&
      isLastCaseInQueue &&
      room.roundNumber >= room.totalRounds;

    const currentRevealStage: RevealStage = room.revealStage === 'marcador' ? 'marcador' : 'respuestas';
    const canShowScoreboardBtn = isHost || isSupremo;
    const canShowNextCaseBtn = isHost || isNextSupremo;

    const nextButtonLabel =
      room.mode === 'libre'
        ? isLastCaseInQueue
          ? 'Finalizar Ronda ➔'
          : 'Siguiente Caso ➔'
        : isPodioNext
        ? 'Ver Podio Final 🏆'
        : isLastCaseInQueue
        ? 'Siguiente Ronda ➔'
        : 'Siguiente Caso ➔';

    if (room.mode === 'libre') {
      const chosenPlayer = !isRanking
        ? room.players.find((p) => p.id === currentCase.verdict)
        : undefined;

      return (
        <div className="max-w-md mx-auto px-4 py-8 text-center space-y-6">
          <div className="bg-stone-900/90 border border-amber-600/50 rounded-3xl p-6 shadow-2xl space-y-4">
            <span className="text-xs uppercase font-extrabold text-amber-400 tracking-wider block">
              Veredicto del Supremo ({supremoPlayer?.name})
            </span>

            <p className="text-sm font-serif font-bold text-stone-200">
              "{currentCase.question.texto_pregunta}"
            </p>

            {!isRanking ? (
              <div className="p-4 rounded-2xl bg-stone-950 border border-amber-500/60 flex items-center justify-center gap-3">
                <span className="text-3xl">{chosenPlayer?.avatar || '⚖️'}</span>
                <span className="text-xl font-black text-amber-300">
                  {chosenPlayer?.name || String(currentCase.verdict || '')}
                </span>
              </div>
            ) : (
              <div className="space-y-1.5 text-left">
                {Array.isArray(currentCase.verdict) &&
                  currentCase.verdict.map((id, idx) => {
                    const p = room.players.find((item) => item.id === id);
                    return (
                      <div
                        key={id}
                        className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center gap-2.5 text-xs font-bold text-stone-200"
                      >
                        <span className="w-6 h-6 rounded-full bg-amber-900/60 text-amber-300 flex items-center justify-center">
                          {idx + 1}º
                        </span>
                        <span className="text-lg">{p?.avatar}</span>
                        <span>{p?.name}</span>
                      </div>
                    );
                  })}
              </div>
            )}

            <p className="text-xs text-stone-400">
              ¡Mira la <strong>Smart TV</strong> y disfruta la carrilla en la sala!
            </p>

            {canShowNextCaseBtn && (
              <div className="space-y-2 pt-1">
                {isNextSupremo && !isHost && (
                  <p className="text-[11px] font-bold text-amber-300">
                    👑 ¡Te toca ser el Supremo del siguiente caso!
                  </p>
                )}
                <button
                  onClick={() => {
                    sound.playClick();
                    onNextCase();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-sm uppercase tracking-wider shadow-lg cursor-pointer"
                >
                  <span>{nextButtonLabel}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    const roundPts = breakdown?.points ?? 0;
    const prevPts = currentPlayer.score - roundPts;

    return (
      <div className="max-w-md mx-auto px-4 py-8 text-center space-y-6">
        <div className="bg-stone-900/90 border border-stone-800 rounded-3xl p-6 shadow-2xl space-y-4">
          <div>
            <span className="text-xs uppercase font-extrabold text-amber-400 tracking-wider block mb-1">
              Tu Resultado en este Caso
            </span>
            <h3 className="text-xl font-black text-stone-100 font-serif">
              {currentPlayer.avatar} {currentPlayer.name}
            </h3>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              roundPts > 0
                ? 'bg-emerald-950/40 border-emerald-500/60'
                : roundPts < 0
                ? 'bg-red-950/40 border-red-500/60'
                : 'bg-stone-950 border-stone-800'
            }`}
          >
            <span
              className={`text-4xl font-black tabular-nums block ${
                roundPts > 0
                  ? 'text-emerald-400'
                  : roundPts < 0
                  ? 'text-red-400'
                  : 'text-stone-300'
              }`}
            >
              {roundPts > 0 ? `+${roundPts}` : roundPts} {Math.abs(roundPts) === 1 ? 'pt' : 'pts'}
            </span>
            <span className="text-xs text-stone-400 tabular-nums mt-1 block">
              Antes: {prevPts} {Math.abs(prevPts) === 1 ? 'pt' : 'pts'} • Total ahora: <strong className="text-stone-100">{currentPlayer.score} {Math.abs(currentPlayer.score) === 1 ? 'pt' : 'pts'}</strong>
            </span>
          </div>

          {breakdown?.reasons && breakdown.reasons.length > 0 && (
            <div className="text-left space-y-2 p-3.5 rounded-2xl bg-stone-950/80 border border-stone-800">
              <span className="text-[10px] uppercase font-black tracking-widest text-stone-400 block">
                ¿Por qué obtuviste este puntaje?
              </span>
              {breakdown.reasons.map((r, i) => (
                <p
                  key={i}
                  className={`text-xs leading-relaxed ${
                    r.includes('Castigo')
                      ? 'text-red-300 font-semibold'
                      : r.startsWith('+') || r.startsWith('¡Adivinaste')
                      ? 'text-emerald-200'
                      : 'text-stone-300'
                  }`}
                >
                  • {r}
                </p>
              ))}
            </div>
          )}

          <p className="text-xs text-stone-400">
            {currentRevealStage === 'respuestas'
              ? 'Mira la Smart TV para revisar las respuestas de toda la mesa.'
              : 'Mira la Smart TV para ver el marcador actualizado y los cambios de posición.'}
          </p>

          {currentRevealStage === 'respuestas' && canShowScoreboardBtn && (
            <div className="space-y-2 pt-1">
              {isSupremo && !isHost && (
                <p className="text-[11px] font-bold text-amber-300">
                  👑 Como Supremo de este caso, puedes mostrar el marcador en la TV.
                </p>
              )}
              <button
                onClick={() => {
                  sound.playClick();
                  onSetRevealStage('marcador');
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-sm uppercase tracking-wider shadow-lg cursor-pointer"
              >
                <span>Ver Marcador ➔</span>
              </button>
            </div>
          )}

          {currentRevealStage === 'marcador' && canShowNextCaseBtn && (
            <div className="space-y-2 pt-1">
              {isNextSupremo && !isHost && (
                <p className="text-[11px] font-bold text-amber-300">
                  👑 ¡Te toca ser el Supremo del siguiente caso!
                </p>
              )}
              <button
                onClick={() => {
                  sound.playClick();
                  onNextCase();
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-sm uppercase tracking-wider shadow-lg cursor-pointer"
              >
                <span>{nextButtonLabel}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // VIEW 4: SUSPENSE / WAITING AFTER *THIS* PLAYER SUBMITTED (Modo Competitivo)
  // Never lock out players who still haven't submitted their prediction!
  if (room.mode === 'competitivo' && (voteSubmitted || hasCurrentPlayerVoted)) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <div className="bg-stone-900/90 border border-stone-800 rounded-3xl p-8 shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-full bg-amber-950/80 border-2 border-amber-500/60 flex items-center justify-center mx-auto text-amber-400 shadow">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-amber-300 font-serif mb-2">
              ¡Voto Registrado en Secreto!
            </h3>
            <p className="text-sm text-stone-300">
              {verdictCountdown !== null
                ? 'El Supremo ya emitió su veredicto. Dando últimos segundos a quienes faltan por adivinar...'
                : 'Tu decisión ha sido sellada. Esperando las predicciones del resto de la mesa para revelar el fallo en la '}
              {verdictCountdown === null && <strong>Smart TV</strong>}
              {verdictCountdown === null && '.'}
            </p>
          </div>

          {verdictCountdown !== null && (
            <div className="p-4 rounded-2xl bg-red-950/70 border border-red-500/70 text-center">
              <span className="text-[11px] uppercase font-black tracking-widest text-red-300 block mb-1">
                Revelación en la Smart TV en
              </span>
              <span className="text-4xl font-black text-amber-300 tabular-nums">
                {verdictCountdown}
              </span>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 text-xs text-stone-400 italic">
            "{room.suspensePhrase || 'Analizando lealtades y sesgos en el aire...'}"
          </div>
        </div>
      </div>
    );
  }

  // MODO LIBRE: Brief instant feedback while Supremo's verdict broadcasts to Smart TV
  if (room.mode === 'libre' && voteSubmitted) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <div className="bg-stone-900/90 border border-amber-500/60 rounded-3xl p-8 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-amber-950/80 border-2 border-amber-500/70 flex items-center justify-center mx-auto mb-4 text-amber-400">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h3 className="text-2xl font-black text-amber-300 font-serif mb-2">
            ¡Veredicto Enviado!
          </h3>
          <p className="text-sm text-stone-300">
            Mostrando tu respuesta en la <strong>Smart TV</strong>...
          </p>
        </div>
      </div>
    );
  }

  // MODO LIBRE NON-SUPREMO VIEW DURING EXPOSICION (No guessing UI, live debate & defense)
  if (room.mode === 'libre' && !isSupremo) {
    return (
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        <div className="p-4 rounded-2xl border bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 border-stone-800 text-center shadow-lg">
          <span className="text-[10px] uppercase font-black tracking-widest text-orange-400 block mb-1">
            {isProvocador
              ? '🔥 ERES EL PROVOCADOR DE ESTE CASO'
              : isImplicado
              ? '⚖️ ESTÁS EN EL BANQUILLO'
              : '💬 MODO LIBRE • DEBATE EN VIVO'}
          </span>
          <p className="text-xs text-stone-300 font-medium">
            Defiende tu punto o mete carrilla en vivo mientras <strong>{supremoPlayer?.name}</strong> (Supremo) toma su decisión.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-stone-900/90 border border-amber-600/40 text-center shadow-md">
          <span className="text-[10px] uppercase font-extrabold text-stone-400 tracking-wider block mb-1">
            {isRanking ? 'Pregunta de Ranking:' : 'Pregunta de Elección:'}
          </span>
          <h3 className="text-lg font-extrabold text-stone-100 font-serif leading-snug">
            "{currentCase.question.texto_pregunta}"
          </h3>
        </div>

        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-stone-400 block text-center">
            En el banquillo ({implicados.length}):
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {implicados.map((p) => (
              <div
                key={p.id}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  p.id === currentPlayer.id
                    ? 'bg-red-950/60 border-red-500 text-red-200'
                    : 'bg-stone-950 border-stone-800 text-stone-300'
                }`}
              >
                <span className="text-lg">{p.avatar}</span>
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 text-center text-xs text-stone-400 flex items-center justify-center gap-2">
          <MessageCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>En Modo Libre no hay puntos ni apuestas secretas. ¡Todo se juega hablando!</span>
        </div>
      </div>
    );
  }

  // VIEW 7: VOTING / GUESSING INTERFACE (Exposición / Debate / Veredicto)
  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
      {!isSupremo && room.mode === 'competitivo' && verdictCountdown !== null && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-red-950 via-red-900/90 to-orange-950 border-2 border-red-500 shadow-xl shadow-red-950/60 flex items-center justify-between gap-3 animate-pulse">
          <div className="text-left">
            <span className="text-[10px] uppercase font-black tracking-widest text-amber-300 block">
              ⏰ ¡El Supremo ya emitió su veredicto!
            </span>
            <p className="text-xs text-red-100 font-bold">
              Envía tu pronóstico ahora o se contará como fallo.
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-stone-950/90 border-2 border-amber-400 flex items-center justify-center shrink-0">
            <span className="text-2xl font-black text-amber-300 tabular-nums">
              {verdictCountdown}
            </span>
          </div>
        </div>
      )}
      <div
        className={`p-4 rounded-2xl border text-center shadow-lg ${
          isSupremo
            ? 'bg-gradient-to-r from-amber-950/70 via-stone-900 to-amber-950/70 border-amber-500'
            : 'bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 border-stone-800'
        }`}
      >
        <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 block mb-1">
          {isSupremo ? '👑 ERES EL SUPREMO DE ESTE CASO' : '🔮 ERES ADIVINADOR DE LA MESA'}
        </span>
        <p className="text-xs text-stone-300 font-medium">
          {isSupremo
            ? room.mode === 'libre'
              ? 'Escucha los argumentos y elige tu veredicto. Se revelará al instante en la Smart TV.'
              : 'Emite tu veredicto secreto. Los demás intentarán descifrar tu mente.'
            : `Intenta adivinar exactamente qué decidirá el Supremo (${supremoPlayer?.name}).`}
        </p>
      </div>

      <div className="p-5 rounded-2xl bg-stone-900/90 border border-amber-600/40 text-center shadow-md">
        <span className="text-[10px] uppercase font-extrabold text-stone-400 tracking-wider block mb-1">
          {isRanking ? 'Pregunta de Ranking:' : 'Pregunta de Elección:'}
        </span>
        <h3 className="text-lg font-extrabold text-stone-100 font-serif leading-snug">
          "{currentCase.question.texto_pregunta}"
        </h3>
      </div>

      {!isRanking ? (
        <div className="space-y-3">
          <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400 block text-center">
            {isSupremo ? 'Elige a tu acusado:' : '¿A quién elegirá el Supremo?'}
          </label>

          <div className="grid grid-cols-1 gap-2.5">
            {implicados.map((p) => {
              const isSelected = selectedChoice === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setSelectedChoice(p.id);
                  }}
                  className={`p-4 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 border-2 border-amber-500 text-amber-200 shadow-lg scale-[1.01]'
                      : 'bg-stone-900/80 border-stone-800 text-stone-300 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{p.avatar}</span>
                    <span className="font-extrabold text-base text-stone-100">{p.name}</span>
                  </div>
                  {isSelected && <CheckCircle2 className="w-6 h-6 text-amber-400" />}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400 block text-center">
            {isSupremo
              ? 'Ordena de mayor a menor (1º al Último):'
              : 'Adivina el orden (mayor a menor) del Supremo:'}
          </label>
          <p className="text-[11px] text-stone-500 text-center -mt-1.5">
            Arrastra para reordenar o usa las flechas
          </p>

          <div ref={rankingListRef} className="space-y-2 relative">
            {rankingOrder.map((id, index) => {
              const p = room.players.find((item) => item.id === id);
              if (!p) return null;
              const isDragging = draggedRankId === id;
              return (
                <div
                  key={id}
                  data-rank-id={id}
                  onPointerDown={(e) => handleRankPointerDown(e, id)}
                  onPointerMove={handleRankPointerMove}
                  onPointerUp={handleRankPointerEnd}
                  onPointerCancel={handleRankPointerEnd}
                  style={
                    isDragging
                      ? { transform: `translateY(${dragOffsetY}px) scale(1.03)`, zIndex: 20 }
                      : undefined
                  }
                  className={`relative p-3.5 rounded-2xl border flex items-center justify-between touch-none select-none ${
                    isDragging
                      ? 'bg-stone-800 border-amber-400 shadow-2xl shadow-amber-950/70 cursor-grabbing ring-1 ring-amber-400/50'
                      : 'bg-stone-900/90 border-stone-800 shadow cursor-grab transition-transform duration-150 ease-out hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GripVertical
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isDragging ? 'text-amber-400' : 'text-stone-500'
                      }`}
                    />
                    <span className="w-7 h-7 shrink-0 rounded-full bg-amber-950/80 text-amber-300 font-black text-xs flex items-center justify-center border border-amber-700">
                      {index + 1}º
                    </span>
                    <span className="text-2xl shrink-0">{p.avatar}</span>
                    <span className="font-bold text-sm text-stone-200 truncate">{p.name}</span>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveRankingItem(index, 'up')}
                      className={`p-2 rounded-xl transition-all cursor-pointer ${
                        index === 0 ? 'text-stone-700 cursor-not-allowed' : 'text-stone-300 bg-stone-800 hover:bg-stone-700'
                      }`}
                      title="Mover arriba"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === rankingOrder.length - 1}
                      onClick={() => moveRankingItem(index, 'down')}
                      className={`p-2 rounded-xl transition-all cursor-pointer ${
                        index === rankingOrder.length - 1 ? 'text-stone-700 cursor-not-allowed' : 'text-stone-300 bg-stone-800 hover:bg-stone-700'
                      }`}
                      title="Mover abajo"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <button
        onClick={handleVoteSubmit}
        disabled={!isRanking && !selectedChoice}
        className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed text-white font-black text-base tracking-wider uppercase shadow-xl shadow-red-950/60 hover:brightness-110 flex items-center justify-center gap-2 cursor-pointer transition-all"
      >
        {isSupremo && room.mode === 'libre' ? <Send className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
        <span>
          {!isRanking && !selectedChoice
            ? 'Selecciona una opción para confirmar'
            : isSupremo
              ? room.mode === 'libre'
                ? 'Confirmar y Revelar Veredicto 🔥'
                : 'Confirmar Veredicto Secreto 🔒'
              : 'Enviar Predicción 🔮'}
        </span>
      </button>
    </div>
  );
};
