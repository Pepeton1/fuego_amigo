import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Timer } from 'lucide-react';
import { RoomState } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvPropuestaCruzadaProps {
  room: RoomState;
}

export const TvPropuestaCruzada: React.FC<TvPropuestaCruzadaProps> = ({ room }) => {
  const totalPlayers = room.players.length;
  const readyCount = room.casesQueue.length;
  const isAllReady = totalPlayers > 0 && readyCount >= totalPlayers;
  const [countdown, setCountdown] = useState<number>(5);

  useEffect(() => {
    sound.playTension();
  }, [room.roundNumber]);

  useEffect(() => {
    if (!isAllReady) {
      setCountdown(5);
      return;
    }

    setCountdown(5);
    sound.playClick();

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        sound.playClick();
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isAllReady]);

  return (
    <div className="h-full w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col justify-center items-center text-center overflow-hidden gap-5 sm:gap-6">
      {/* Header Title & Clear Instructions */}
      <div className="shrink-0 space-y-2.5 max-w-3xl">
        <span className="inline-block text-[11px] uppercase font-extrabold tracking-widest text-amber-400/90">
          {room.mode === 'competitivo'
            ? `Ronda ${room.roundNumber} de ${room.totalRounds}`
            : `Ronda #${room.roundNumber}`}
        </span>

        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 font-serif tracking-tight leading-tight">
          Prepara tu dilema y desata el caos
        </h2>

        <p className="text-stone-100 text-xs sm:text-base max-w-2xl mx-auto leading-relaxed font-medium">
          Revisa tu celular, descubre qué jugador será el Supremo que juzgará tu dilema o responderá tu pregunta sobre los miembros del grupo y asigna los jugadores sobre los que deberá tomar la decisión.
        </p>
      </div>

      {/* Centered Player Status Cards */}
      <div className="w-full max-w-4xl min-h-0 overflow-y-auto py-1">
        <div className="flex flex-wrap justify-center items-center gap-3 sm:gap-4">
          {room.players.map((p) => {
            const hasSubmitted = room.casesQueue.some((c) => c.provocadorId === p.id);
            return (
              <div
                key={p.id}
                className={`w-36 sm:w-44 p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1.5 ${
                  hasSubmitted
                    ? 'bg-emerald-950/50 border-emerald-500/80 shadow-lg shadow-emerald-950/40'
                    : 'bg-stone-900/85 border-stone-800'
                }`}
              >
                <span className="text-3xl">{p.avatar}</span>
                <span className="font-bold text-stone-100 text-xs sm:text-sm truncate max-w-full">
                  {p.name}
                </span>
                {hasSubmitted ? (
                  <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Caso enviado</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[11px] text-amber-400/85 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>Preparando...</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Countdown Banner when all cases are submitted */}
      {isAllReady && (
        <div className="px-6 py-4 rounded-3xl bg-gradient-to-r from-orange-950/90 via-red-950/90 to-stone-950 border-2 border-amber-500/70 max-w-xl mx-auto shadow-2xl shadow-red-950/60 shrink-0 flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm sm:text-base uppercase tracking-wider">
            <Timer className="w-4 h-4 text-amber-400 animate-pulse" />
            <span>Casos cerrados, comenzará la ronda en</span>
          </div>
          <span className="font-mono text-4xl sm:text-5xl font-black text-white drop-shadow-[0_0_16px_rgba(251,191,36,0.6)]">
            {countdown}
          </span>
        </div>
      )}
    </div>
  );
};
