import React, { useState } from 'react';
import { Volume2, VolumeX, HelpCircle, ShieldAlert, RefreshCw, Home, Download } from 'lucide-react';
import { sound } from '../../utils/sound';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  roomCode?: string;
  onRestart?: () => void;
  showHome?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  roomCode,
  onRestart,
  showHome = false,
}) => {
  const [muted, setMuted] = useState(sound.getMuted());
  const [showRules, setShowRules] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
    if (!next) sound.playClick();
  };

  return (
    <>
      <header className="w-full bg-stone-950/90 backdrop-blur-md border-b border-amber-900/30 px-2.5 sm:px-4 py-2 shrink-0 z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Left: optional Home button + Logo */}
          <div className="flex items-center gap-2 shrink-0">
            {showHome && (
              <a
                href="https://pepeton1.github.io/ficha_tablero/"
                className="p-1.5 sm:p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-800 hover:border-amber-600/50 transition-colors flex items-center gap-1.5 text-xs font-bold"
                title="Volver al inicio"
              >
                <Home className="w-4 h-4" />
                <span className="hidden sm:inline">Inicio</span>
              </a>
            )}
            <BrandLogo size="header" />
          </div>

          {/* Room Code Badge */}
          {roomCode && (
            <div className="flex items-center gap-1 sm:gap-2 bg-stone-900/90 border border-stone-800 rounded-lg px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-inner shrink-0">
              <span className="hidden sm:inline text-xs text-stone-400 uppercase font-semibold">Sala:</span>
              <span className="font-mono font-black text-amber-400 text-xs sm:text-sm tracking-wider sm:tracking-widest">
                {roomCode}
              </span>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Sound toggle */}
            <button
              onClick={toggleSound}
              className="p-1.5 sm:p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 transition-colors cursor-pointer"
              title={muted ? 'Activar Sonido' : 'Silenciar'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />}
            </button>

            {/* Rules button */}
            <button
              onClick={() => {
                sound.playClick();
                setShowRules(true);
              }}
              className="p-1.5 sm:p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 transition-colors cursor-pointer"
              title="Reglas y Filosofía"
            >
              <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-400" />
            </button>

            {/* Restart button if provided */}
            {onRestart && (
              <button
                onClick={() => {
                  sound.playClick();
                  setShowRestartConfirm(true);
                }}
                className="p-1.5 sm:p-2 rounded-xl bg-stone-900 hover:bg-red-950/50 text-stone-400 hover:text-red-400 border border-stone-800 transition-colors cursor-pointer"
                title="Reiniciar Sala"
              >
                <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Restart Confirmation Modal */}
      {showRestartConfirm && onRestart && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-amber-600/40 rounded-2xl max-w-md w-full p-6 text-stone-200 shadow-2xl">
            <div className="flex items-center gap-3 pb-3 border-b border-stone-800">
              <RefreshCw className="w-5 h-5 text-red-400 shrink-0" />
              <h3 className="text-lg font-bold text-amber-300 font-serif">¿Reiniciar la partida?</h3>
            </div>
            <p className="mt-4 text-sm text-stone-300 leading-relaxed">
              Se cerrará la ronda actual y todos los jugadores volverán al Lobby para configurar una nueva partida.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  sound.playClick();
                  setShowRestartConfirm(false);
                }}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-bold border border-stone-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  setShowRestartConfirm(false);
                  onRestart();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:brightness-110 text-white text-sm font-bold shadow-lg shadow-red-950/50 cursor-pointer"
              >
                Sí, reiniciar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-amber-600/40 rounded-2xl max-w-2xl w-full p-6 text-stone-200 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-stone-800">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 text-amber-400" />
                <h3 className="text-xl font-bold text-amber-300 font-serif">Reglamento Oficial: Fuego Amigo</h3>
              </div>
              <button
                onClick={() => setShowRules(false)}
                className="text-stone-400 hover:text-white text-xl font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm leading-relaxed text-stone-300">
              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">1. ¿Cómo se juega?</h4>
                <p>
                  Fuego Amigo es un juego presencial para <strong>mínimo 5 jugadores</strong> (una pantalla TV compartida y cada jugador con su celular). En cada caso, el <strong>Provocador</strong> lanza un dilema eligiendo a los <strong>Implicados</strong> y el <strong>Supremo</strong> emite su veredicto mientras el grupo debate.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">2. Modos de Juego</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Modo Libre:</strong> Sin puntajes ni rondas fijas; ideal para debatir, votar rápido y reírse sin presión.</li>
                  <li><strong>Modo Competitivo:</strong> De <strong>1 a 9 rondas</strong> con predicciones secretas, sistema de puntos psicológicos, penalizaciones y podio final con títulos de honor.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">3. Los Roles de la Mesa</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>El Anfitrión:</strong> Primer jugador en unirse (configura la partida y puede avanzar etapas desde su celular o la Smart TV).</li>
                  <li><strong>El Provocador:</strong> Redacta o elige el dilema para el Supremo asignado. Puede incluirse a sí mismo entre los implicados.</li>
                  <li><strong>El Supremo:</strong> Evalúa los argumentos y dicta el veredicto (rota en cada caso).</li>
                  <li><strong>Los Adivinadores:</strong> En modo competitivo intentan descifrar qué decidirá el Supremo (el Provocador también adivina).</li>
                  <li><strong>Los Implicados:</strong> Quienes están en el banquillo debatiendo y defendiéndose.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">4. Ritmo y Controles</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Preguntas de Ranking:</strong> Puedes ordenar la lista <strong>arrastrando y soltando</strong> cada tarjeta o usando las flechas <strong>↑ / ↓</strong>.</li>
                  <li><strong>Cierre de votación:</strong> En modo competitivo, si el Supremo vota primero, inicia una cuenta regresiva de <strong>3 segundos</strong> para cerrar las apuestas restantes.</li>
                  <li><strong>Revelación en TV:</strong> Primero se muestran las <em>Respuestas</em> de la mesa y luego el <em>Marcador</em> con los puntos ganados o penalizaciones.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">5. Matemática de Puntos (Modo Competitivo)</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Elección (Adivinadores):</strong> +1 pt si aciertan la elección del Supremo; 0 pts si fallan.</li>
                  <li><strong>Ranking (Adivinadores):</strong> Para lograr acierto básico (+1 pt) debes acertar <strong>ambos extremos</strong> (1º y último). En tablas de 3 o menos posiciones siempre otorga +1 pt. En tablas de 4 o más, cada posición intermedia exacta da +1 pt extra y acertar todo el ranking otorga tantos puntos como posiciones tenga la tabla.</li>
                  <li><strong>El Supremo:</strong> Gana +1 pt por cada adivinador que falle.</li>
                  <li><strong>Castigo por Caos:</strong> Si al menos un jugador responde pero nadie logra acierto básico, el Supremo no suma los fallos y recibe <strong>-⌊adivinadores / 2⌋ pts</strong>. (Si nadie alcanzó a responder por tiempo agotado, no hay castigo y el Supremo suma 0 pts).</li>
                  <li><strong>Castigo por Obviedad:</strong> Si todos los adivinadores logran acierto (básico o total en ranking), los demás conservan sus puntos, el Supremo recibe <strong>+1 pt por honestidad</strong> (roba el punto del Provocador) y el Provocador recibe <strong>-⌊adivinadores / 2⌋ pts</strong>.</li>
                  <li><strong>Puntajes negativos:</strong> Sí se permiten puntajes por debajo de cero.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-amber-400 text-base mb-1">6. Podio y Títulos de Honor</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  <div className="p-2.5 rounded-lg bg-stone-950 border border-stone-800">
                    <span className="font-bold text-amber-400">🧠 El Psicólogo de la Célula:</span> Mayor % de aciertos adivinando Supremos.
                  </div>
                  <div className="p-2.5 rounded-lg bg-stone-950 border border-stone-800">
                    <span className="font-bold text-orange-400">🔥 El Provocador Serial:</span> Quien mejor dividió a la mesa entre aciertos y fallos.
                  </div>
                  <div className="p-2.5 rounded-lg bg-stone-950 border border-stone-800">
                    <span className="font-bold text-red-400">🎭 El Supremo Impredecible:</span> Mayor % de la mesa confundida.
                  </div>
                  <div className="p-2.5 rounded-lg bg-stone-950 border border-stone-800">
                    <span className="font-bold text-yellow-400">🕵️ El Cómplice del Caos:</span> Puntaje más cercano al promedio de la sala.
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <a
                href="/api/questions/export"
                download="preguntas_fuego_amigo.csv"
                className="px-3.5 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-stone-300 hover:text-amber-300 border border-stone-800 hover:border-amber-600/50 text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="Descarga el banco actual de preguntas (base + personalizadas)"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Descargar CSV de preguntas</span>
              </a>
              <button
                onClick={() => setShowRules(false)}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 text-white font-bold hover:brightness-110 shadow-lg shadow-red-950/50 cursor-pointer"
              >
                Entendido, ¡a jugar!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
