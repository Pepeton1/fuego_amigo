import { useState, useEffect, useRef, useCallback } from 'react';
import { RoomState, WsMessage, GameMode, IntensityLevel, Question, RevealStage } from '../types/game';

export interface CreateRoomPayload {
  roomCode?: string;
  pin?: string;
  mode?: GameMode;
  activeLevels?: IntensityLevel[];
  totalRounds?: number;
}

export interface RoomAvatarsInfo {
  roomCode: string;
  exists: boolean;
  takenAvatars: string[];
}

export interface UseGameSocketReturn {
  room: RoomState | null;
  isConnected: boolean;
  error: string | null;
  roomAvatarsInfo: RoomAvatarsInfo | null;
  clearError: () => void;
  createRoom: (config?: CreateRoomPayload) => void;
  joinRoom: (code: string, player?: { name: string; avatar: string }, isTv?: boolean, playerId?: string, pin?: string) => void;
  watchRoomAvatars: (code: string) => void;
  setConfig: (config: { mode?: GameMode; activeLevels?: IntensityLevel[]; totalRounds?: number }) => void;
  startGame: () => void;
  submitProposal: (question: Question, implicadosIds: string[]) => void;
  submitVerdict: (verdict: string | string[]) => void;
  submitGuess: (guess: string | string[]) => void;
  setRevealStage: (revealStage: RevealStage) => void;
  nextCase: () => void;
  continueNextRound: () => void;
  repeatGame: () => void;
  newGame: () => void;
  confirmStay: (stay: boolean) => void;
  exitGame: () => void;
  saveCaseToCsv: (caseId: string, nivel?: IntensityLevel) => void;
  endGame: () => void;
  restartGame: () => void;
  removePlayer: (playerId: string) => void;
}

export function useGameSocket(): UseGameSocketReturn {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomAvatarsInfo, setRoomAvatarsInfo] = useState<RoomAvatarsInfo | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const watchedRoomRef = useRef<string>('');

  const pendingJoinRef = useRef<{
    code: string;
    pin?: string;
    player?: { name: string; avatar: string };
    isTv?: boolean;
    playerId?: string;
  } | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      if (watchedRoomRef.current) {
        ws.send(JSON.stringify({
          type: 'watch_room_avatars',
          payload: { roomCode: watchedRoomRef.current },
        }));
      }
      if (pendingJoinRef.current) {
        const { code, pin, player, isTv, playerId } = pendingJoinRef.current;
        ws.send(JSON.stringify({
          type: 'join',
          payload: { roomCode: code, pin, player, isTv, playerId },
        }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data);
        if (msg.type === 'room_state') {
          setError(null);
          setRoom(msg.payload);
          pendingJoinRef.current = {
            ...pendingJoinRef.current,
            code: msg.payload.code,
          };
        } else if (msg.type === 'room_avatars') {
          setRoomAvatarsInfo(msg.payload);
        } else if (msg.type === 'room_closed') {
          setError(null);
          setRoom(null);
          pendingJoinRef.current = null;
        } else if (msg.type === 'error') {
          setError(msg.payload.message);
        }
      } catch (e) {
        console.error('Error parsing WS message:', e);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 2000);
    };

    ws.onerror = (err) => {
      console.warn('WS error:', err);
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [connect]);

  const sendMessage = useCallback((msg: WsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const createRoom = useCallback((config?: CreateRoomPayload) => {
    setError(null);
    sendMessage({
      type: 'create_room',
      payload: config || {},
    });
  }, [sendMessage]);

  const joinRoom = useCallback(
    (code: string, player?: { name: string; avatar: string }, isTv: boolean = false, playerId?: string, pin?: string) => {
      setError(null);
      pendingJoinRef.current = { code, pin, player, isTv, playerId };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: 'join',
          payload: { roomCode: code, pin, player, isTv, playerId },
        }));
      }
    },
    []
  );

  const watchRoomAvatars = useCallback((code: string) => {
    const clean = (code || '').toUpperCase().trim();
    watchedRoomRef.current = clean;
    if (!clean) {
      setRoomAvatarsInfo(null);
      return;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'watch_room_avatars',
        payload: { roomCode: clean },
      }));
    }
  }, []);

  const setConfig = useCallback((config: { mode?: GameMode; activeLevels?: IntensityLevel[]; totalRounds?: number }) => {
    sendMessage({ type: 'set_config', payload: config });
  }, [sendMessage]);

  const startGame = useCallback(() => {
    sendMessage({ type: 'start_game' });
  }, [sendMessage]);

  const submitProposal = useCallback((question: Question, implicadosIds: string[]) => {
    sendMessage({ type: 'submit_proposal', payload: { question, implicadosIds } });
  }, [sendMessage]);

  const submitVerdict = useCallback((verdict: string | string[]) => {
    sendMessage({ type: 'submit_verdict', payload: { verdict } });
  }, [sendMessage]);

  const submitGuess = useCallback((guess: string | string[]) => {
    sendMessage({ type: 'submit_guess', payload: { guess } });
  }, [sendMessage]);

  const setRevealStage = useCallback((revealStage: RevealStage) => {
    sendMessage({ type: 'set_reveal_stage', payload: { revealStage } });
  }, [sendMessage]);

  const nextCase = useCallback(() => {
    sendMessage({ type: 'next_case' });
  }, [sendMessage]);

  const continueNextRound = useCallback(() => {
    sendMessage({ type: 'continue_next_round' });
  }, [sendMessage]);

  const repeatGame = useCallback(() => {
    sendMessage({ type: 'repeat_game' });
  }, [sendMessage]);

  const newGame = useCallback(() => {
    sendMessage({ type: 'new_game' });
  }, [sendMessage]);

  const confirmStay = useCallback((stay: boolean) => {
    if (!stay) {
      pendingJoinRef.current = null;
    }
    sendMessage({ type: 'confirm_stay', payload: { stay } });
  }, [sendMessage]);

  const exitGame = useCallback(() => {
    pendingJoinRef.current = null;
    sendMessage({ type: 'exit_game' });
  }, [sendMessage]);

  const saveCaseToCsv = useCallback((caseId: string, nivel?: IntensityLevel) => {
    sendMessage({ type: 'save_case_to_csv', payload: { caseId, nivel } });
  }, [sendMessage]);

  const endGame = useCallback(() => {
    sendMessage({ type: 'end_game' });
  }, [sendMessage]);

  const restartGame = useCallback(() => {
    sendMessage({ type: 'restart_game' });
  }, [sendMessage]);

  const removePlayer = useCallback((playerId: string) => {
    sendMessage({ type: 'remove_player', payload: { playerId } });
  }, [sendMessage]);

  return {
    room,
    isConnected,
    error,
    roomAvatarsInfo,
    clearError,
    createRoom,
    joinRoom,
    watchRoomAvatars,
    setConfig,
    startGame,
    submitProposal,
    submitVerdict,
    submitGuess,
    setRevealStage,
    nextCase,
    continueNextRound,
    repeatGame,
    newGame,
    confirmStay,
    exitGame,
    saveCaseToCsv,
    endGame,
    restartGame,
    removePlayer,
  };
}
