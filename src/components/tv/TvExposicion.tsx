import React, { useEffect } from 'react';
import { Flame, Crown, AlertTriangle, ListOrdered, CheckCircle, ShieldAlert } from 'lucide-react';
import { RoomState, IntensityLevel } from '../../types/game';
import { sound } from '../../utils/sound';

interface TvExposicionProps {
  room: RoomState;
}

const LEVEL_CONFIG: Record<IntensityLevel, { label: string; emoji: string; bg: string; text: string; border: string }> = {
  verde: { label: 'Suave / Rompehielos', emoji: '🟢', bg: 'bg-emerald-950/80', text: 'text-emerald-300', border: 'border-emerald-600/60' },
  amarillo: { label: 'Carrilla Leve', emoji: '🟡', bg: 'bg-yellow-950/80', text: 'text-yellow-300', border: 'border-yellow-600/60' },
  naranja: { label: 'Confianza & Secretos', emoji: '🟠', bg: 'bg-orange-950/80', text: 'text-orange-300', border: 'border-orange-600/60' },
  rojo: { label: 'Alto Voltaje', emoji: '🔴', bg: 'bg-red-950/80', text: 'text-red-300', border: 'border-red-600/60' },
};

export const TvExposicion: React.FC<TvExposicionProps> = ({ room }) => {
  const currentCase = room.casesQueue[room.currentCaseIndex];

  useEffect(() => {
    sound.playGong();
  }, [room.currentCaseIndex]);

  if (!currentCase) {
    return (
      <div className="py-20 text-center text-stone-400">
        No hay caso activo en este momento.
      </div>
    );
  }

  const provocador = room.players.find((p) => p.id === currentCase.provocadorId);
  const supremo = room.players.find((p) => p.id === currentCase.supremoId);
  const implicados = room.players.filter((p) => currentCase.implicadosIds.includes(p.id));

  const levelInfo = LEVEL_CONFIG[currentCase.question.nivel] || LEVEL_CONFIG.verde;
  const isRanking = currentCase.question.tipo === 'ranking';

  return (
    <div className="h-full w-full max-w-6xl mx-auto px-4 py-3 sm:py-5 flex flex-col justify-between gap-3 overflow-hidden">
      {/* Header bar: Case counter & Intensity */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 text-xs font-bold uppercase tracking-wider">
            {room.mode === 'competitivo'
              ? `Ronda ${room.roundNumber} de ${room.totalRounds}`
              : `Ronda #${room.roundNumber} • Modo Libre`}
          </span>
          <span className="px-3.5 py-1 rounded-xl bg-red-950/80 border border-red-700/60 text-amber-400 text-xs font-black uppercase tracking-wider">
            Caso #{room.currentCaseIndex + 1} de {room.casesQueue.length}
          </span>
        </div>

        {/* Level and Type pills */}
        <div className="flex items-center gap-2">
          <div className={`px-3 py-1 rounded-xl border flex items-center gap-1.5 text-xs font-bold ${levelInfo.bg} ${levelInfo.text} ${levelInfo.border}`}>
            <span>{levelInfo.emoji}</span>
            <span>{levelInfo.label}</span>
          </div>

          <div className="px-3 py-1 rounded-xl bg-stone-900 border border-stone-800 text-stone-300 text-xs font-bold flex items-center gap-1.5">
            {isRanking ? <ListOrdered className="w-3.5 h-3.5 text-amber-400" /> : <CheckCircle className="w-3.5 h-3.5 text-orange-400" />}
            <span className="capitalize">{currentCase.question.tipo}</span>
          </div>
        </div>
      </div>

      {/* Cross Roles Banner: Provocador -> Supremo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
        {/* Provocador Card */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 border border-amber-900/50 flex items-center gap-3 shadow-lg">
          <div className="w-10 h-10 rounded-xl bg-orange-950/80 border border-orange-600/50 flex items-center justify-center text-xl shadow shrink-0">
            🔥
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-black tracking-widest text-orange-400 block">
              El Provocador (Lanzó el dardo)
            </span>
            <span className="text-base sm:text-lg font-black text-stone-100 truncate block">
              {provocador?.avatar} {provocador?.name || 'Provocador'}
            </span>
          </div>
        </div>

        {/* Supremo Card */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-950/40 via-stone-900 to-stone-950 border border-amber-600/60 flex items-center gap-3 shadow-lg">
          <div className="w-10 h-10 rounded-xl bg-amber-950/80 border border-amber-500/60 flex items-center justify-center text-xl shadow shrink-0">
            👑
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 block">
              El Supremo (Juez de la Ronda)
            </span>
            <span className="text-base sm:text-lg font-black text-amber-300 truncate block">
              {supremo?.avatar} {supremo?.name || 'Supremo'}
            </span>
          </div>
        </div>
      </div>

      {/* Central Question Display */}
      <div className="p-5 sm:p-7 rounded-3xl bg-gradient-to-b from-stone-900/90 to-stone-950 border-2 border-amber-600/50 shadow-2xl shadow-red-950/50 text-center relative overflow-hidden shrink-0">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-red-600"></div>

        <p className="text-[11px] uppercase font-black tracking-widest text-amber-400/90 mb-2">
          {isRanking
            ? 'Ordenamiento solicitado por el Provocador:'
            : 'Pregunta de Elección directa:'}
        </p>

        <h3 className="text-xl sm:text-3xl font-extrabold text-stone-100 font-serif leading-snug max-w-4xl mx-auto">
          "{currentCase.question.texto_pregunta}"
        </h3>

        {currentCase.question.custom && (
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-red-950/60 text-red-300 text-xs font-semibold border border-red-800/40">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            <span>Pregunta personalizada creada por la mesa</span>
          </div>
        )}
      </div>

      {/* Los Implicados / Banquillo de los Acusados */}
      <div className="flex-1 min-h-0 bg-stone-900/80 border border-stone-800 rounded-3xl p-4 shadow-xl flex flex-col">
        <div className="flex items-center justify-between pb-2 border-b border-stone-800 mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-500" />
            <h4 className="font-black text-sm sm:text-base text-stone-200 tracking-wide uppercase">
              Los Implicados en el Banquillo ({implicados.length})
            </h4>
          </div>
          <span className="text-xs text-stone-400 font-medium hidden sm:inline">
            ¡Tienen derecho a dar la cara y defenderse!
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {implicados.map((p, idx) => (
            <div
              key={p.id}
              className="p-3 rounded-2xl bg-stone-950/90 border border-red-900/40 flex flex-col items-center justify-center text-center shadow hover:border-orange-500/50 transition-all"
            >
              <div className="w-12 h-12 rounded-full bg-stone-900 border-2 border-amber-600/40 flex items-center justify-center text-2xl mb-1.5 shadow-inner">
                {p.avatar}
              </div>
              <span className="font-extrabold text-stone-200 text-sm truncate max-w-full">{p.name}</span>
              <span className="text-[10px] text-red-400 uppercase font-bold tracking-widest mt-1 bg-red-950/80 px-2 py-0.5 rounded-full border border-red-900">
                Acusado #{idx + 1}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Instruction footer */}
      <div className="text-center text-stone-400 text-xs sm:text-sm shrink-0 flex flex-wrap items-center justify-center gap-2">
        <p className="animate-pulse font-medium text-amber-300/90">
          {room.mode === 'libre'
            ? `💬 ¡Debate y carrilla en vivo! El Supremo (${supremo?.name || 'Juez'}) escucha las defensas y elige en su teléfono.`
            : '📱 Votación abierta en los celulares: El Supremo emite su veredicto en secreto y los demás adivinan.'}
        </p>
        {room.mode === 'competitivo' && (() => {
          const adivinadorIds = room.players.map((p) => p.id).filter((id) => id !== currentCase.supremoId);
          const submitted = adivinadorIds.filter((id) => currentCase.guesses[id] !== undefined).length;
          return (
            <span className="px-2.5 py-0.5 rounded-full bg-stone-900 border border-stone-700 text-amber-300 font-bold text-[11px] tabular-nums">
              Predicciones: {submitted}/{adivinadorIds.length}
            </span>
          );
        })()}
      </div>
    </div>
  );
};
