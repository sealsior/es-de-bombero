import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { EdbHeroFullSvg, EdbLogoSvg, FireTruckSvg, KittenIconSvg } from './PixelIcons';

interface TitleScreenProps {
  onStart: () => void;
  onContinue?: () => void;
  hasSavedProgress?: boolean;
  bestScore?: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRanking: () => void;
}

type MenuOption = 'CONTINUE' | 'PLAY' | 'RANKING' | 'GUIDE';

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onContinue,
  hasSavedProgress = false,
  bestScore = 0,
  muted,
  onToggleMute,
  onOpenRanking,
}) => {
  const [selectedOption, setSelectedOption] = useState<MenuOption>(
    hasSavedProgress ? 'CONTINUE' : 'PLAY'
  );
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setSelectedOption(hasSavedProgress ? 'CONTINUE' : 'PLAY');
  }, [hasSavedProgress]);

  useEffect(() => {
    const options: MenuOption[] = hasSavedProgress
      ? ['CONTINUE', 'PLAY', 'RANKING', 'GUIDE']
      : ['PLAY', 'RANKING', 'GUIDE'];

    const onKeyDown = (e: KeyboardEvent) => {
      if (showGuide) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setShowGuide(false);
        }
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = options.indexOf(selectedOption);
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = (idx + dir + options.length) % options.length;
        setSelectedOption(options[nextIdx]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (selectedOption === 'CONTINUE' && onContinue) {
          onContinue();
        } else if (selectedOption === 'PLAY') {
          onStart();
        } else if (selectedOption === 'RANKING') {
          onOpenRanking();
        } else {
          setShowGuide(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSavedProgress, onContinue, onStart, onOpenRanking, selectedOption, showGuide]);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden bg-[#0a0d14] text-white px-6 py-6 sm:py-8">
      {/* Atmospheric Valparaíso night hills silhouette backdrop */}
      <svg
        viewBox="0 0 960 540"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
        shapeRendering="crispEdges"
      >
        <defs>
          <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#070a12" />
            <stop offset="65%" stopColor="#172033" />
            <stop offset="100%" stopColor="#3b1812" />
          </linearGradient>
        </defs>
        <rect width="960" height="540" fill="url(#nightSky)" />
        <polygon points="0,390 120,250 280,305 460,235 640,295 810,245 960,330 960,540 0,540" fill="#131926" />
        <polygon points="0,440 160,330 350,375 560,315 780,360 960,320 960,540 0,540" fill="#0f141e" />
        <rect x="130" y="305" width="8" height="8" fill="#facc15" />
        <rect x="165" y="320" width="8" height="8" fill="#fb923c" />
        <rect x="455" y="275" width="8" height="8" fill="#fef08a" />
        <rect x="495" y="295" width="8" height="8" fill="#facc15" />
        <rect x="780" y="285" width="8" height="8" fill="#fb923c" />
        <rect x="820" y="302" width="8" height="8" fill="#fef08a" />
        <rect x="0" y="458" width="960" height="82" fill="#1e293b" />
        <rect x="0" y="458" width="960" height="6" fill="#475569" />
      </svg>

      {/* Top Bar: Best Score & Mute Toggle */}
      <div className="relative z-10 w-full max-w-5xl flex items-center justify-between gap-4">
        <div className="font-pixel-ui text-xs sm:text-sm text-yellow-300 tabular-nums">
          {bestScore > 0 ? `RÉCORD ${bestScore.toString().padStart(5, '0')}` : 'VALPARAÍSO · CHILE'}
        </div>
        <button
          onClick={onToggleMute}
          className="flex items-center gap-2 px-3 py-2 bg-[#161b26] border-2 border-slate-400 text-xs font-pixel-ui text-slate-200 hover:border-yellow-400 hover:text-yellow-300 transition-colors cursor-pointer"
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{muted ? 'SIN SONIDO' : 'AUDIO 16-BIT'}</span>
        </button>
      </div>

      {/* Center Hero Lockup */}
      <div className="relative z-10 flex flex-col items-center justify-center max-w-4xl w-full my-auto">
        <EdbLogoSvg className="w-full max-w-[440px] drop-shadow-[0_8px_0_rgba(0,0,0,0.85)] mb-4 sm:mb-5" />

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10 mb-5 w-full">
          {/* New EDB Chibi-Arcade Firefighter Hero Pose */}
          <div className="flex items-end justify-center gap-4 shrink-0">
            <FireTruckSvg className="w-20 h-12 drop-shadow-[0_4px_0_#000] hidden sm:block" />
            <EdbHeroFullSvg className="w-28 h-36 sm:w-32 sm:h-40 drop-shadow-[0_8px_0_rgba(0,0,0,0.75)]" />
            <KittenIconSvg className="w-9 h-9 drop-shadow-[0_4px_0_#000]" />
          </div>

          {/* Primary Menu Buttons */}
          <div className="flex flex-col items-center gap-3">
            {hasSavedProgress && onContinue && (
              <button
                onClick={onContinue}
                onMouseEnter={() => setSelectedOption('CONTINUE')}
                className={`min-w-[270px] px-6 py-3 font-pixel-title text-xs sm:text-sm tracking-wider border-2 transition-transform active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 ${
                  selectedOption === 'CONTINUE'
                    ? 'bg-emerald-600 border-yellow-300 text-yellow-100 shadow-[0_4px_0_#064e3b]'
                    : 'bg-[#161b26] border-slate-500 text-slate-200 hover:border-yellow-300'
                }`}
              >
                {selectedOption === 'CONTINUE' && <span className="text-yellow-300">▶</span>}
                <span>CONTINUAR CAMPAÑA</span>
              </button>
            )}

            <button
              onClick={onStart}
              onMouseEnter={() => setSelectedOption('PLAY')}
              className={`min-w-[270px] px-6 py-3 font-pixel-title text-sm sm:text-base tracking-wider border-2 transition-transform active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 ${
                selectedOption === 'PLAY'
                  ? 'bg-red-600 border-yellow-300 text-yellow-200 shadow-[0_4px_0_#7f1d1d]'
                  : 'bg-[#161b26] border-slate-500 text-slate-200 hover:border-yellow-300'
              }`}
            >
              {selectedOption === 'PLAY' && <span className="text-yellow-300">▶</span>}
              <span>{hasSavedProgress ? 'NUEVA PARTIDA' : '1 JUGADOR'}</span>
            </button>

            <button
              onClick={onOpenRanking}
              onMouseEnter={() => setSelectedOption('RANKING')}
              className={`min-w-[270px] px-6 py-2.5 font-pixel-title text-xs sm:text-sm tracking-wider border-2 transition-transform active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 ${
                selectedOption === 'RANKING'
                  ? 'bg-amber-600 border-yellow-300 text-yellow-100 shadow-[0_4px_0_#78350f]'
                  : 'bg-[#161b26] border-slate-600 text-slate-300 hover:border-slate-300'
              }`}
            >
              {selectedOption === 'RANKING' && <span className="text-yellow-300">▶</span>}
              <span>🏆 RANKING ONLINE</span>
            </button>

            <button
              onClick={() => setShowGuide(true)}
              onMouseEnter={() => setSelectedOption('GUIDE')}
              className={`min-w-[270px] px-6 py-2.5 font-pixel-title text-xs sm:text-sm tracking-wider border-2 transition-transform active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 ${
                selectedOption === 'GUIDE'
                  ? 'bg-slate-700 border-yellow-300 text-yellow-200 shadow-[0_4px_0_#0f172a]'
                  : 'bg-[#161b26] border-slate-600 text-slate-300 hover:border-slate-300'
              }`}
            >
              {selectedOption === 'GUIDE' && <span className="text-yellow-300">▶</span>}
              <span>CONTROLES E ÍTEMS</span>
            </button>
          </div>
        </div>

        <button
          onClick={hasSavedProgress && onContinue ? onContinue : onStart}
          className="font-pixel-title text-xs sm:text-sm text-yellow-300 tracking-widest animate-pulse cursor-pointer py-1.5"
        >
          PRESIONE START / ENTER
        </button>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 text-center text-[11px] sm:text-xs font-pixel-ui text-slate-300 tracking-wide">
        ←→ Mover · ↑ Apuntar · ↓ Agacharse · Espacio Saltar · X/Ctrl Acción · 1-3 / A-S-D Herramientas
      </div>

      {/* Guide Modal */}
      {showGuide && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="pixel-panel max-w-xl w-full p-6 text-white">
            <h2 className="font-pixel-title text-base text-yellow-300 mb-4 text-center">
              MANUAL DEL BOMBERO EDB
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-pixel-ui text-slate-200 mb-5">
              <div className="space-y-2">
                <p className="text-yellow-300 font-bold">HERRAMIENTAS (1-3 o A-S-D)</p>
                <p>1 / A — Pitón / Sonar / Geófono: Apaga fuego, escanea bajo el mar (GERSA) o detecta vida bajo escombros (USAR).</p>
                <p>2 / S — Hacha / Tapón / Cuñas / Puntales: Rompe barricadas, taponea fugas, estabiliza autos, corta redes o apuntala losas.</p>
                <p>3 / D — Halligan / Descont. / Hidráulica / Cojín: Fuerza puertas, corta vehículos, rompe tabiques o iza víctimas atrapadas.</p>
                <p className="text-yellow-300 font-bold pt-2">CONTROL (GAMEPAD)</p>
                <p>Cruceta/Stick: Mover · A: Saltar · X/B/RT: Acción · LB/RB: Cambiar herramienta · Start: Pausa</p>
              </div>
              <div className="space-y-2">
                <p className="text-yellow-300 font-bold">SALUD Y AIRE (ERA)</p>
                <p>Lata Coca-Cola: +1 Corazón</p>
                <p>Completo Italiano: +2 Corazones</p>
                <p>Tallarines con Salsa: +3 Corazones</p>
                <p>Botella Amarilla ERA: +45% Aire</p>
              </div>
            </div>
            <div className="flex justify-center">
              <button
                onClick={() => setShowGuide(false)}
                className="px-6 py-2.5 bg-red-600 border-2 border-yellow-300 font-pixel-title text-xs text-white cursor-pointer hover:bg-red-500"
              >
                VOLVER
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
