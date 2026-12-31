import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Users,
  Play,
  Copy,
  Check,
  Trash2,
  Sparkles,
  KeyRound,
  Hash,
  Sliders,
  Shield,
  Zap,
  Clock,
} from 'lucide-react';
import { GameMode, IntensityLevel, RoomState } from '../../types/game';
import { sound } from '../../utils/sound';
import { BrandLogo } from '../common/BrandLogo';

interface TvLobbyProps {
  room: RoomState;
  onStartGame: () => void;
  onSetConfig: (config: { mode?: GameMode; activeLevels?: IntensityLevel[]; totalRounds?: number }) => void;
  onRemovePlayer: (playerId: string) => void;
}

const MIN_PLAYERS = 5;

export const TvLobby: React.FC<TvLobbyProps> = ({
  room,
  onStartGame,
  onSetConfig,
  onRemovePlayer,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Direct URL pointing straight to this specific room on smartphone (includes PIN so QR players skip both code & PIN)
  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?join=${encodeURIComponent(room.code)}&pin=${encodeURIComponent(room.pin)}`
      : `https://fuegoamigo.app/?join=${encodeURIComponent(room.code)}&pin=${encodeURIComponent(room.pin)}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 260,
      margin: 2,
      color: {
        dark: '#1c1917',
        light: '#f5f5f4',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Error generating QR:', err));
  }, [joinUrl]);

  const copyJoinUrl = () => {
    sound.playClick();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const toggleLevel = (lvl: IntensityLevel) => {
    sound.playClick();
    const next = new Set(room.activeLevels);
    if (next.has(lvl)) {
      if (next.size > 1) next.delete(lvl);
    } else {
      next.add(lvl);
    }
    onSetConfig({ activeLevels: Array.from(next) });
  };

  const pendingPlayersCount = room.players.filter((p) => p.stayPending).length;
  const canStart = room.players.length >= MIN_PLAYERS && pendingPlayersCount === 0;

  return (
    <div className="h-full w-full max-w-7xl mx-auto px-3 sm:px-5 py-2 sm:py-3 flex flex-col justify-between gap-2.5 overflow-hidden">
      {/* Compact Brand Header */}
      <div className="flex items-center justify-center shrink-0">
        <BrandLogo size="tv-lobby" />
      </div>

      {/* Main 3-Section Grid: Left QR+Credentials | Middle Config | Right Players + Start */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left: QR + Room Code + NIP (4 Cols) */}
        <div className="lg:col-span-4 bg-stone-900/90 border border-stone-800 rounded-3xl p-3.5 sm:p-4 shadow-2xl backdrop-blur-md flex flex-col justify-between items-center text-center min-h-0">
          <span className="text-[11px] uppercase font-extrabold text-amber-400 tracking-wider shrink-0">
            Escanea el QR para unirte directo
          </span>

          <div className="my-1.5 p-2 bg-stone-950 border border-stone-800 rounded-2xl shadow-inner flex items-center justify-center shrink min-h-0">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code para unirse a la sala"
                className="w-32 h-32 sm:w-40 sm:h-40 lg:w-44 lg:h-44 max-h-full aspect-square rounded-xl border border-stone-700 object-contain"
              />
            ) : (
              <div className="w-36 h-36 flex items-center justify-center text-xs text-stone-500">
                Generando QR...
              </div>
            )}
          </div>

          <div className="w-full space-y-2 shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-2xl bg-stone-950/90 border border-amber-900/40 flex flex-col items-center justify-center">
                <span className="text-[10px] text-stone-400 uppercase font-bold flex items-center gap-1">
                  <Hash className="w-3 h-3 text-amber-400" /> Sala
                </span>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="font-mono text-lg sm:text-xl font-black tracking-widest text-amber-400">
                    {room.code}
                  </span>
                  <button
                    type="button"
                    onClick={copyJoinUrl}
                    className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer"
                    title="Copiar enlace directo de la sala"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              <div className="p-2 rounded-2xl bg-stone-950/90 border border-orange-900/40 flex flex-col items-center justify-center">
                <span className="text-[10px] text-stone-400 uppercase font-bold flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-orange-400" /> NIP
                </span>
                <span className="font-mono text-lg sm:text-xl font-black tracking-[0.22em] text-orange-300 mt-0.5">
                  {room.pin}
                </span>
              </div>
            </div>
            <p className="text-[10px] text-stone-400 leading-tight">
              Si no escaneas el QR, entra con "Unirse a partida" usando la sala y el NIP.
            </p>
          </div>
        </div>

        {/* Middle: Editable Match Configuration (4 Cols) */}
        <div className="lg:col-span-4 bg-stone-900/90 border border-stone-800 rounded-3xl p-3.5 sm:p-4 shadow-2xl backdrop-blur-md flex flex-col justify-between gap-2.5 min-h-0">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2 shrink-0">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-400" />
              <h2 className="font-bold text-sm sm:text-base text-stone-200">
                Configuración
              </h2>
            </div>
            <span className="text-[10px] text-stone-400 font-semibold">
              TV o celular anfitrión
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-center gap-3 overflow-y-auto">
            {/* Game Mode */}
            <div>
              <label className="text-[10px] font-extrabold text-stone-400 uppercase tracking-wider block mb-1.5">
                Modo de Juego:
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSetConfig({ mode: 'libre' });
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    room.mode === 'libre'
                      ? 'bg-gradient-to-r from-stone-900 to-amber-950/60 border-amber-500 shadow-lg text-white'
                      : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-bold text-xs sm:text-sm text-amber-300">Modo Libre</span>
                    <Shield className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="text-[10px] text-stone-300 leading-tight">
                    Sin puntos. Debate y carrilla sin límite de rondas.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSetConfig({ mode: 'competitivo', totalRounds: room.totalRounds >= 1 ? room.totalRounds : 5 });
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    room.mode === 'competitivo'
                      ? 'bg-gradient-to-r from-red-950/70 to-orange-950/70 border-orange-500 shadow-lg text-white'
                      : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-bold text-xs sm:text-sm text-orange-300">Modo Competitivo</span>
                    <Zap className="w-4 h-4 text-orange-400" />
                  </div>
                  <p className="text-[10px] text-stone-300 leading-tight">
                    Adivinación secreta, puntos y podio final.
                  </p>
                </button>
              </div>
            </div>

            {/* Intensity Levels */}
            <div>
              <label className="text-[10px] font-extrabold text-stone-400 uppercase tracking-wider block mb-1.5">
                Niveles de Intensidad:
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'verde', label: 'Verde', emoji: '🟢', active: 'bg-emerald-950/80 border-emerald-500 text-emerald-300' },
                    { key: 'amarillo', label: 'Amarillo', emoji: '🟡', active: 'bg-yellow-950/80 border-yellow-500 text-yellow-300' },
                    { key: 'naranja', label: 'Naranja', emoji: '🟠', active: 'bg-orange-950/80 border-orange-500 text-orange-300' },
                    { key: 'rojo', label: 'Rojo', emoji: '🔴', active: 'bg-red-950/80 border-red-500 text-red-300' },
                  ] as const
                ).map((lvl) => {
                  const isActive = room.activeLevels.includes(lvl.key);
                  return (
                    <button
                      key={lvl.key}
                      type="button"
                      onClick={() => toggleLevel(lvl.key)}
                      className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isActive
                          ? `${lvl.active} shadow`
                          : 'bg-stone-950/50 border-stone-800 text-stone-500'
                      }`}
                    >
                      <span>{lvl.emoji}</span>
                      <span>{lvl.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Total Rounds: only for Modo Competitivo */}
            {room.mode === 'competitivo' && (
              <div className="pt-2 border-t border-stone-800/80 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-stone-300 uppercase tracking-wider">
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
                      className={`py-1.5 rounded-lg font-bold transition-all cursor-pointer tabular-nums ${
                        room.totalRounds === rounds
                          ? 'bg-orange-600 text-white shadow'
                          : 'text-stone-400 hover:text-white hover:bg-stone-800/70'
                      }`}
                    >
                      {rounds}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Joined Players + Start Button (4 Cols) */}
        <div className="lg:col-span-4 bg-stone-900/90 border border-stone-800 rounded-3xl p-3.5 sm:p-4 shadow-2xl backdrop-blur-md flex flex-col justify-between min-h-0">
          <div className="flex items-center justify-between pb-2 border-b border-stone-800 shrink-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <h2 className="font-bold text-sm sm:text-base text-stone-200">
                Jugadores ({room.players.length})
              </h2>
            </div>
            <span className="text-[10px] font-bold text-stone-400 uppercase">
              Mín. {MIN_PLAYERS}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto py-2.5">
            {room.players.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-stone-500 py-4">
                <Sparkles className="w-7 h-7 mb-2 text-amber-500/60 animate-pulse" />
                <p className="font-semibold text-sm text-stone-300">
                  Esperando jugadores...
                </p>
                <p className="text-[11px] text-stone-500 mt-1 max-w-xs">
                  Se necesitan al menos <strong className="text-amber-400">{MIN_PLAYERS} jugadores</strong> para iniciar la partida.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-2xl border flex items-center justify-between transition-all ${
                      p.stayPending
                        ? 'bg-amber-950/25 border-amber-700/60'
                        : 'bg-stone-950/85 border-stone-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl shrink-0">{p.avatar}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs sm:text-sm text-stone-200 truncate">
                            {p.name}
                          </span>
                          {p.isHost && (
                            <span className="text-[9px] bg-amber-900/60 text-amber-300 font-bold px-1.5 rounded border border-amber-700/50 shrink-0">
                              Anfitrión
                            </span>
                          )}
                        </div>
                        {p.stayPending ? (
                          <span className="text-[10px] text-amber-400 font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3 animate-spin" />
                            Confirmando si continúa...
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Listo
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onRemovePlayer(p.id);
                      }}
                      className="text-stone-500 hover:text-red-400 p-1.5 rounded-lg hover:bg-red-950/40 transition-colors shrink-0 cursor-pointer"
                      title="Quitar jugador"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t border-stone-800 shrink-0">
            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                sound.playGong();
                onStartGame();
              }}
              className={`w-full py-3 rounded-2xl font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                canStart
                  ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 text-white shadow-xl shadow-red-950/60 hover:brightness-110 cursor-pointer'
                  : 'bg-stone-800 text-stone-500 cursor-not-allowed opacity-70'
              }`}
            >
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
              <span>
                {canStart
                  ? 'Iniciar Partida 🔥'
                  : pendingPlayersCount > 0
                  ? `Confirmando (${pendingPlayersCount} pend.)`
                  : `Faltan jugadores (${room.players.length}/${MIN_PLAYERS})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
