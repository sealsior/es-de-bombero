import React, { useEffect, useState } from 'react';
import { MUNDO_1_LEVELS } from '../game/levels';
import { FireTruckSvg, FlameIconSvg } from './PixelIcons';

interface WorldMapScreenProps {
  unlockedIndex: number;
  currentIndex: number;
  score: number;
  onSelectLevel: (index: number) => void;
  onUnlockAll?: () => void;
  onBackToTitle: () => void;
}

const NODE_POSITIONS = [
  { x: 7, y: 72 }, // 1-1
  { x: 16, y: 38 }, // 1-2
  { x: 26, y: 36 }, // 1-3 HAZMAT
  { x: 26, y: 72 }, // 1-4
  { x: 37, y: 52 }, // 1-5 Escala Telescópica
  { x: 47, y: 52 }, // 1-6 WUI
  { x: 56, y: 26 }, // 1-7 FOREST
  { x: 65, y: 54 }, // 1-8 Rescate Vehicular Av. España
  { x: 72, y: 80 }, // 1-9 Muelle Prat GERSA (Underwater)
  { x: 81, y: 62 }, // 1-10 Plan Valpo USAR (Collapsed Building)
  { x: 87, y: 30 }, // 1-11 Curvas del Cerro (Top-Down)
  { x: 94, y: 72 }, // 1-12 Boss Casona
];

export const WorldMapScreen: React.FC<WorldMapScreenProps> = ({
  unlockedIndex,
  currentIndex,
  score,
  onSelectLevel,
  onUnlockAll,
  onBackToTitle,
}) => {
  const [cursorIndex, setCursorIndex] = useState(Math.min(currentIndex, unlockedIndex));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        setCursorIndex((prev) => Math.min(unlockedIndex, prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        setCursorIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectLevel(cursorIndex);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToTitle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cursorIndex, unlockedIndex, onSelectLevel, onBackToTitle]);

  const activeLevel = MUNDO_1_LEVELS[cursorIndex] ?? MUNDO_1_LEVELS[0];
  const truckPos = NODE_POSITIONS[cursorIndex] ?? NODE_POSITIONS[0];
  const canUnlockAll = unlockedIndex < MUNDO_1_LEVELS.length - 1;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between bg-[#0c111d] text-white px-4 py-4 sm:py-6 overflow-hidden">
      {/* Header */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-2">
        <button
          onClick={onBackToTitle}
          className="px-3 py-2 bg-[#161b26] border-2 border-slate-500 font-pixel-ui text-xs text-slate-200 hover:border-yellow-300 cursor-pointer"
        >
          ← CUARTEL
        </button>
        <div className="text-center">
          <h1 className="font-pixel-title text-xs sm:text-xl text-yellow-300 tracking-wide">
            MUNDO 1: VALPARAÍSO Y CERROS
          </h1>
          <p className="font-pixel-ui text-[11px] sm:text-sm text-slate-300 mt-0.5">
            PLAN · HAZMAT · CERROS · FORESTAL · RESCATE VEHICULAR · GERSA · USAR
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canUnlockAll && onUnlockAll && (
            <button
              onClick={onUnlockAll}
              className="px-2.5 py-1.5 bg-[#1b2436] border-2 border-amber-400 font-pixel-title text-[9px] text-amber-300 hover:bg-[#243047] cursor-pointer whitespace-nowrap"
              title="Desbloquear todas las etapas"
            >
              DESBLOQUEAR TODAS
            </button>
          )}
          <div className="font-pixel-ui text-xs sm:text-sm text-yellow-300 tabular-nums">
            PTS {score.toString().padStart(5, '0')}
          </div>
        </div>
      </div>

      {/* Super Mario Bros Style Valparaíso -> Cerros WUI -> Forest Reserve Map */}
      <div className="relative w-full max-w-5xl flex-1 max-h-[400px] my-3 pixel-panel bg-[#131a29] overflow-hidden">
        {/* Stylized Valparaíso cerros, forest ridges & connecting road paths */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
          {/* Harbor water strip bottom */}
          <rect x="0" y="84" width="38" height="16" fill="#0f2942" />
          <rect x="66" y="82" width="22" height="18" fill="#0c3559" />
          {/* Urban hills */}
          <polygon points="0,34 18,18 38,24 54,18 54,100 0,100" fill="#182235" />
          {/* WUI / Wildland forest hills & mountain ridge */}
          <polygon points="48,100 48,22 65,12 82,18 100,10 100,100" fill="#14291d" />
          {/* Pine ridge accent */}
          <polygon points="64,26 67,16 70,26" fill="#166534" />
          <polygon points="73,28 76,17 79,28" fill="#15803d" />
          <polygon points="82,25 85,15 88,25" fill="#166534" />
          {/* Connecting asphalt + trail road paths */}
          <polyline
            points="7,72 7,38 16,38 26,36 26,72 37,52 47,52 56,26 65,54 72,80 81,62 87,30 94,72"
            fill="none"
            stroke="#475569"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <polyline
            points="7,72 7,38 16,38 26,36 26,72 37,52 47,52 56,26 65,54 72,80 81,62 87,30 94,72"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="0.8"
            strokeDasharray="2 2"
            strokeLinejoin="round"
          />
        </svg>

        {/* Nodes */}
        {MUNDO_1_LEVELS.map((lvl, idx) => {
          const pos = NODE_POSITIONS[idx] ?? { x: 50, y: 50 };
          const unlocked = idx <= unlockedIndex;
          const isSelected = idx === cursorIndex;
          const isBoss = Boolean(lvl.boss);
          const biome = lvl.biome ?? 'URBAN';

          return (
            <button
              key={lvl.id}
              onClick={() => {
                if (!unlocked) return;
                setCursorIndex(idx);
                onSelectLevel(idx);
              }}
              onMouseEnter={() => {
                if (unlocked) setCursorIndex(idx);
              }}
              disabled={!unlocked}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group ${
                unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'
              }`}
            >
              {/* Miniature Biome / Building / Boss icon above node */}
              <div className="mb-1 flex flex-col items-center">
                {isBoss ? (
                  <div className="relative flex items-center justify-center">
                    <FlameIconSvg className="w-8 h-8 animate-bounce" />
                  </div>
                ) : lvl.mode === 'LADDER' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-slate-200 flex items-end justify-center p-0.5">
                    <div className="w-full h-1.5 bg-red-700 absolute top-0 left-0" />
                    <div className="w-2.5 h-5 bg-slate-400 border border-slate-900 flex flex-col justify-between p-[1px]">
                      <span className="w-full h-[1px] bg-slate-900 block" />
                      <span className="w-full h-[1px] bg-slate-900 block" />
                      <span className="w-full h-[1px] bg-slate-900 block" />
                    </div>
                  </div>
                ) : biome === 'FOREST' ? (
                  <div className="flex items-end gap-0.5 px-1 py-0.5 bg-[#0f1f14]/80 border-2 border-[#0f172a]">
                    <svg viewBox="0 0 16 18" className="w-4 h-5">
                      <rect x="7" y="13" width="2" height="5" fill="#78350f" />
                      <polygon points="8,1 2,9 14,9" fill="#16a34a" />
                      <polygon points="8,6 1,14 15,14" fill="#15803d" />
                    </svg>
                    <svg viewBox="0 0 16 18" className="w-4 h-5">
                      <rect x="7" y="13" width="2" height="5" fill="#78350f" />
                      <polygon points="8,2 3,9 13,9" fill="#fb923c" />
                      <polygon points="8,6 2,14 14,14" fill="#166534" />
                    </svg>
                  </div>
                ) : biome === 'PORT_HAZMAT' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-sky-950 flex items-end justify-between px-0.5 pb-0.5">
                    <div className="w-1 h-5 bg-red-600" />
                    <div className="w-full h-1 bg-red-600 absolute top-1 left-0" />
                    <div className="flex flex-col gap-[1px]">
                      <span className="w-3.5 h-2 bg-orange-500 border border-slate-900 block" />
                      <span className="w-3.5 h-2 bg-sky-500 border border-slate-900 block" />
                    </div>
                    <div className="w-2 h-3 bg-lime-400 border border-slate-900" />
                  </div>
                ) : lvl.mode === 'UNDERWATER' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-cyan-950 flex flex-col items-center justify-end p-0.5 overflow-hidden">
                    <div className="w-full h-2.5 bg-cyan-800/70 absolute bottom-0 left-0" />
                    <div className="w-1.5 h-3.5 bg-slate-100 border border-slate-900 absolute top-0.5 right-1.5 flex">
                      <span className="w-1/2 h-full bg-white block" />
                      <span className="w-1/2 h-full bg-blue-600 block" />
                    </div>
                    <div className="w-6 h-2.5 bg-orange-500 border border-slate-900 z-10" />
                  </div>
                ) : lvl.mode === 'USAR' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-stone-800 flex flex-col items-center justify-end p-0.5 overflow-hidden">
                    <div className="w-8 h-1.5 bg-stone-400 border border-slate-900 -rotate-6 mb-0.5" />
                    <div className="w-7 h-1.5 bg-stone-500 border border-slate-900 rotate-3 mb-0.5" />
                    <div className="w-2.5 h-2.5 bg-orange-500 border border-slate-950 absolute top-0.5 right-0.5 flex items-center justify-center">
                      <span className="w-1 h-1 bg-white block" />
                    </div>
                  </div>
                ) : lvl.mode === 'TOPDOWN_DRIVING' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-[#4d7c30] flex items-center justify-center overflow-hidden">
                    <svg viewBox="0 0 40 28" className="w-full h-full">
                      <path
                        d="M 5 26 C 5 15, 34 20, 34 11 C 34 3, 14 7, 14 1"
                        fill="none"
                        stroke="#7c3520"
                        strokeWidth="10"
                      />
                      <path
                        d="M 5 26 C 5 15, 34 20, 34 11 C 34 3, 14 7, 14 1"
                        fill="none"
                        stroke="#4a4652"
                        strokeWidth="7"
                      />
                      <rect x="17" y="13" width="6" height="4" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
                    </svg>
                  </div>
                ) : biome === 'VEHICLE_RESCUE' ? (
                  <div className="relative w-10 h-7 border-2 border-[#0f172a] bg-sky-900 flex flex-col justify-end p-0.5">
                    <div className="w-full h-1.5 bg-slate-700" />
                    <div className="w-6 h-2.5 bg-orange-500 border border-slate-900 mx-auto -mt-3 relative">
                      <span className="w-2.5 h-1.5 bg-sky-300 block mx-auto" />
                    </div>
                  </div>
                ) : biome === 'WUI' ? (
                  <div className="flex items-end gap-0.5">
                    <div className="w-7 h-7 border-2 border-[#0f172a] bg-amber-800 flex flex-col items-center justify-between p-0.5">
                      <div className="w-full h-1.5 bg-stone-900" />
                      <div className="flex gap-0.5">
                        <span className="w-1.5 h-2 bg-amber-300 inline-block" />
                        <span className="w-1.5 h-2 bg-slate-900 inline-block" />
                      </div>
                    </div>
                    <svg viewBox="0 0 12 16" className="w-3.5 h-6">
                      <rect x="5" y="11" width="2" height="5" fill="#5c3317" />
                      <polygon points="6,1 1,8 11,8" fill="#16a34a" />
                      <polygon points="6,5 1,12 11,12" fill="#15803d" />
                    </svg>
                  </div>
                ) : (
                  <div
                    className={`w-9 h-7 border-2 border-[#0f172a] flex flex-col items-center justify-between p-0.5 ${
                      idx === 0
                        ? 'bg-amber-200'
                        : idx === 1
                          ? 'bg-sky-600'
                          : idx === 2
                            ? 'bg-red-600'
                            : 'bg-yellow-500'
                    }`}
                  >
                    <div className="w-full h-1.5 bg-slate-800" />
                    <div className="flex gap-1">
                      <span className="w-1.5 h-2 bg-slate-900 inline-block" />
                      <span className="w-1.5 h-2 bg-slate-900 inline-block" />
                    </div>
                  </div>
                )}
              </div>

              {/* Road Node Circle */}
              <div
                className={`w-7 h-7 rounded-full border-[3px] flex items-center justify-center transition-transform ${
                  isSelected
                    ? 'bg-yellow-400 border-white scale-125 shadow-[0_0_0_3px_#dc2626]'
                    : unlocked
                      ? lvl.mode === 'LADDER'
                        ? 'bg-sky-400 border-slate-900 group-hover:scale-110'
                        : lvl.mode === 'UNDERWATER'
                          ? 'bg-sky-300 border-slate-900 group-hover:scale-110'
                          : lvl.mode === 'USAR'
                            ? 'bg-orange-500 border-slate-900 group-hover:scale-110'
                            : lvl.mode === 'TOPDOWN_DRIVING'
                              ? 'bg-red-500 border-slate-900 group-hover:scale-110'
                              : biome === 'PORT_HAZMAT'
                                ? 'bg-lime-400 border-slate-900 group-hover:scale-110'
                                : biome === 'VEHICLE_RESCUE'
                                  ? 'bg-cyan-400 border-slate-900 group-hover:scale-110'
                                  : biome === 'FOREST'
                                    ? 'bg-emerald-400 border-slate-900 group-hover:scale-110'
                                    : biome === 'WUI'
                                      ? 'bg-orange-400 border-slate-900 group-hover:scale-110'
                                      : 'bg-amber-400 border-slate-900 group-hover:scale-110'
                      : 'bg-slate-600 border-slate-900'
                }`}
              >
                <span className="font-pixel-title text-[8px] text-slate-900">{idx + 1}</span>
              </div>

              <span
                className={`mt-1 px-1.5 py-0.5 font-pixel-title text-[9px] sm:text-[10px] ${
                  isBoss
                    ? 'text-red-400'
                    : isSelected
                      ? 'text-yellow-300'
                      : lvl.mode === 'LADDER'
                        ? 'text-sky-300'
                        : lvl.mode === 'UNDERWATER'
                          ? 'text-sky-200'
                          : lvl.mode === 'USAR'
                            ? 'text-orange-300'
                            : lvl.mode === 'TOPDOWN_DRIVING'
                              ? 'text-red-300'
                              : biome === 'PORT_HAZMAT'
                                ? 'text-lime-300'
                                : biome === 'VEHICLE_RESCUE'
                                  ? 'text-cyan-300'
                                  : biome === 'FOREST'
                                    ? 'text-emerald-300'
                                    : biome === 'WUI'
                                      ? 'text-orange-300'
                                      : 'text-slate-200'
                }`}
              >
                {lvl.code}
              </span>
              {lvl.mode === 'LADDER' && (
                <span className="font-pixel-title text-[7px] text-sky-300 whitespace-nowrap">
                  ESCALA
                </span>
              )}
              {lvl.mode === 'UNDERWATER' && (
                <span className="font-pixel-title text-[7px] text-sky-300 whitespace-nowrap">
                  GERSA · BUCEO
                </span>
              )}
              {lvl.mode === 'USAR' && (
                <span className="font-pixel-title text-[7px] text-orange-300 whitespace-nowrap">
                  USAR · SISMO
                </span>
              )}
              {lvl.mode === 'TOPDOWN_DRIVING' && (
                <span className="font-pixel-title text-[7px] text-red-300 whitespace-nowrap">
                  CARRO · CERRO
                </span>
              )}
              {biome === 'PORT_HAZMAT' && (
                <span className="font-pixel-title text-[7px] text-lime-300 whitespace-nowrap">
                  PUERTO · HAZMAT
                </span>
              )}
              {biome === 'VEHICLE_RESCUE' && (
                <span className="font-pixel-title text-[7px] text-cyan-300 whitespace-nowrap">
                  RESCATE VEH.
                </span>
              )}
              {biome === 'WUI' && (
                <span className="font-pixel-title text-[7px] text-orange-300 whitespace-nowrap">
                  WUI · CERROS
                </span>
              )}
              {biome === 'FOREST' && (
                <span className="font-pixel-title text-[7px] text-emerald-300 whitespace-nowrap">
                  FORESTAL
                </span>
              )}
              {isBoss && (
                <span className="font-pixel-title text-[7px] text-orange-300 whitespace-nowrap">
                  JEFE · CASONA
                </span>
              )}
            </button>
          );
        })}

        {/* Moving EDB Fire Truck */}
        <div
          style={{
            left: `${truckPos.x}%`,
            top: `${truckPos.y}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-full -mt-2 pointer-events-none transition-all duration-300 ease-out"
        >
          <FireTruckSvg className="w-14 h-9 drop-shadow-[0_4px_0_rgba(0,0,0,0.8)]" />
        </div>
      </div>

      {/* Selected Level Action Bar */}
      <div className="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-3 pixel-panel px-5 py-3">
        <div>
          <div className="font-pixel-title text-xs sm:text-sm text-yellow-300">
            ETAPA {activeLevel.code}: {activeLevel.name.toUpperCase()}
          </div>
          <div className="font-pixel-ui text-xs text-slate-300 mt-1">{activeLevel.subtitle}</div>
        </div>

        <button
          onClick={() => onSelectLevel(cursorIndex)}
          className="px-6 py-3 bg-red-600 border-2 border-yellow-300 font-pixel-title text-xs sm:text-sm text-white hover:bg-red-500 active:translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          SALIR A LA EMERGENCIA ▶
        </button>
      </div>
    </div>
  );
};
