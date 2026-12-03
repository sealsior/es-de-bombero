import React from 'react';
import { Gamepad2, Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, ToolType } from '../game/types';
import {
  AxeIconSvg,
  BreachLiftIconSvg,
  CivilianIconSvg,
  CrashCarIconSvg,
  DeconSprayerIconSvg,
  DiveKnifeIconSvg,
  DiverTargetIconSvg,
  EdbPortraitSvg,
  FlameIconSvg,
  GeophoneIconSvg,
  GersaPortraitSvg,
  HalliganIconSvg,
  HazmatHazardIconSvg,
  HazmatPortraitSvg,
  HeartPixelSvg,
  HoseIconSvg,
  HydraulicSpreaderIconSvg,
  KittenIconSvg,
  LiftBagIconSvg,
  PortWorkerIconSvg,
  RescuePortraitSvg,
  RescueWedgeIconSvg,
  RubberMalletIconSvg,
  ShoringIconSvg,
  SonarIconSvg,
  UsarPortraitSvg,
  UsarVictimIconSvg,
} from './PixelIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  layout?: 'overlay' | 'docked';
  compact?: boolean;
  onSelectTool: (tool: ToolType) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  showTouchControls,
  layout = 'overlay',
  compact = false,
  onSelectTool,
  onTogglePause,
  onToggleMute,
  onToggleTouchControls,
}) => {
  const hearts = [0, 1, 2, 3, 4].map((idx) => {
    const thresholdFull = (idx + 1) * 2;
    const thresholdHalf = idx * 2 + 1;
    if (hud.hp >= thresholdFull) return 'FULL' as const;
    if (hud.hp >= thresholdHalf) return 'HALF' as const;
    return 'EMPTY' as const;
  });

  const airLow = hud.air <= 24;

  const toolItems = [
    {
      id: 'HOSE' as const,
      num: '1',
      keyLabel: 'A',
      label: hud.isGersa ? 'Sonar/Luz' : hud.isUsar ? 'Geófono/Cam' : 'Manguera',
      icon: hud.isGersa ? (
        <SonarIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isUsar ? (
        <GeophoneIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : (
        <HoseIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ),
    },
    {
      id: 'AXE' as const,
      num: '2',
      keyLabel: 'S',
      label: hud.isGersa
        ? 'Cortacables'
        : hud.isUsar
          ? 'Apuntalar'
          : hud.isHazmat
            ? 'Tapón/Mazo'
            : hud.isVehicleRescue
              ? 'Cuñas'
              : 'Hacha',
      icon: hud.isGersa ? (
        <DiveKnifeIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isUsar ? (
        <ShoringIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isHazmat ? (
        <RubberMalletIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isVehicleRescue ? (
        <RescueWedgeIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : (
        <AxeIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ),
    },
    {
      id: 'HALLIGAN' as const,
      num: '3',
      keyLabel: 'D',
      label: hud.isGersa
        ? 'Globo Izaje'
        : hud.isUsar
          ? 'Roto/Cojín'
          : hud.isHazmat
            ? 'Descontaminante'
            : hud.isVehicleRescue
              ? 'Hidráulica'
              : 'Halligan',
      icon: hud.isGersa ? (
        <LiftBagIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isUsar ? (
        <BreachLiftIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isHazmat ? (
        <DeconSprayerIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : hud.isVehicleRescue ? (
        <HydraulicSpreaderIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : (
        <HalliganIconSvg className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      ),
    },
  ];

  const usarQuakeFillPct = hud.isUsar
    ? hud.usarQuakeState === 'CALM'
      ? Math.max(0, Math.min(100, Math.round((1 - Math.min(18, hud.usarQuakeCountdown) / 18) * 100)))
      : 100
    : 0;

  // DOCKED MODE (Portrait mobile: sits completely ABOVE the 16:9 game canvas)
  if (layout === 'docked') {
    return (
      <div className="w-full bg-[#0d1320] border-b-2 border-slate-700 px-2.5 py-2 select-none shrink-0 flex flex-col gap-1.5 z-20">
        {/* Top Row: Portrait + Hearts + Stage/Score + Utility Buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 border-2 border-[#0f1219] bg-[#94a3b8] p-[1px] shadow-[0_2px_0_#05070b] shrink-0">
              <div className="w-full h-full border border-[#334155] bg-[#1e293b] overflow-hidden">
                {hud.isGersa ? (
                  <GersaPortraitSvg className="w-full h-full" />
                ) : hud.isUsar ? (
                  <UsarPortraitSvg className="w-full h-full" />
                ) : hud.isHazmat ? (
                  <HazmatPortraitSvg className="w-full h-full" />
                ) : hud.isVehicleRescue ? (
                  <RescuePortraitSvg className="w-full h-full" />
                ) : (
                  <EdbPortraitSvg className="w-full h-full" />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-0.5 bg-[#334155] border border-[#0f1219] p-[1px]">
                <div className="flex items-center gap-0.5 bg-[#2f9e44] border border-[#14532d] px-1 py-0.5">
                  {hearts.map((st, idx) => (
                    <HeartPixelSvg key={idx} state={st} className="w-3.5 h-3.5" />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 font-pixel-ui text-[10px] text-slate-100">
                <span className="text-yellow-300">{hud.levelCode}</span>
                <span>·</span>
                <span className="tabular-nums">{hud.timeRemaining}s</span>
                <span>·</span>
                <span className="tabular-nums text-amber-200">{hud.score} PTS</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onToggleTouchControls}
              title="Controles táctiles"
              className={`w-8 h-8 border-2 flex items-center justify-center cursor-pointer ${
                showTouchControls
                  ? 'bg-amber-600 border-yellow-300 text-white'
                  : 'bg-[#161b26] border-slate-400 text-slate-200'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              title={muted ? 'Activar audio' : 'Silenciar'}
              className="w-8 h-8 bg-[#161b26] border-2 border-slate-400 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onTogglePause}
              title="Pausa"
              className="w-8 h-8 bg-[#161b26] border-2 border-slate-400 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Second Row: AIRE/VEL + PRESIÓN/CLAXON + FUEGO/SUBIDA */}
        <div className="grid grid-cols-3 gap-1.5 items-center">
          {/* AIRE or VELOCIDAD */}
          <div className="relative h-4 bg-[#334155] border border-[#0f1219] p-[1px]">
            <div className="relative w-full h-full bg-[#1e293b] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  hud.isDriving ? 'bg-amber-500' : airLow ? 'bg-red-500' : 'bg-[#0ea5e9]'
                }`}
                style={{
                  width: `${
                    hud.isDriving
                      ? Math.max(0, Math.min(100, Math.round((hud.drivingSpeedKmh / 148) * 100)))
                      : Math.max(0, Math.min(100, hud.air))
                  }%`,
                }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-1.5 font-pixel-ui text-[8px] text-white drop-shadow-[1px_1px_0_#000]">
                <span>{hud.isDriving ? 'VEL' : 'AIRE'}</span>
                <span className="tabular-nums">
                  {hud.isDriving ? `${hud.drivingSpeedKmh}K` : `${hud.air}%`}
                </span>
              </div>
            </div>
          </div>

          {/* PRESIÓN / SIRENA / SONAR / RÉPLICA */}
          <div className="relative h-4 bg-[#334155] border border-[#0f1219] p-[1px]">
            <div className="relative w-full h-full bg-[#1e293b] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.isDriving
                    ? hud.drivingHornCooldownPct >= 100
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                    : hud.isUsar
                      ? hud.usarQuakeState === 'SHAKING'
                        ? 'bg-red-600 animate-pulse'
                        : hud.usarQuakeState === 'WARNING'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-emerald-500'
                      : hud.hosePressureLockout
                        ? 'bg-red-500 animate-pulse'
                        : hud.hosePressure <= 25
                          ? 'bg-amber-400'
                          : 'bg-[#06b6d4]'
                }`}
                style={{
                  width: `${
                    hud.isDriving
                      ? Math.max(0, Math.min(100, hud.drivingHornCooldownPct))
                      : hud.isUsar
                        ? usarQuakeFillPct
                        : Math.max(0, Math.min(100, hud.hosePressure))
                  }%`,
                }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-1.5 font-pixel-ui text-[8px] text-white drop-shadow-[1px_1px_0_#000]">
                <span>
                  {hud.isDriving
                    ? 'SIRENA'
                    : hud.isGersa
                      ? 'SONAR'
                      : hud.isUsar
                        ? hud.usarQuakeState === 'SHAKING'
                          ? '¡SISMO!'
                          : hud.usarQuakeState === 'WARNING'
                            ? '¡RÉPLICA!'
                            : 'RÉPLICA'
                        : hud.hosePressureLockout
                          ? 'BAJA'
                          : 'PRES'}
                </span>
                <span className="tabular-nums">
                  {hud.isDriving
                    ? hud.drivingHornCooldownPct >= 100
                      ? 'LISTA'
                      : `${hud.drivingHornCooldownPct}%`
                    : hud.isUsar
                      ? hud.usarQuakeState === 'SHAKING'
                        ? 'CUBRIR'
                        : `${hud.usarQuakeCountdown}S`
                      : `${hud.hosePressure}%`}
                </span>
              </div>
            </div>
          </div>

          {/* FUEGO or SUBIDA or RESCATE GERSA or USAR */}
          <div className="relative h-4 bg-[#475569] border border-[#0f1219] p-[1px]">
            <div className="relative w-full h-full bg-[#1e293b] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  hud.isDriving
                    ? 'bg-gradient-to-r from-emerald-500 via-amber-400 to-yellow-300'
                    : hud.isGersa
                      ? 'bg-gradient-to-r from-cyan-500 to-sky-300'
                      : hud.isUsar
                        ? 'bg-gradient-to-r from-orange-500 to-amber-300'
                        : 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-400'
                }`}
                style={{ width: `${hud.isDriving ? hud.drivingProgressPct : hud.fireRemainingPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-pixel-ui text-[8px] text-white drop-shadow-[1px_1px_0_#000] tabular-nums">
                {hud.isDriving
                  ? `META ${hud.drivingProgressPct}%`
                  : hud.isGersa || hud.isUsar
                    ? `FALTA ${hud.fireRemainingPct}%`
                    : `FUEGO ${hud.fireRemainingPct}%`}
              </span>
            </div>
          </div>
        </div>

        {/* Third Row (Compact Rescues + Combo + Boss Bar + Tool fallback if touch off) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 bg-[#0f172a] border border-slate-600 px-2 py-0.5">
            {hud.isDriving ? (
              <div className="font-pixel-ui text-[9px] text-amber-300 tabular-nums">
                CERRO · RESTA {hud.drivingDistanceRemainingM}M
              </div>
            ) : hud.isGersa ? (
              <div className="flex items-center gap-2 font-pixel-ui text-[9px] text-sky-300 tabular-nums">
                <DiverTargetIconSvg className="w-3.5 h-3.5" />
                <span>
                  RESC {hud.gersaTargetsRescued}/{hud.gersaTargetsTotal} · {hud.gersaDepthM}M
                </span>
              </div>
            ) : hud.isUsar ? (
              <div className="flex items-center gap-2 font-pixel-ui text-[9px] text-orange-300 tabular-nums">
                <UsarVictimIconSvg className="w-3.5 h-3.5" />
                <span>
                  VÍC {hud.usarVictimsRescued}/{hud.usarVictimsTotal} · PUNT {hud.usarShoredCount}/{hud.usarShoredTotal}
                </span>
              </div>
            ) : (
              <>
                {!hud.isHazmat && !hud.isVehicleRescue && (
                  <div className="flex items-center gap-1 font-pixel-ui text-[10px] text-orange-300 tabular-nums">
                    <KittenIconSvg className="w-3.5 h-3.5" />
                    <span>
                      {hud.kittensRescued}/{hud.kittensTotal}
                    </span>
                  </div>
                )}
                {hud.isVehicleRescue && (
                  <div className="flex items-center gap-1 font-pixel-ui text-[10px] text-amber-300 tabular-nums">
                    <CrashCarIconSvg className="w-3.5 h-3.5" />
                    <span>
                      {hud.rescueVehiclesTotal - hud.rescueVehiclesRemaining}/{hud.rescueVehiclesTotal}
                    </span>
                  </div>
                )}
                {hud.civiliansTotal > 0 && (
                  <div className="flex items-center gap-1 font-pixel-ui text-[10px] text-slate-200 tabular-nums">
                    <CivilianIconSvg className="w-3.5 h-3.5" />
                    <span>
                      {hud.civiliansRescued}/{hud.civiliansTotal}
                    </span>
                  </div>
                )}
                {hud.isHazmat && (
                  <div className="flex items-center gap-2 font-pixel-ui text-[9px] tabular-nums">
                    <span className="flex items-center gap-1 text-lime-300">
                      <HazmatHazardIconSvg className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                      FUG {hud.hazmatLeaksTotal - hud.hazmatLeaksRemaining}/{hud.hazmatLeaksTotal}
                    </span>
                    <span className="flex items-center gap-1 text-orange-300">
                      <PortWorkerIconSvg className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                      DESC {hud.hazmatWorkersTotal - hud.hazmatWorkersRemaining}/{hud.hazmatWorkersTotal}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          {!showTouchControls && !hud.isDriving && (
            <div className="flex items-center gap-1">
              {toolItems.map((t) => {
                const active = hud.activeTool === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onSelectTool(t.id)}
                    className={`w-8 h-7 border flex items-center justify-center cursor-pointer ${
                      active ? 'bg-emerald-700 border-yellow-300' : 'bg-[#161b26] border-slate-500'
                    }`}
                  >
                    {t.icon}
                  </button>
                );
              })}
            </div>
          )}

          {hud.comboMultiplier >= 2 && hud.comboTimerPct > 0 && (
            <div className="bg-[#0f172a] border border-yellow-300 px-2 py-0.5 font-pixel-title text-[9px] text-yellow-300 tabular-nums">
              COMBO x{hud.comboMultiplier}
            </div>
          )}

          {hud.bossHpPct !== null && hud.bossName && (
            <div className="flex-1 bg-[#1a0b09] border border-red-500 px-1.5 py-0.5">
              <div className="flex items-center justify-between font-pixel-ui text-[8px] text-orange-300">
                <span className="truncate">{hud.bossName}</span>
                <span className="tabular-nums ml-1">{hud.bossHpPct}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-900 mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-yellow-400"
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // OVERLAY MODE (Desktop & Mobile Landscape — streamlined when compact)
  return (
    <div
      className={`absolute inset-0 pointer-events-none flex flex-col justify-between select-none ${
        compact ? 'p-1.5' : 'p-2.5 sm:p-4'
      }`}
    >
      {/* Top Perimeter HUD Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster: Portrait + Hearts + Air + Rescues + Tools */}
        <div className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
          <div className={`flex items-start ${compact ? 'gap-1.5' : 'gap-2'}`}>
            {/* EDB Metallic-Beveled Framed Portrait */}
            <div
              className={`${
                compact ? 'w-9 h-9 border-2' : 'w-11 h-11 sm:w-14 sm:h-14 border-[3px]'
              } border-[#0f1219] bg-[#94a3b8] p-[2px] shadow-[0_2px_0_#05070b] shrink-0`}
            >
              <div className="w-full h-full border border-[#334155] bg-[#1e293b] overflow-hidden">
                {hud.isGersa ? (
                  <GersaPortraitSvg className="w-full h-full" />
                ) : hud.isUsar ? (
                  <UsarPortraitSvg className="w-full h-full" />
                ) : hud.isHazmat ? (
                  <HazmatPortraitSvg className="w-full h-full" />
                ) : hud.isVehicleRescue ? (
                  <RescuePortraitSvg className="w-full h-full" />
                ) : (
                  <EdbPortraitSvg className="w-full h-full" />
                )}
              </div>
            </div>

            {/* Green-Backed Hearts + AIRE/VELOCIDAD + PRESIÓN/CLAXON */}
            <div className={`flex flex-col ${compact ? 'gap-0.5' : 'gap-1.5'}`}>
              {/* 5 Hearts */}
              <div className="flex items-center gap-0.5 bg-[#334155] border-[2px] border-[#0f1219] p-[1px] shadow-[0_2px_0_#05070b]">
                <div className={`flex items-center gap-0.5 bg-[#2f9e44] border border-[#14532d] ${compact ? 'px-1 py-0' : 'px-1.5 py-0.5'}`}>
                  {hearts.map((st, idx) => (
                    <HeartPixelSvg key={idx} state={st} className={compact ? 'w-3 h-3' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  ))}
                </div>
              </div>

              {/* AIRE or VELOCIDAD Bar */}
              <div
                className={`relative ${
                  compact ? 'w-28 h-3.5' : 'w-36 sm:w-48 h-4 sm:h-[18px]'
                } bg-[#334155] border-[2px] border-[#0f1219] p-[1px] shadow-[0_2px_0_#05070b]`}
              >
                <div className="relative w-full h-full bg-[#1e293b] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.isDriving ? 'bg-amber-500' : airLow ? 'bg-red-500' : 'bg-[#0ea5e9]'
                    }`}
                    style={{
                      width: `${
                        hud.isDriving
                          ? Math.max(0, Math.min(100, Math.round((hud.drivingSpeedKmh / 148) * 100)))
                          : Math.max(0, Math.min(100, hud.air))
                      }%`,
                    }}
                  />
                  <div
                    className="absolute top-0 left-0 h-1 bg-white/30 pointer-events-none"
                    style={{
                      width: `${
                        hud.isDriving
                          ? Math.max(0, Math.min(100, Math.round((hud.drivingSpeedKmh / 148) * 100)))
                          : Math.max(0, Math.min(100, hud.air))
                      }%`,
                    }}
                  />
                  <div
                    className={`absolute inset-0 flex items-center justify-between px-1.5 font-pixel-ui ${
                      compact ? 'text-[7px]' : 'text-[9px]'
                    } text-white drop-shadow-[1px_1px_0_#000]`}
                  >
                    <span>{hud.isDriving ? 'VELOCIDAD' : 'AIRE'}</span>
                    <span className="tabular-nums">
                      {hud.isDriving ? `${hud.drivingSpeedKmh} KM/H` : `${hud.air}%`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Hose Water Pressure (PRESIÓN) / SIRENA / SONAR / RÉPLICA USAR */}
              <div
                className={`relative ${
                  compact ? 'w-28 h-3.5' : 'w-36 sm:w-48 h-4 sm:h-[18px]'
                } bg-[#334155] border-[2px] border-[#0f1219] p-[1px] shadow-[0_2px_0_#05070b]`}
              >
                <div className="relative w-full h-full bg-[#1e293b] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.isDriving
                        ? hud.drivingHornCooldownPct >= 100
                          ? 'bg-emerald-500'
                          : 'bg-amber-400'
                        : hud.isUsar
                          ? hud.usarQuakeState === 'SHAKING'
                            ? 'bg-red-600 animate-pulse'
                            : hud.usarQuakeState === 'WARNING'
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-emerald-500'
                          : hud.hosePressureLockout
                            ? 'bg-red-500 animate-pulse'
                            : hud.hosePressure <= 25
                              ? 'bg-amber-400'
                              : 'bg-[#06b6d4]'
                    }`}
                    style={{
                      width: `${
                        hud.isDriving
                          ? Math.max(0, Math.min(100, hud.drivingHornCooldownPct))
                          : hud.isUsar
                            ? usarQuakeFillPct
                            : Math.max(0, Math.min(100, hud.hosePressure))
                      }%`,
                    }}
                  />
                  <div
                    className="absolute top-0 left-0 h-1 bg-white/30 pointer-events-none"
                    style={{
                      width: `${
                        hud.isDriving
                          ? Math.max(0, Math.min(100, hud.drivingHornCooldownPct))
                          : hud.isUsar
                            ? usarQuakeFillPct
                            : Math.max(0, Math.min(100, hud.hosePressure))
                      }%`,
                    }}
                  />
                  <div
                    className={`absolute inset-0 flex items-center justify-between px-1.5 font-pixel-ui ${
                      compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
                    } text-white drop-shadow-[1px_1px_0_#000]`}
                  >
                    <span>
                      {hud.isDriving
                        ? 'SIRENA (X)'
                        : hud.isGersa
                          ? 'SONAR (X)'
                          : hud.isUsar
                            ? hud.usarQuakeState === 'SHAKING'
                              ? '¡SISMO!'
                              : hud.usarQuakeState === 'WARNING'
                                ? '¡RÉPLICA!'
                                : 'RÉPLICA'
                            : hud.hosePressureLockout
                              ? compact
                                ? 'BAJA'
                                : 'SIN PRESIÓN'
                              : 'PRESIÓN'}
                    </span>
                    <span className="tabular-nums">
                      {hud.isDriving
                        ? hud.drivingHornCooldownPct >= 100
                          ? 'LISTA'
                          : `${hud.drivingHornCooldownPct}%`
                        : hud.isUsar
                          ? hud.usarQuakeState === 'SHAKING'
                            ? 'CUBRIR'
                            : `${hud.usarQuakeCountdown}S`
                          : `${hud.hosePressure}%`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Rescues + Tool Selector Row (or Driving / GERSA / USAR Status) */}
          <div className={`flex flex-wrap items-center ${compact ? 'gap-1' : 'gap-2'}`}>
            <div
              className={`flex items-center gap-2 bg-[#0f172a]/85 border border-slate-500 ${
                compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
              } shadow-[0_2px_0_#05070b]`}
            >
              {hud.isDriving ? (
                <div className="font-pixel-ui text-amber-300 tabular-nums">
                  {hud.isTopDownDriving
                    ? `META ${hud.drivingDistanceRemainingM}M · ←→ DOBLAR · ↑ ACEL · X SIRENA`
                    : `META ${hud.drivingDistanceRemainingM}M · ↑ ACEL · ↓ FRENO · X SIRENA`}
                </div>
              ) : hud.isGersa ? (
                <div className="flex items-center gap-1.5 font-pixel-ui text-sky-300 tabular-nums">
                  <DiverTargetIconSvg className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                  <span>
                    OBJETIVOS {hud.gersaTargetsRescued}/{hud.gersaTargetsTotal} · {hud.gersaDepthM}M
                  </span>
                </div>
              ) : hud.isUsar ? (
                <div className="flex items-center gap-1.5 font-pixel-ui text-orange-300 tabular-nums">
                  <UsarVictimIconSvg className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                  <span>
                    VÍC {hud.usarVictimsRescued}/{hud.usarVictimsTotal} · PUNT {hud.usarShoredCount}/{hud.usarShoredTotal}
                  </span>
                </div>
              ) : (
                <>
                  {!hud.isHazmat && !hud.isVehicleRescue && (
                    <div className="flex items-center gap-1 font-pixel-ui text-orange-300 tabular-nums">
                      <KittenIconSvg className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
                      <span>
                        {hud.kittensRescued}/{hud.kittensTotal}
                      </span>
                    </div>
                  )}
                  {hud.isVehicleRescue && (
                    <div className="flex items-center gap-1 font-pixel-ui text-amber-300 tabular-nums">
                      <CrashCarIconSvg className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
                      <span>
                        {hud.rescueVehiclesTotal - hud.rescueVehiclesRemaining}/{hud.rescueVehiclesTotal}
                      </span>
                    </div>
                  )}
                  {hud.civiliansTotal > 0 && (
                    <div className="flex items-center gap-1 font-pixel-ui text-slate-200 tabular-nums">
                      <CivilianIconSvg className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
                      <span>
                        {hud.civiliansRescued}/{hud.civiliansTotal}
                      </span>
                    </div>
                  )}
                  {hud.isHazmat && (
                    <div className="flex items-center gap-2 font-pixel-ui tabular-nums">
                      <span className="flex items-center gap-1 text-lime-300">
                        <HazmatHazardIconSvg className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                        FUGAS {hud.hazmatLeaksTotal - hud.hazmatLeaksRemaining}/{hud.hazmatLeaksTotal}
                      </span>
                      <span className="flex items-center gap-1 text-orange-300">
                        <PortWorkerIconSvg className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                        DESC {hud.hazmatWorkersTotal - hud.hazmatWorkersRemaining}/{hud.hazmatWorkersTotal}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 3 Tool Slots (hidden while driving BOMBEROS truck) */}
            {!hud.isDriving && (
              <div className="flex items-center gap-1 pointer-events-auto">
                {toolItems.map((t) => {
                  const active = hud.activeTool === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onSelectTool(t.id)}
                      title={`${t.label} (${t.num} / ${t.keyLabel})`}
                      className={`relative ${
                        compact ? 'w-8 h-8' : 'w-10 h-10 sm:w-11 sm:h-11'
                      } border-2 flex flex-col items-center justify-center cursor-pointer transition-transform active:translate-y-0.5 ${
                        active
                          ? 'bg-emerald-700/95 border-yellow-300 shadow-[0_2px_0_#05070b] scale-105'
                          : 'bg-[#161b26]/85 border-slate-500 hover:border-slate-300'
                      }`}
                    >
                      {t.icon}
                      {!compact && (
                        <span className="absolute -bottom-1 -right-1 bg-[#0f172a] border border-slate-400 px-1 font-pixel-ui text-[8px] leading-tight text-yellow-300">
                          {t.keyLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Cluster: Fire/Climb Progress + Stage/Score + Utility Buttons */}
        <div className={`flex flex-col items-end ${compact ? 'gap-1' : 'gap-1.5'}`}>
          <div className={`flex items-center ${compact ? 'gap-1' : 'gap-2'}`}>
            <div className={`relative flex items-center ${compact ? 'pl-3' : 'pl-4'}`}>
              <FlameIconSvg
                className={`${compact ? 'w-5 h-5' : 'w-7 h-7 sm:w-8 sm:h-8'} absolute left-0 z-10 drop-shadow-[0_2px_0_#000]`}
              />
              <div className="bg-[#475569] border-[2px] border-[#0f1219] p-[2px] pl-2.5 shadow-[0_2px_0_#05070b]">
                <div className={`relative ${compact ? 'w-24 h-3.5' : 'w-28 sm:w-44 h-4'} bg-[#1e293b] border border-[#0f1219]`}>
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.isDriving
                        ? 'bg-gradient-to-r from-emerald-500 via-amber-400 to-yellow-300'
                        : hud.isGersa
                          ? 'bg-gradient-to-r from-cyan-500 to-sky-300'
                          : hud.isUsar
                            ? 'bg-gradient-to-r from-orange-500 to-amber-300'
                            : 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-400'
                    }`}
                    style={{ width: `${hud.isDriving ? hud.drivingProgressPct : hud.fireRemainingPct}%` }}
                  />
                  <span
                    className={`absolute inset-0 flex items-center justify-center font-pixel-ui ${
                      compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
                    } text-white drop-shadow-[1px_1px_0_#000] tabular-nums`}
                  >
                    {hud.isDriving
                      ? `SUBIDA ${hud.drivingProgressPct}%`
                      : hud.isGersa || hud.isUsar
                        ? `PENDIENTE ${hud.fireRemainingPct}%`
                        : `FUEGO ${hud.fireRemainingPct}%`}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                onClick={onToggleTouchControls}
                title="Controles táctiles"
                className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} border-2 flex items-center justify-center cursor-pointer ${
                  showTouchControls
                    ? 'bg-amber-600 border-yellow-300 text-white'
                    : 'bg-[#161b26]/90 border-slate-400 text-slate-200 hover:border-yellow-300'
                }`}
              >
                <Gamepad2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
              <button
                onClick={onToggleMute}
                title={muted ? 'Activar audio' : 'Silenciar'}
                className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} bg-[#161b26]/90 border-2 border-slate-400 text-slate-200 hover:border-yellow-300 flex items-center justify-center cursor-pointer`}
              >
                {muted ? (
                  <VolumeX className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                ) : (
                  <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                )}
              </button>
              <button
                onClick={onTogglePause}
                title="Pausa (Esc)"
                className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} bg-[#161b26]/90 border-2 border-slate-400 text-slate-200 hover:border-yellow-300 flex items-center justify-center cursor-pointer`}
              >
                <Pause className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 bg-[#0f172a]/85 border border-slate-500 ${
              compact ? 'px-1.5 py-0 text-[9px]' : 'px-2.5 py-0.5 text-[10px] sm:text-xs'
            } font-pixel-ui text-slate-100 shadow-[0_2px_0_#05070b]`}
          >
            <span className="text-yellow-300">{hud.levelCode}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">T {hud.timeRemaining}s</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-amber-200">PTS {hud.score}</span>
          </div>

          {hud.comboMultiplier >= 2 && hud.comboTimerPct > 0 && (
            <div className="bg-[#0f172a]/90 border-2 border-yellow-300 px-2 py-0.5 shadow-[0_2px_0_#05070b] min-w-[104px]">
              <div className="flex items-center justify-between font-pixel-title text-[9px] text-yellow-300 tabular-nums">
                <span>COMBO</span>
                <span>x{hud.comboMultiplier}</span>
              </div>
              <div className="w-full h-1 bg-slate-800 mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-[width] duration-75"
                  style={{ width: `${hud.comboTimerPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.bossHpPct !== null && hud.bossName && (
            <div className={`bg-[#1a0b09]/95 border-2 border-red-500 px-2 py-0.5 shadow-[0_2px_0_#000] ${compact ? 'min-w-[165px]' : 'min-w-[210px] sm:min-w-[260px]'}`}>
              <div className="flex items-center justify-between font-pixel-ui text-[8px] text-orange-300 mb-0.5">
                <span>{hud.bossName}</span>
                <span className="tabular-nums">{hud.bossHpPct}%</span>
              </div>
              <div className="w-full h-2 bg-slate-900 border border-red-900">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-yellow-400 transition-[width] duration-100"
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stage Intro / Status Banner */}
      {hud.statusBanner && (
        <div
          className={`self-center bg-[#0f172a]/90 border-2 border-yellow-300 ${
            compact ? 'px-3 py-1' : 'px-5 py-2'
          } shadow-[0_4px_0_#000]`}
        >
          <p className={`font-pixel-title ${compact ? 'text-[10px]' : 'text-xs sm:text-sm'} text-yellow-300 text-center`}>
            {hud.statusBanner}
          </p>
        </div>
      )}

      {/* Spacer bottom */}
      <div />
    </div>
  );
};
