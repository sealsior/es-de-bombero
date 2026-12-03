import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Droplets, Hammer, Megaphone } from 'lucide-react';
import { ToolType } from '../game/types';
import {
  AxeIconSvg,
  BreachLiftIconSvg,
  DeconSprayerIconSvg,
  DiveKnifeIconSvg,
  GeophoneIconSvg,
  HalliganIconSvg,
  HoseIconSvg,
  HydraulicSpreaderIconSvg,
  LiftBagIconSvg,
  RescueWedgeIconSvg,
  RubberMalletIconSvg,
  ShoringIconSvg,
  SonarIconSvg,
} from './PixelIcons';

interface TouchControlsProps {
  activeTool: ToolType;
  isHazmat?: boolean;
  isVehicleRescue?: boolean;
  isDriving?: boolean;
  isGersa?: boolean;
  isUsar?: boolean;
  layout?: 'overlay' | 'docked';
  compact?: boolean;
  onSelectTool?: (tool: ToolType) => void;
  onControlChange: (key: 'left' | 'right' | 'up' | 'down' | 'jump' | 'action', pressed: boolean) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  activeTool,
  isHazmat = false,
  isVehicleRescue = false,
  isDriving = false,
  isGersa = false,
  isUsar = false,
  layout = 'overlay',
  compact = false,
  onSelectTool,
  onControlChange,
}) => {
  const bindTouch = (key: 'left' | 'right' | 'up' | 'down' | 'jump' | 'action') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlChange(key, false);
    },
    onPointerCancel: () => onControlChange(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const tools = [
    {
      id: 'HOSE' as const,
      label: isGersa ? 'SONAR' : isUsar ? 'GEÓFONO' : 'MANGUERA',
      icon: isGersa ? (
        <SonarIconSvg className="w-5 h-5" />
      ) : isUsar ? (
        <GeophoneIconSvg className="w-5 h-5" />
      ) : (
        <HoseIconSvg className="w-5 h-5" />
      ),
    },
    {
      id: 'AXE' as const,
      label: isGersa
        ? 'CUCHILLO'
        : isUsar
          ? 'PUNTALES'
          : isHazmat
            ? 'TAPÓN'
            : isVehicleRescue
              ? 'CUÑAS'
              : 'HACHA',
      icon: isGersa ? (
        <DiveKnifeIconSvg className="w-5 h-5" />
      ) : isUsar ? (
        <ShoringIconSvg className="w-5 h-5" />
      ) : isHazmat ? (
        <RubberMalletIconSvg className="w-5 h-5" />
      ) : isVehicleRescue ? (
        <RescueWedgeIconSvg className="w-5 h-5" />
      ) : (
        <AxeIconSvg className="w-5 h-5" />
      ),
    },
    {
      id: 'HALLIGAN' as const,
      label: isGersa
        ? 'GLOBO'
        : isUsar
          ? 'ROTO/COJÍN'
          : isHazmat
            ? 'DESCONT.'
            : isVehicleRescue
              ? 'HIDRÁUL.'
              : 'HALLIGAN',
      icon: isGersa ? (
        <LiftBagIconSvg className="w-5 h-5" />
      ) : isUsar ? (
        <BreachLiftIconSvg className="w-5 h-5" />
      ) : isHazmat ? (
        <DeconSprayerIconSvg className="w-5 h-5" />
      ) : isVehicleRescue ? (
        <HydraulicSpreaderIconSvg className="w-5 h-5" />
      ) : (
        <HalliganIconSvg className="w-5 h-5" />
      ),
    },
  ];
  const isSprayVerb = !isDriving && !isGersa && !isUsar && (activeTool === 'HOSE' || (isHazmat && activeTool === 'HALLIGAN'));
  const actionVerb = isDriving
    ? 'SIRENA'
    : isGersa
      ? activeTool === 'HOSE'
        ? 'SONAR'
        : activeTool === 'AXE'
          ? 'CORTAR'
          : 'IZAR'
      : isUsar
        ? activeTool === 'HOSE'
          ? 'ESCANEAR'
          : activeTool === 'AXE'
            ? 'APUNTALAR'
            : 'ROMP/IZAR'
        : activeTool === 'HOSE'
          ? 'AGUA'
          : isHazmat
            ? activeTool === 'AXE'
              ? 'TAPÓN'
              : 'ROCIAR'
            : isVehicleRescue
              ? activeTool === 'AXE'
                ? 'CUÑAS'
                : 'CORTAR'
              : 'GOLPE';

  // DOCKED MODE: Dedicated handheld console pad BELOW the game canvas in Portrait mobile (0% canvas overlap)
  if (layout === 'docked') {
    return (
      <div className="w-full flex-1 bg-[#0b101b] border-t-2 border-slate-700 px-3 pt-2.5 pb-4 flex flex-col justify-between select-none touch-none z-20">
        {/* Quick Tool Switcher Bar at thumb level */}
        {onSelectTool && !isDriving && (
          <div className="grid grid-cols-3 gap-2">
            {tools.map((t) => {
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTool(t.id)}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`py-1.5 px-2 border-2 flex items-center justify-center gap-1.5 font-pixel-ui text-[10px] transition-transform active:translate-y-0.5 ${
                    active
                      ? 'bg-emerald-700 border-yellow-300 text-yellow-200 shadow-[0_3px_0_#052e16]'
                      : 'bg-[#161e2e] border-slate-600 text-slate-300 shadow-[0_3px_0_#05070b]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Gamepad Cluster: Left D-Pad + Right Arcade Buttons */}
        <div className="flex-1 flex items-center justify-between gap-2 pt-2">
          {/* Left D-Pad */}
          <div className="grid grid-cols-3 gap-1.5 w-[156px] h-[156px] shrink-0">
            <div />
            <button
              {...bindTouch('up')}
              aria-label="Apuntar arriba"
              className="w-12 h-12 bg-[#1b2436] border-2 border-slate-400 text-white active:bg-yellow-500 active:text-slate-950 flex items-center justify-center rounded-md shadow-[0_4px_0_#05070b] active:translate-y-0.5 touch-none"
            >
              <ArrowUp className="w-6 h-6" />
            </button>
            <div />
            <button
              {...bindTouch('left')}
              aria-label="Izquierda"
              className="w-12 h-12 bg-[#1b2436] border-2 border-slate-400 text-white active:bg-yellow-500 active:text-slate-950 flex items-center justify-center rounded-md shadow-[0_4px_0_#05070b] active:translate-y-0.5 touch-none"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <button
              {...bindTouch('down')}
              aria-label="Agacharse"
              className="w-12 h-12 bg-[#1b2436] border-2 border-slate-400 text-white active:bg-yellow-500 active:text-slate-950 flex items-center justify-center rounded-md shadow-[0_4px_0_#05070b] active:translate-y-0.5 touch-none"
            >
              <ArrowDown className="w-6 h-6" />
            </button>
            <button
              {...bindTouch('right')}
              aria-label="Derecha"
              className="w-12 h-12 bg-[#1b2436] border-2 border-slate-400 text-white active:bg-yellow-500 active:text-slate-950 flex items-center justify-center rounded-md shadow-[0_4px_0_#05070b] active:translate-y-0.5 touch-none"
            >
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>

          {/* Right Arcade Action Buttons (Staggered SNES style) */}
          <div className="flex items-end gap-3 shrink-0 pr-1">
            <button
              {...bindTouch('jump')}
              className="w-16 h-16 mb-1 rounded-full bg-amber-500 border-2 border-yellow-200 font-pixel-title text-[9px] text-slate-950 active:scale-95 shadow-[0_5px_0_#78350f] flex items-center justify-center touch-none"
            >
              {isDriving ? 'FRENO' : isGersa ? 'IMPULSO' : 'SALTO'}
            </button>
            <button
              {...bindTouch('action')}
              className="w-[74px] h-[74px] -mt-4 rounded-full bg-red-600 border-2 border-yellow-300 font-pixel-title text-[9px] text-white active:scale-95 shadow-[0_5px_0_#7f1d1d] flex flex-col items-center justify-center gap-1 touch-none"
            >
              {isDriving ? (
                <Megaphone className="w-6 h-6" />
              ) : isSprayVerb ? (
                <Droplets className="w-6 h-6" />
              ) : (
                <Hammer className="w-6 h-6" />
              )}
              <span>{actionVerb}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // OVERLAY MODE (Landscape mobile / Desktop): Translucent & anchored to the full outer screen edges
  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between select-none ${
        compact ? 'px-2.5 pb-2' : 'p-4 sm:p-5'
      }`}
    >
      {/* Left D-Pad Cluster — translucent so gameplay stays visible */}
      <div
        className={`pointer-events-auto grid grid-cols-3 ${
          compact ? 'gap-1 w-[124px] h-[124px]' : 'gap-1.5 w-36 h-36'
        }`}
      >
        <div />
        <button
          {...bindTouch('up')}
          aria-label="Apuntar arriba"
          className={`${
            compact ? 'w-9 h-9' : 'w-11 h-11'
          } bg-[#0f172a]/40 border border-slate-200/45 text-white/90 active:bg-yellow-400/80 active:text-slate-950 flex items-center justify-center rounded touch-none`}
        >
          <ArrowUp className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        </button>
        <div />
        <button
          {...bindTouch('left')}
          aria-label="Izquierda"
          className={`${
            compact ? 'w-9 h-9' : 'w-11 h-11'
          } bg-[#0f172a]/40 border border-slate-200/45 text-white/90 active:bg-yellow-400/80 active:text-slate-950 flex items-center justify-center rounded touch-none`}
        >
          <ArrowLeft className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        </button>
        <button
          {...bindTouch('down')}
          aria-label="Agacharse"
          className={`${
            compact ? 'w-9 h-9' : 'w-11 h-11'
          } bg-[#0f172a]/40 border border-slate-200/45 text-white/90 active:bg-yellow-400/80 active:text-slate-950 flex items-center justify-center rounded touch-none`}
        >
          <ArrowDown className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        </button>
        <button
          {...bindTouch('right')}
          aria-label="Derecha"
          className={`${
            compact ? 'w-9 h-9' : 'w-11 h-11'
          } bg-[#0f172a]/40 border border-slate-200/45 text-white/90 active:bg-yellow-400/80 active:text-slate-950 flex items-center justify-center rounded touch-none`}
        >
          <ArrowRight className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        </button>
      </div>

      {/* Right Action Buttons — translucent ghost buttons */}
      <div className={`pointer-events-auto flex items-end ${compact ? 'gap-2.5' : 'gap-3'}`}>
        <button
          {...bindTouch('jump')}
          className={`${
            compact ? 'w-12 h-12 text-[8px]' : 'w-14 h-14 text-[9px]'
          } rounded-full bg-amber-500/45 border-2 border-yellow-200/65 font-pixel-title text-white drop-shadow-[0_1px_1px_#000] active:bg-amber-400/85 active:scale-95 flex items-center justify-center touch-none`}
        >
          {isDriving ? 'FRENO' : isGersa ? 'IMPULSO' : 'SALTO'}
        </button>
        <button
          {...bindTouch('action')}
          className={`${
            compact ? 'w-14 h-14 text-[8px]' : 'w-16 h-16 text-[9px]'
          } rounded-full bg-red-600/50 border-2 border-yellow-300/70 font-pixel-title text-white drop-shadow-[0_1px_1px_#000] active:bg-red-500/85 active:scale-95 flex flex-col items-center justify-center gap-0.5 touch-none`}
        >
          {isDriving ? (
            <Megaphone className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          ) : isSprayVerb ? (
            <Droplets className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          ) : (
            <Hammer className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          )}
          <span>{actionVerb}</span>
        </button>
      </div>
    </div>
  );
};
