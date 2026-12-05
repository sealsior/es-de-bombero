import React, { useEffect } from 'react';
import { HudSnapshot } from '../game/types';
import { EdbHelmetGroundSvg, EdbHeroFullSvg, KittenIconSvg } from './PixelIcons';

interface StageClearModalProps {
  hud: HudSnapshot;
  onNextStage: () => void;
  onWorldMap: () => void;
  /** Panel del ranking online (opcional) */
  rankingSlot?: React.ReactNode;
}

export const StageClearModal: React.FC<StageClearModalProps> = ({ hud, onNextStage, onWorldMap, rankingSlot }) => {
  const stats = hud.stageStats;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onNextStage();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onWorldMap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNextStage, onWorldMap]);

  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
      <div className="pixel-panel max-w-lg w-full p-6 text-white">
        <h2 className="font-pixel-title text-lg sm:text-2xl text-yellow-300 text-center leading-relaxed mb-2">
          ¡ETAPA SUPERADA!
        </h2>
        <div className="bg-[#0f172a] border-2 border-emerald-500 px-3 py-2 mb-5 text-center">
          <span className="font-pixel-ui text-[10px] sm:text-xs text-emerald-300 tracking-wide">
            {hud.isDriving
              ? 'RADIO EDB: "CENTRAL, CARRO BOMBA EN EL LUGAR"'
              : hud.isGersa
                ? 'RADIO GERSA: "CENTRAL, RESCATE SUBACUÁTICO COMPLETADO"'
                : hud.isUsar
                  ? 'RADIO USAR-BoCH: "CENTRAL, ESTRUCTURA MARCADA INSARAG Y VÍCTIMAS RESCATADAS"'
                  : 'RADIO EDB: "CENTRAL, EMERGENCIA CONTROLADA"'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
          {/* Celebrating EDB + Orange Kitten */}
          <div className="flex items-end gap-2 bg-[#0f172a] border-2 border-slate-500 px-4 py-3 shrink-0">
            <EdbHeroFullSvg className="w-16 h-20" />
            <KittenIconSvg className="w-10 h-10" />
          </div>

          <div className="flex-1 w-full space-y-2.5 font-pixel-ui text-xs sm:text-sm">
            {hud.isDriving ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">SUBIDA AL CERRO</span>
                  <span className="text-emerald-300 tabular-nums">COMPLETADA</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">ARRIBO DE CARRO</span>
                  <span className="text-yellow-300 tabular-nums">EN EL LUGAR</span>
                </div>
              </>
            ) : hud.isGersa ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">RESCATE SUBACUÁTICO</span>
                  <span className="text-sky-300 tabular-nums">
                    {hud.gersaTargetsRescued} / {hud.gersaTargetsTotal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">AIRE RESTANTE</span>
                  <span className="text-emerald-300 tabular-nums">{hud.air}%</span>
                </div>
              </>
            ) : hud.isUsar ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">VÍCTIMAS EXTRAÍDAS</span>
                  <span className="text-orange-300 tabular-nums">
                    {hud.usarVictimsRescued} / {hud.usarVictimsTotal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">LOSAS APUNTALADAS</span>
                  <span className="text-emerald-300 tabular-nums">
                    {hud.usarShoredCount} / {hud.usarShoredTotal}
                  </span>
                </div>
              </>
            ) : hud.isHazmat ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">DESCONTAMINADOS</span>
                  <span className="text-emerald-300 tabular-nums">
                    {hud.hazmatWorkersTotal} / {hud.hazmatWorkersTotal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">FUGAS TAPONEADAS</span>
                  <span className="text-lime-300 tabular-nums">
                    {hud.hazmatLeaksTotal} / {hud.hazmatLeaksTotal}
                  </span>
                </div>
              </>
            ) : hud.isVehicleRescue ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">ATRAPADOS RESCATADOS</span>
                  <span className="text-sky-300 tabular-nums">
                    {stats?.civiliansRescued ?? 0} / {stats?.civiliansTotal ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">VEHÍCULOS ASEGURADOS</span>
                  <span className="text-amber-300 tabular-nums">
                    {hud.rescueVehiclesTotal} / {hud.rescueVehiclesTotal}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">CIVILES RESCATADOS</span>
                  <span className="text-yellow-300 tabular-nums">
                    {stats?.civiliansRescued ?? 0} / {stats?.civiliansTotal ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">GATITOS RESCATADOS</span>
                  <span className="text-orange-300 tabular-nums">
                    {stats?.kittensRescued ?? 0} / {stats?.kittensTotal ?? 0}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-300">TIEMPO EXTRA</span>
              <span className="text-sky-300 tabular-nums">+{stats?.timeBonus ?? 0}</span>
            </div>
            <div className="border-t border-slate-600 pt-2 flex items-center justify-between font-bold">
              <span className="text-white">PUNTAJE TOTAL</span>
              <span className="text-yellow-300 tabular-nums">{stats?.totalScore ?? hud.score}</span>
            </div>
          </div>
        </div>

        {rankingSlot}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onNextStage}
            className="w-full sm:w-auto px-6 py-3 bg-red-600 border-2 border-yellow-300 font-pixel-title text-xs text-white hover:bg-red-500 cursor-pointer"
          >
            SIGUIENTE ETAPA ▶
          </button>
          <button
            onClick={onWorldMap}
            className="w-full sm:w-auto px-5 py-3 bg-slate-700 border-2 border-slate-400 font-pixel-title text-xs text-slate-100 hover:border-yellow-300 cursor-pointer"
          >
            MAPA DEL BARRIO
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  score: number;
  onRetry: () => void;
  onBackToStation: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ score, onRetry, onBackToStation }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onRetry();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToStation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onRetry, onBackToStation]);

  return (
    <div className="fixed inset-0 z-30 bg-black/88 flex items-center justify-center p-4">
      <div className="pixel-panel max-w-md w-full p-7 text-center text-white">
        <h2 className="font-pixel-title text-2xl sm:text-3xl text-red-500 tracking-wider mb-5">
          GAME OVER
        </h2>

        <div className="flex justify-center my-4">
          <EdbHelmetGroundSvg className="w-36 h-24" />
        </div>

        <p className="font-pixel-ui text-xs text-slate-300 mb-6 tabular-nums">
          PUNTAJE FINAL: <span className="text-yellow-300">{score}</span>
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={onRetry}
            className="w-full py-3 bg-red-600 border-2 border-yellow-300 font-pixel-title text-xs text-white hover:bg-red-500 cursor-pointer"
          >
            REINTENTAR
          </button>
          <button
            onClick={onBackToStation}
            className="w-full py-3 bg-slate-700 border-2 border-slate-400 font-pixel-title text-xs text-slate-100 hover:border-yellow-300 cursor-pointer"
          >
            VOLVER AL CUARTEL
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRetry: () => void;
  onWorldMap: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({ onResume, onRetry, onWorldMap }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onResume();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onResume]);

  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
      <div className="pixel-panel max-w-sm w-full p-6 text-center text-white">
        <h2 className="font-pixel-title text-lg text-yellow-300 mb-5">PAUSA</h2>
        <div className="flex flex-col gap-3">
          <button
            onClick={onResume}
            className="w-full py-3 bg-emerald-700 border-2 border-yellow-300 font-pixel-title text-xs text-white hover:bg-emerald-600 cursor-pointer"
          >
            CONTINUAR
          </button>
          <button
            onClick={onRetry}
            className="w-full py-3 bg-slate-700 border-2 border-slate-400 font-pixel-title text-xs text-white hover:border-yellow-300 cursor-pointer"
          >
            REINICIAR ETAPA
          </button>
          <button
            onClick={onWorldMap}
            className="w-full py-3 bg-slate-800 border-2 border-slate-500 font-pixel-title text-xs text-slate-200 hover:border-yellow-300 cursor-pointer"
          >
            MAPA DEL BARRIO
          </button>
        </div>
      </div>
    </div>
  );
};

interface WorldVictoryModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onWorldMap: () => void;
  rankingSlot?: React.ReactNode;
}

export const WorldVictoryModal: React.FC<WorldVictoryModalProps> = ({ hud, onPlayAgain, onWorldMap, rankingSlot }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlayAgain();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onWorldMap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayAgain, onWorldMap]);

  return (
    <div className="fixed inset-0 z-30 bg-black/85 flex items-center justify-center p-4">
      <div className="pixel-panel max-w-lg w-full p-7 text-center text-white">
        <h2 className="font-pixel-title text-lg sm:text-xl text-yellow-300 leading-relaxed mb-2">
          ¡EL ALMENDRAL A SALVO!
        </h2>
        <div className="bg-[#0f172a] border-2 border-emerald-500 px-3 py-2 mb-3">
          <span className="font-pixel-ui text-[10px] sm:text-xs text-emerald-300 tracking-wide">
            RADIO EDB: &ldquo;CENTRAL, EMERGENCIA CONTROLADA&rdquo;
          </span>
        </div>
        <p className="font-pixel-ui text-xs sm:text-sm text-slate-200 mb-5">
          CONTROLARON EL INCENDIO GENERAL EN VALPARAÍSO
        </p>

        <div className="flex items-center justify-center gap-4 bg-[#0f172a] border-2 border-slate-500 p-4 mb-5">
          <EdbHeroFullSvg className="w-20 h-24" />
          <KittenIconSvg className="w-12 h-12" />
        </div>

        <div className="font-pixel-ui text-sm text-yellow-300 mb-6 tabular-nums">
          PUNTAJE FINAL: {hud.score}
        </div>

        {rankingSlot && <div className="text-left">{rankingSlot}</div>}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={onPlayAgain}
            className="px-6 py-3 bg-red-600 border-2 border-yellow-300 font-pixel-title text-xs text-white hover:bg-red-500 cursor-pointer"
          >
            JUGAR DE NUEVO
          </button>
          <button
            onClick={onWorldMap}
            className="px-6 py-3 bg-slate-700 border-2 border-slate-400 font-pixel-title text-xs text-white hover:border-yellow-300 cursor-pointer"
          >
            VOLVER AL MAPA
          </button>
        </div>
      </div>
    </div>
  );
};
