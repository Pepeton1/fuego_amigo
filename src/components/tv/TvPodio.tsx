import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Crown,
  Award,
  RefreshCw,
  Users,
  LogOut,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { RoomState, Player } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvPodioProps {
  room: RoomState;
  onRepeatGame: () => void;
  onNewGame: () => void;
  onExitGame: () => void;
}

type PodioStep = 'podio' | 'titulos';

export const TvPodio: React.FC<TvPodioProps> = ({
  room,
  onRepeatGame,
  onNewGame,
  onExitGame,
}) => {
  const [step, setStep] = useState<PodioStep>('podio');
  const titlesCelebratedRef = useRef(false);

  useEffect(() => {
    sound.playFanfare();

    confetti({
      particleCount: 140,
      spread: 90,
      origin: { y: 0.45 },
      colors: ['#f59e0b', '#ea580c', '#dc2626', '#fbbf24', '#ffffff'],
    });

    const timeout = setTimeout(() => {
      confetti({
        particleCount: 90,
        spread: 115,
        origin: { y: 0.65 },
        colors: ['#f59e0b', '#ea580c', '#fbbf24', '#ffffff'],
      });
    }, 1000);

    return () => clearTimeout(timeout);
  }, []);

  const goToStep = (next: PodioStep) => {
    sound.playClick();
    setStep(next);
    if (next === 'titulos' && !titlesCelebratedRef.current) {
      titlesCelebratedRef.current = true;
      confetti({
        particleCount: 90,
        spread: 100,
        origin: { y: 0.35 },
        colors: ['#f59e0b', '#fbbf24', '#ea580c', '#ffffff'],
      });
    }
  };

  // Sort players by score descending, then correctGuesses, then name
  const sortedPlayers = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.stats.correctGuesses !== a.stats.correctGuesses) {
      return b.stats.correctGuesses - a.stats.correctGuesses;
    }
    return a.name.localeCompare(b.name);
  });

  const first = sortedPlayers[0];
  const second = sortedPlayers[1];
  const third = sortedPlayers[2];
  const restPlayers = sortedPlayers.slice(3);
  const titles = room.honorTitles || [];

  const roundsLabel =
    room.totalRounds === 1 ? '1 ronda disputada' : `${room.totalRounds} rondas disputadas`;

  const ptLabel = (score: number) => (Math.abs(score) === 1 ? 'pt' : 'pts');

  const renderPodiumSlot = (player: Player | undefined, rank: 1 | 2 | 3) => {
    if (!player) return <div className="flex-1" />;

    const isFirst = rank === 1;
    const isSecond = rank === 2;

    const cardStyle = isFirst
      ? 'bg-gradient-to-b from-amber-900 via-stone-900 to-stone-950 border-2 border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.3)]'
      : isSecond
      ? 'bg-gradient-to-b from-slate-800 via-stone-900 to-stone-950 border border-slate-400/80 shadow-xl'
      : 'bg-gradient-to-b from-amber-950 via-stone-900 to-stone-950 border border-amber-700/80 shadow-xl';

    const pedestalStyle = isFirst
      ? 'h-24 sm:h-28 bg-gradient-to-b from-amber-700 to-amber-950 border-t-2 border-amber-400'
      : isSecond
      ? 'h-16 sm:h-20 bg-gradient-to-b from-slate-600 to-slate-900 border-t-2 border-slate-300'
      : 'h-12 sm:h-16 bg-gradient-to-b from-amber-800 to-stone-950 border-t-2 border-amber-600';

    const medalEmoji = isFirst ? '🥇' : isSecond ? '🥈' : '🥉';
    const scoreColor =
      player.score < 0
        ? 'text-red-400'
        : isFirst
        ? 'text-amber-300'
        : isSecond
        ? 'text-slate-100'
        : 'text-amber-400';

    return (
      <div
        className={`flex flex-col justify-end flex-1 min-w-0 ${
          isFirst ? 'max-w-[320px]' : 'max-w-[260px]'
        }`}
      >
        <div
          className={`rounded-t-3xl px-4 flex flex-col items-center text-center relative ${
            isFirst ? 'pt-7 pb-4' : 'pt-5 pb-3.5'
          } ${cardStyle}`}
        >
          {isFirst && (
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-lg shadow-amber-950/60 border-2 border-amber-200">
              <Crown className="w-5 h-5" />
            </div>
          )}

          <span className={`${isFirst ? 'text-5xl sm:text-6xl' : 'text-4xl sm:text-5xl'} mb-2 leading-none`}>
            {player.avatar}
          </span>

          <h3
            className={`font-black text-stone-100 truncate w-full ${
              isFirst ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
            }`}
          >
            {player.name}
          </h3>

          <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
            <span className={`font-mono font-black ${isFirst ? 'text-4xl' : 'text-3xl'} leading-none ${scoreColor}`}>
              {player.score}
            </span>
            <span className="text-[11px] font-bold uppercase text-stone-400">
              {ptLabel(player.score)}
            </span>
          </div>

          <p className="mt-2 text-[11px] text-stone-400 font-medium truncate w-full">
            Aciertos {player.stats.correctGuesses}/{player.stats.totalGuesses || 0} • Confundidos {player.stats.fooledGuesses}
          </p>
        </div>

        {/* Pedestal step */}
        <div className={`rounded-b-2xl flex flex-col items-center justify-center border-x border-b border-stone-800/80 ${pedestalStyle}`}>
          <span className="text-2xl leading-none">{medalEmoji}</span>
          <span className="text-[10px] font-black uppercase tracking-widest text-stone-300 mt-1">
            {rank}º lugar
          </span>
        </div>
      </div>
    );
  };

  // Adaptive grid columns so 4th..12th never overflow or need a scrollbar
  const restGridCols =
    restPlayers.length === 1
      ? 'grid-cols-1 max-w-sm'
      : restPlayers.length === 2
      ? 'grid-cols-2 max-w-2xl'
      : restPlayers.length <= 4
      ? 'grid-cols-2 lg:grid-cols-4 max-w-5xl'
      : restPlayers.length <= 6
      ? 'grid-cols-3 max-w-5xl'
      : 'grid-cols-3 lg:grid-cols-4 max-w-6xl';

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-4 py-3 flex flex-col justify-between gap-3 overflow-hidden">
      {/* Top Bar: Stepper + Action */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/80 border border-orange-500/60 text-amber-300 text-[11px] font-black tracking-wider uppercase whitespace-nowrap">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            Final de Partida
          </span>
          <span className="hidden sm:inline text-xs text-stone-400 font-medium whitespace-nowrap">
            {roundsLabel}
          </span>
        </div>

        {/* 2-Stage Stepper */}
        <div className="flex items-center bg-stone-950/90 border border-stone-800 rounded-full p-1 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => goToStep('podio')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
              step === 'podio'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-stone-950 shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>1. Podio Final</span>
          </button>
          <button
            type="button"
            onClick={() => goToStep('titulos')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
              step === 'titulos'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-stone-950 shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>2. Premios de Honor</span>
          </button>
        </div>

        {/* Right Header CTA */}
        <div className="shrink-0">
          {step === 'podio' ? (
            <button
              type="button"
              onClick={() => goToStep('titulos')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-xs sm:text-sm tracking-wide uppercase shadow-lg shadow-red-950/50 hover:brightness-110 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              <span>Ver Premios</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToStep('podio')}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 font-bold text-xs tracking-wide uppercase flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ver Podio</span>
            </button>
          )}
        </div>
      </div>

      {/* SCREEN 1: PODIO FINAL + RESTO DE LA TABLA (NO SCROLLBAR) */}
      {step === 'podio' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 py-1 overflow-hidden">
          <div className="text-center shrink-0">
            <h1 className="text-3xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 font-serif tracking-tight drop-shadow-md leading-tight">
              PODIO FINAL
            </h1>
            <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
              Clasificación definitiva después de {roundsLabel}
            </p>
          </div>

          {/* Top 3 Visual Podium Stage */}
          <div className="flex-1 min-h-0 flex items-end justify-center gap-3 sm:gap-5 px-2 pt-4">
            {renderPodiumSlot(second, 2)}
            {renderPodiumSlot(first, 1)}
            {renderPodiumSlot(third, 3)}
          </div>

          {/* Rest of Players (4th onward) in compact no-scroll grid */}
          {restPlayers.length > 0 && (
            <div className="shrink-0 w-full mx-auto">
              <div className={`grid ${restGridCols} gap-2.5 mx-auto`}>
                {restPlayers.map((p, i) => {
                  const rank = i + 4;
                  const scoreColor = p.score < 0 ? 'text-red-400' : 'text-amber-300';
                  return (
                    <div
                      key={p.id}
                      className="px-3.5 py-2.5 rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-stone-800 text-stone-300 font-black text-[11px] flex items-center justify-center shrink-0">
                          {rank}º
                        </span>
                        <span className="text-xl shrink-0">{p.avatar}</span>
                        <div className="min-w-0">
                          <span className="font-extrabold text-sm text-stone-100 truncate block leading-tight">
                            {p.name}
                          </span>
                          <span className="text-[10px] text-stone-400 block truncate">
                            {p.stats.correctGuesses}/{p.stats.totalGuesses || 0} aciertos • {p.stats.fooledGuesses} conf.
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className={`font-mono text-lg font-black leading-none block ${scoreColor}`}>
                          {p.score}
                        </span>
                        <span className="text-[9px] text-stone-500 uppercase font-bold">
                          {ptLabel(p.score)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCREEN 2: PREMIACIÓN DE HONOR (2x2 SPACIOUS GRID) + ACCIONES FINALES */}
      {step === 'titulos' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 py-1 overflow-hidden">
          <div className="text-center shrink-0">
            <h1 className="text-3xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-400 to-red-500 font-serif tracking-tight drop-shadow-md leading-tight">
              PREMIACIÓN DE HONOR
            </h1>
            <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
              Los 4 reconocimientos especiales de la mesa
            </p>
          </div>

          {/* Spacious 2x2 Grid — full descriptions visible from the couch */}
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3.5 max-w-5xl w-full mx-auto items-stretch">
            {titles.map((title, idx) => (
              <div
                key={idx}
                className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-stone-900 via-stone-950 to-black border border-amber-500/45 shadow-xl flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-12 h-12 rounded-2xl bg-amber-950/60 border border-amber-600/40 flex items-center justify-center text-3xl shrink-0">
                      {title.icon}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-black tracking-widest text-amber-400/90 block">
                        Título Oficial
                      </span>
                      <h3 className="font-black text-lg sm:text-xl text-amber-200 font-serif leading-tight truncate">
                        {title.title}
                      </h3>
                    </div>
                  </div>

                  {/* Winner Pill */}
                  <div className="px-3 py-1.5 rounded-2xl bg-stone-900 border border-amber-500/40 flex items-center gap-2 shrink-0">
                    <span className="text-2xl leading-none">{title.winnerAvatar}</span>
                    <span className="font-black text-stone-100 text-sm sm:text-base whitespace-nowrap">
                      {title.winnerPlayerName}
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {title.description}
                </p>

                <div className="pt-2.5 border-t border-stone-800/80 flex items-center justify-between text-xs">
                  <span className="text-stone-400 font-medium">{title.metricLabel}:</span>
                  <span className="font-mono font-bold text-amber-400">{title.metricValue}</span>
                </div>
              </div>
            ))}
          </div>

          {/* End-of-Game Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-4xl mx-auto w-full shrink-0 pt-1">
            <button
              onClick={() => {
                sound.playGong();
                onRepeatGame();
              }}
              className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white font-black text-xs sm:text-sm tracking-wide uppercase shadow-xl shadow-red-950/50 hover:brightness-110 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Repetir juego</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onNewGame();
              }}
              className="px-4 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 border border-stone-700 hover:border-amber-500/60 text-stone-100 font-black text-xs sm:text-sm tracking-wide uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Users className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Nueva partida</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onExitGame();
              }}
              className="px-4 py-3 rounded-2xl bg-stone-950 hover:bg-red-950/50 border border-stone-800 hover:border-red-600/60 text-stone-300 font-black text-xs sm:text-sm tracking-wide uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-400 shrink-0" />
              <span>Salir del juego</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
