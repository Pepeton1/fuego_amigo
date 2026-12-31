import React, { useEffect } from 'react';
import { Flame, Play, Users, LogOut, Sparkles, MessageCircle } from 'lucide-react';
import { RoomState } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvFinRondaLibreProps {
  room: RoomState;
  onContinueNextRound: () => void;
  onNewGame: () => void;
  onExitGame: () => void;
}

export const TvFinRondaLibre: React.FC<TvFinRondaLibreProps> = ({
  room,
  onContinueNextRound,
  onNewGame,
  onExitGame,
}) => {
  useEffect(() => {
    sound.playSuccess();
  }, []);

  return (
    <div className="h-full w-full max-w-5xl mx-auto px-4 py-3 sm:py-5 flex flex-col justify-center items-center gap-3 sm:gap-5 overflow-hidden">
      {/* Header Celebration */}
      <div className="text-center space-y-1.5 shrink-0">
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-xs font-black tracking-widest uppercase">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Modo Libre • Fin de Ronda #{room.roundNumber}
        </div>
        <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 font-serif tracking-tight">
          ¡Ronda Completada!
        </h1>
        <p className="text-xs sm:text-sm text-stone-300 max-w-2xl mx-auto leading-snug">
          Todos pasaron por el banquillo y cada Supremo dictó su sentencia. Aquí no hay puntos ni ganadores: solo carrilla, confesiones y verdades al descubierto.
        </p>
      </div>

      {/* Players & Round Summary Strip */}
      <div className="w-full max-w-3xl bg-stone-900/80 border border-stone-800 rounded-3xl p-4 shadow-xl shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-800 mb-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-stone-300">
            <MessageCircle className="w-4 h-4 text-orange-400" />
            <span>Mesa Actual ({room.players.length} jugadores)</span>
          </div>
          <span className="text-xs text-amber-400 font-bold">
            {room.casesQueue.length} casos debatidos en esta ronda
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 max-h-24 overflow-y-auto">
          {room.players.map((p) => (
            <div
              key={p.id}
              className="px-3 py-1.5 rounded-2xl bg-stone-950 border border-stone-800 flex items-center gap-2 text-xs font-bold text-stone-200"
            >
              <span className="text-lg">{p.avatar}</span>
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Decision Prompt & 3 Choices */}
      <div className="w-full max-w-4xl space-y-3 shrink-0">
        <p className="text-center text-xs sm:text-sm font-black uppercase tracking-widest text-amber-400">
          ¿Qué desean hacer ahora?
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {/* Option 1 (Default): Continue next round with same players */}
          <button
            onClick={() => {
              sound.playGong();
              onContinueNextRound();
            }}
            className="md:col-span-1 p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-red-600 text-white text-left shadow-2xl shadow-red-950/60 border-2 border-amber-300/70 hover:brightness-110 transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-black/25 flex items-center justify-center">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-black/30 text-[10px] font-black uppercase tracking-wider">
                Recomendado
              </span>
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg leading-tight mb-1">
                Continuar nueva ronda
              </h3>
              <p className="text-xs text-amber-100/90 leading-snug">
                Mismos jugadores • Inicia la Ronda #{room.roundNumber + 1} con nuevos casos y roles cruzados.
              </p>
            </div>
          </button>

          {/* Option 2: New game with new players */}
          <button
            onClick={() => {
              sound.playClick();
              onNewGame();
            }}
            className="p-4 sm:p-5 rounded-3xl bg-stone-900/90 hover:bg-stone-800 text-stone-100 text-left border border-stone-700 hover:border-amber-500/60 transition-all cursor-pointer flex flex-col justify-between gap-3 shadow-xl"
          >
            <div className="w-10 h-10 rounded-2xl bg-stone-950 border border-stone-800 flex items-center justify-center text-amber-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg leading-tight mb-1">
                Nueva partida
              </h3>
              <p className="text-xs text-stone-400 leading-snug">
                Vuelve al Lobby con QR y configuración. Cada jugador elige si continúa o sale.
              </p>
            </div>
          </button>

          {/* Option 3: Exit game */}
          <button
            onClick={() => {
              sound.playClick();
              onExitGame();
            }}
            className="p-4 sm:p-5 rounded-3xl bg-stone-950/90 hover:bg-red-950/50 text-stone-200 text-left border border-stone-800 hover:border-red-600/60 transition-all cursor-pointer flex flex-col justify-between gap-3 shadow-xl"
          >
            <div className="w-10 h-10 rounded-2xl bg-stone-900 border border-stone-800 flex items-center justify-center text-red-400">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg leading-tight mb-1">
                Salir del juego
              </h3>
              <p className="text-xs text-stone-400 leading-snug">
                Cierra esta sala y regresa a la pantalla inicial de Fuego Amigo.
              </p>
            </div>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-stone-500 shrink-0">
        <Flame className="w-3.5 h-3.5 text-orange-500" />
        <span>También el Anfitrión puede elegir la opción desde su celular.</span>
      </div>
    </div>
  );
};
