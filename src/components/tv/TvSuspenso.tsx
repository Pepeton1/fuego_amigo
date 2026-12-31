import React, { useEffect, useState } from 'react';
import { Flame, Clock, Lock, CheckCircle2, Loader2 } from 'lucide-react';
import { RoomState } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvSuspensoProps {
  room: RoomState;
}

export const TvSuspenso: React.FC<TvSuspensoProps> = ({ room }) => {
  const currentCase = room.casesQueue[room.currentCaseIndex];
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);

  useEffect(() => {
    sound.playTension();
  }, []);

  useEffect(() => {
    const deadline = room.verdictDeadline;
    if (!deadline || room.mode !== 'competitivo') {
      setCountdownSeconds(null);
      return;
    }

    const updateRemaining = () => {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        setCountdownSeconds(0);
      } else {
        setCountdownSeconds(Math.min(3, Math.ceil(remainingMs / 1000)));
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 100);
    return () => clearInterval(interval);
  }, [room.verdictDeadline, room.mode]);

  if (!currentCase) return null;

  const supremo = room.players.find((p) => p.id === currentCase.supremoId);
  const adivinadorIds = room.players.map((p) => p.id).filter((id) => id !== currentCase.supremoId);
  const totalAdivinadores = adivinadorIds.length;

  const hasSupremoVoted = !!currentCase.verdict;
  const submittedAdivinadoresCount = adivinadorIds.filter((id) => currentCase.guesses[id] !== undefined).length;
  const pendingGuessers = totalAdivinadores - submittedAdivinadoresCount;
  const isCountingDown = hasSupremoVoted && room.mode === 'competitivo' && countdownSeconds !== null && pendingGuessers > 0;

  return (
    <div className="h-full w-full max-w-4xl mx-auto px-4 py-4 flex flex-col justify-center items-center text-center overflow-hidden gap-5">
      {/* Ticking radar icon */}
      <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
        <div className="absolute inset-0 rounded-full border-2 border-orange-500/40 animate-ping"></div>
        <div className="absolute inset-2 rounded-full border border-red-600/50 animate-pulse"></div>
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-600 to-red-700 flex items-center justify-center shadow-2xl shadow-red-950">
          {isCountingDown ? (
            <span className="text-3xl font-black text-white tabular-nums">{countdownSeconds}</span>
          ) : (
            <Clock className="w-7 h-7 text-white animate-spin" />
          )}
        </div>
      </div>

      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-950/80 border border-red-700/60 text-amber-400 text-xs font-black tracking-widest uppercase shrink-0">
        <Flame className="w-4 h-4 text-orange-500" />
        {isCountingDown ? '¡Últimos segundos para adivinar!' : 'Fase de Suspenso Dinámico'}
      </div>

      {/* Atmospheric Suspense Phrase */}
      <h2 className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-300 to-red-400 font-serif leading-snug max-w-3xl mx-auto shrink-0">
        {isCountingDown
          ? `¡El Supremo ya selló su veredicto! Revelando en ${countdownSeconds}...`
          : `"${room.suspensePhrase || 'El Supremo está sopesando las consecuencias de su inminente veredicto...'}"`}
      </h2>

      {/* Progress Boxes */}
      <div className={`grid gap-4 w-full mx-auto shrink-0 ${
        room.mode === 'competitivo' ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl' : 'grid-cols-1 max-w-md'
      }`}>
        {/* Supremo Box */}
        <div className={`p-5 rounded-3xl border transition-all ${
          hasSupremoVoted
            ? 'bg-amber-950/50 border-amber-500/80 shadow-xl shadow-amber-950/30'
            : 'bg-stone-900/80 border-stone-800'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs uppercase font-extrabold tracking-wider text-amber-400">
              Veredicto del Supremo
            </span>
            <span className="text-2xl">{supremo?.avatar || '👑'}</span>
          </div>
          <p className="font-black text-xl text-stone-200 mb-2">
            {supremo?.name || 'Supremo'}
          </p>
          {hasSupremoVoted ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-950 text-amber-300 font-bold text-xs border border-amber-700">
              <Lock className="w-3.5 h-3.5" />
              <span>Veredicto sellado en secreto</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-950 text-stone-400 font-medium text-xs border border-stone-800">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              <span>Sopesando el juicio...</span>
            </div>
          )}
        </div>

        {/* Adivinadores Box (Modo Competitivo only) */}
        {room.mode === 'competitivo' && (
          <div className={`p-5 rounded-3xl border transition-all ${
            submittedAdivinadoresCount >= totalAdivinadores && totalAdivinadores > 0
              ? 'bg-emerald-950/50 border-emerald-500/80 shadow-xl shadow-emerald-950/30'
              : isCountingDown
              ? 'bg-red-950/50 border-red-500/80 shadow-xl shadow-red-950/30'
              : 'bg-stone-900/80 border-stone-800'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs uppercase font-extrabold tracking-wider text-stone-400">
                Adivinadores de la Mesa
              </span>
              <span className="text-2xl">🔮</span>
            </div>
            <p className="font-black text-2xl text-stone-200 mb-2">
              {submittedAdivinadoresCount} <span className="text-stone-500 text-lg">/ {totalAdivinadores}</span>
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-950 text-stone-300 font-medium text-xs border border-stone-800">
              {submittedAdivinadoresCount >= totalAdivinadores ? (
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> ¡Todos los votos recibidos!
                </span>
              ) : isCountingDown ? (
                <span className="text-amber-300 font-bold">
                  Faltan {pendingGuessers} — {countdownSeconds}s restantes
                </span>
              ) : (
                <span>Esperando predicciones finales...</span>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="text-stone-400 text-xs shrink-0">
        {room.mode === 'libre'
          ? 'En cuanto el Supremo confirme su veredicto, la pantalla grande lo revelará a toda la sala.'
          : isCountingDown
          ? '¡Apresúrense en su celular! Quien no envíe su pronóstico a tiempo se contará como fallo.'
          : 'En cuanto todos los participantes confirmen, la pantalla grande revelará el veredicto oficial y los puntos.'}
      </p>
    </div>
  );
};
