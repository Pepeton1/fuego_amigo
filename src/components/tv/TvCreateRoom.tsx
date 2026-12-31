import React from 'react';
import { Home, Tv, Smartphone, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { sound } from '../../utils/sound';

interface TvCreateRoomProps {
  onCreateGame: () => void;
  onJoinGame: () => void;
  error: string | null;
  clearError: () => void;
}

export const TvCreateRoom: React.FC<TvCreateRoomProps> = ({
  onCreateGame,
  onJoinGame,
  error,
  clearError,
}) => {
  return (
    <div className="h-dvh w-full relative flex flex-col items-center justify-center px-4 sm:px-6 overflow-hidden">
      {/* Top-left Home button */}
      <a
        href="https://pepeton1.github.io/ficha_tablero/"
        className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-stone-900/90 hover:bg-stone-800 text-amber-300 border border-stone-800 hover:border-amber-500/60 font-bold text-xs sm:text-sm shadow-lg transition-all"
        title="Volver al tablero principal"
      >
        <Home className="w-4 h-4 sm:w-5 sm:h-5" />
        <span>Inicio</span>
      </a>

      {/* Centered Hero */}
      <div className="max-w-3xl w-full text-center flex flex-col items-center gap-5 sm:gap-7 z-10">
        <BrandLogo size="tv-hero" />

        <p className="text-stone-200 text-sm sm:text-lg md:text-xl max-w-2xl font-medium leading-relaxed px-2">
          Descubrir quién es quién en tu grupo puede ser incómodamente divertido, ¿estás listo para ver y mostrar tus opiniones y lealtades y recibir los ataques de donde menos esperas?
        </p>

        {error && (
          <div className="w-full max-w-md px-4 py-2.5 rounded-2xl bg-red-950/90 border border-red-600/70 text-red-200 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Only 2 buttons: Crear partida (Smart TV) & Unirse a partida (Smartphone/Player) */}
        <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-2">
          <button
            type="button"
            onClick={() => {
              clearError();
              sound.playGong();
              onCreateGame();
            }}
            className="w-full py-4 sm:py-5 px-6 rounded-3xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-base sm:text-lg tracking-wider uppercase flex flex-col items-center justify-center gap-1.5 shadow-2xl shadow-red-950/70 hover:brightness-110 transition-all cursor-pointer border border-amber-300/30"
          >
            <Tv className="w-7 h-7" />
            <span>Crear partida</span>
            <span className="text-[11px] font-semibold normal-case tracking-normal text-amber-100/90">
              Para la Smart TV
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearError();
              sound.playClick();
              onJoinGame();
            }}
            className="w-full py-4 sm:py-5 px-6 rounded-3xl bg-stone-900/95 hover:bg-stone-800 text-stone-100 font-black text-base sm:text-lg tracking-wider uppercase flex flex-col items-center justify-center gap-1.5 shadow-2xl border border-stone-700 hover:border-amber-500/60 transition-all cursor-pointer"
          >
            <Smartphone className="w-7 h-7 text-amber-400" />
            <span>Unirse a partida</span>
            <span className="text-[11px] font-semibold normal-case tracking-normal text-stone-400">
              Para tu celular o dispositivo
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
