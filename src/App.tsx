import React, { useState, useEffect } from 'react';
import { useGameSocket } from './hooks/useGameSocket';
import { Header } from './components/common/Header';
import { TvCreateRoom } from './components/tv/TvCreateRoom';
import { TvLobby } from './components/tv/TvLobby';
import { TvPropuestaCruzada } from './components/tv/TvPropuestaCruzada';
import { TvExposicion } from './components/tv/TvExposicion';
import { TvSuspenso } from './components/tv/TvSuspenso';
import { TvResolucion } from './components/tv/TvResolucion';
import { TvFinRondaLibre } from './components/tv/TvFinRondaLibre';
import { TvPodio } from './components/tv/TvPodio';
import { MobileController } from './components/controller/MobileController';
import { WifiOff } from 'lucide-react';

type ScreenRole = 'home' | 'tv' | 'mobile';

export default function App() {
  const [role, setRole] = useState<ScreenRole>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'mobile' || params.has('join')) {
        return 'mobile';
      }
    }
    return 'home';
  });

  const {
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
    restartGame,
    removePlayer,
  } = useGameSocket();

  // Keep TV observer subscribed if room exists and user is in TV role
  useEffect(() => {
    if (role === 'tv' && isConnected && room?.code) {
      joinRoom(room.code, undefined, true);
    }
  }, [role, isConnected, room?.code, joinRoom]);

  const handleCreateGame = () => {
    clearError();
    setRole('tv');
    createRoom({ mode: 'libre', activeLevels: ['verde', 'amarillo', 'naranja', 'rojo'], totalRounds: 5 });
  };

  const handleJoinGame = () => {
    clearError();
    setRole('mobile');
  };

  const handleBackToHome = () => {
    clearError();
    localStorage.removeItem('fuego_room_code');
    setRole('home');
  };

  const handleExitGame = () => {
    exitGame();
    localStorage.removeItem('fuego_room_code');
    setRole('home');
  };

  const handleConfirmStay = (stay: boolean) => {
    confirmStay(stay);
    if (!stay) {
      localStorage.removeItem('fuego_room_code');
      setRole('home');
    }
  };

  // Initial Landing Screen (clean: Home button top-left, logo, slogan, 2 buttons)
  if (role === 'home' && !room) {
    return (
      <div className="h-dvh overflow-hidden bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-600 selection:text-white relative">
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
          <div className="absolute -top-40 -left-40 w-96 h-96 bg-orange-700/10 rounded-full blur-3xl"></div>
          <div className="absolute top-1/3 -right-40 w-96 h-96 bg-red-700/10 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-amber-600/10 rounded-full blur-3xl"></div>
        </div>

        {!isConnected && (
          <div className="bg-red-950/90 border-b border-red-800 px-4 py-1.5 text-center text-xs font-bold text-red-300 flex items-center justify-center gap-2 z-50 shrink-0">
            <WifiOff className="w-4 h-4" />
            <span>Conectando con el servidor en tiempo real...</span>
          </div>
        )}

        <main className="flex-1 min-h-0 relative z-10">
          <TvCreateRoom
            onCreateGame={handleCreateGame}
            onJoinGame={handleJoinGame}
            error={error}
            clearError={clearError}
          />
        </main>
      </div>
    );
  }

  const isTv = role === 'tv';
  const storedPlayerId =
    typeof window !== 'undefined' ? localStorage.getItem('fuego_player_id') : null;
  const canRestart = Boolean(room) && (isTv || (storedPlayerId !== null && room?.hostPlayerId === storedPlayerId));

  return (
    <div
      className={`${
        isTv ? 'h-dvh overflow-hidden' : 'min-h-dvh overflow-x-hidden'
      } bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-600 selection:text-white relative`}
    >
      {/* Fiery ambient lighting background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-orange-700/10 rounded-full blur-3xl"></div>
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-red-700/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-amber-600/10 rounded-full blur-3xl"></div>
      </div>

      {/* Top Header (no Smart TV / Smartphone toggles) */}
      <Header
        roomCode={room?.code}
        onRestart={canRestart ? restartGame : undefined}
        showHome={!room}
      />

      {/* Disconnection Banner if offline */}
      {!isConnected && (
        <div className="bg-red-950/90 border-b border-red-800 px-4 py-1.5 text-center text-xs font-bold text-red-300 flex items-center justify-center gap-2 z-50 shrink-0">
          <WifiOff className="w-4 h-4" />
          <span>Conectando con el servidor en tiempo real...</span>
        </div>
      )}

      {/* Main Content Area */}
      <main className={`flex-1 relative z-10 ${isTv ? 'min-h-0 overflow-hidden' : ''}`}>
        {isTv ? (
          !room ? (
            <TvCreateRoom
              onCreateGame={handleCreateGame}
              onJoinGame={handleJoinGame}
              error={error}
              clearError={clearError}
            />
          ) : room.stage === 'lobby' ? (
            <TvLobby
              room={room}
              onStartGame={startGame}
              onSetConfig={setConfig}
              onRemovePlayer={removePlayer}
            />
          ) : room.stage === 'propuesta_cruzada' ? (
            <TvPropuestaCruzada room={room} />
          ) : room.stage === 'exposicion' ? (
            <TvExposicion room={room} />
          ) : room.stage === 'suspenso' ? (
            <TvSuspenso room={room} />
          ) : room.stage === 'resolucion' ? (
            <TvResolucion
              room={room}
              onSetRevealStage={setRevealStage}
              onNextCase={nextCase}
              onSaveCaseToCsv={saveCaseToCsv}
            />
          ) : room.stage === 'fin_ronda_libre' ? (
            <TvFinRondaLibre
              room={room}
              onContinueNextRound={continueNextRound}
              onNewGame={newGame}
              onExitGame={handleExitGame}
            />
          ) : room.stage === 'podio' ? (
            <TvPodio
              room={room}
              onRepeatGame={repeatGame}
              onNewGame={newGame}
              onExitGame={handleExitGame}
            />
          ) : null
        ) : (
          <MobileController
            room={room}
            error={error}
            roomAvatarsInfo={roomAvatarsInfo}
            clearError={clearError}
            onWatchRoomAvatars={watchRoomAvatars}
            onJoinRoom={joinRoom}
            onSetConfig={setConfig}
            onSubmitProposal={submitProposal}
            onSubmitVerdict={submitVerdict}
            onSubmitGuess={submitGuess}
            onSetRevealStage={setRevealStage}
            onStartGame={startGame}
            onNextCase={nextCase}
            onContinueNextRound={continueNextRound}
            onRepeatGame={repeatGame}
            onNewGame={newGame}
            onConfirmStay={handleConfirmStay}
            onExitGame={handleExitGame}
            onBackToHome={handleBackToHome}
          />
        )}
      </main>
    </div>
  );
}
