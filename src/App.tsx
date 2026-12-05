import { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverModal, PauseModal, StageClearModal, WorldVictoryModal } from './components/EndModals';
import { GameHud } from './components/GameHud';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { WorldMapScreen } from './components/WorldMapScreen';
import { soundFX } from './game/audio';
import { GameEngine } from './game/engine';
import { EMPTY_PAD, PadState, readGamepad } from './game/gamepad';
import { beginStage, BoardType } from './game/leaderboard';
import { MUNDO_1_LEVELS } from './game/levels';
import { RankingScreen, RankingSubmitPanel } from './components/Ranking';
import { V_HEIGHT, V_WIDTH } from './game/sprites';
import { HudSnapshot, InputState, ToolType } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    screen: 'TITLE',
    levelIndex: 0,
    levelCode: '1-1',
    levelName: 'Av. Pedro Montt',
    hp: 10,
    maxHp: 10,
    air: 100,
    maxAir: 100,
    hosePressure: 100,
    hosePressureLockout: false,
    activeTool: 'HOSE',
    kittensRescued: 0,
    kittensTotal: 0,
    civiliansRescued: 0,
    civiliansTotal: 0,
    fireRemainingPct: 100,
    score: 0,
    timeRemaining: 180,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimerPct: 0,
    isHazmat: false,
    hazmatLeaksRemaining: 0,
    hazmatLeaksTotal: 0,
    hazmatWorkersRemaining: 0,
    hazmatWorkersTotal: 0,
    isVehicleRescue: false,
    rescueVehiclesRemaining: 0,
    rescueVehiclesTotal: 0,
    isDriving: false,
    isTopDownDriving: false,
    drivingSpeedKmh: 0,
    drivingProgressPct: 0,
    drivingDistanceRemainingM: 0,
    drivingHornCooldownPct: 100,
    isGersa: false,
    gersaTargetsRescued: 0,
    gersaTargetsTotal: 0,
    gersaDepthM: 0,
    isUsar: false,
    usarVictimsRescued: 0,
    usarVictimsTotal: 0,
    usarShoredCount: 0,
    usarShoredTotal: 0,
    usarQuakeState: 'CALM',
    usarQuakeCountdown: 0,
    bossHpPct: null,
    bossName: null,
    statusBanner: null,
    stageStats: null,
  }));

  const [muted, setMuted] = useState(() => {
    try {
      const savedMute = typeof window !== 'undefined' ? window.localStorage.getItem('edb_muted') === '1' : false;
      if (savedMute) soundFX.setMuted(true);
      return savedMute;
    } catch {
      return false;
    }
  });
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  // Mutable input refs for zero-re-render 60fps loop
  const heldKeysRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    action: false,
  });
  const justPressedRef = useRef({
    jump: false,
    action: false,
    selectTool: undefined as ToolType | undefined,
  });

  // Initialize GameEngine once
  // Última herramienta activa conocida (para ciclar herramientas con LB/RB del control)
  const activeToolRef = useRef<ToolType>('HOSE');

  if (!engineRef.current) {
    engineRef.current = new GameEngine((snapshot) => {
      activeToolRef.current = snapshot.activeTool;
      setHud(snapshot);
    });
  }

  // Solo en `npm run dev`: deja el motor accesible desde la consola para depurar
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    (window as unknown as { __edbEngine?: GameEngine }).__edbEngine = engineRef.current!;
  }

  // Ranking online: pantalla abierta (null = cerrada)
  const [ranking, setRanking] = useState<{ board: BoardType; level?: string } | null>(null);
  const openRanking = useCallback((board: BoardType = 'campaign', level?: string) => setRanking({ board, level }), []);
  const closeRanking = useCallback(() => setRanking(null), []);

  // Al comenzar un intento de etapa se pide un ticket al ranking (no al reanudar desde pausa)
  const prevScreenRef = useRef(hud.screen);
  useEffect(() => {
    const prev = prevScreenRef.current;
    prevScreenRef.current = hud.screen;
    if (hud.screen === 'PLAYING' && prev !== 'PLAYING' && prev !== 'PAUSED') {
      const lvl = MUNDO_1_LEVELS[hud.levelIndex];
      if (lvl) beginStage(lvl.id);
    }
  }, [hud.screen, hud.levelIndex]);

  // Pausa automática al cambiar de pestaña/ventana o bloquear el teléfono
  useEffect(() => {
    const autoPause = () => {
      const engine = engineRef.current;
      if (engine && engine.screen === 'PLAYING') {
        engine.setScreen('PAUSED');
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') autoPause();
    };
    window.addEventListener('blur', autoPause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', autoPause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Keyboard Listeners (separated held vs edge-triggered + window blur reset)
  useEffect(() => {
    const clearAllHeld = () => {
      heldKeysRef.current = {
        left: false,
        right: false,
        up: false,
        down: false,
        jump: false,
        action: false,
      };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      const key = e.key.toLowerCase();

      if (engine.screen === 'PLAYING' || engine.screen === 'PAUSED') {
        if (e.key === 'Escape' || key === 'p') {
          e.preventDefault();
          engine.setScreen(engine.screen === 'PLAYING' ? 'PAUSED' : 'PLAYING');
          clearAllHeld();
          return;
        }
      }

      if (engine.screen !== 'PLAYING') return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        heldKeysRef.current.left = true;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        heldKeysRef.current.right = true;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        heldKeysRef.current.up = true;
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        heldKeysRef.current.down = true;
      } else if (e.key === ' ' || key === 'w' || key === 'z') {
        e.preventDefault();
        if (!heldKeysRef.current.jump) justPressedRef.current.jump = true;
        heldKeysRef.current.jump = true;
      } else if (
        key === 'x' ||
        key === 'j' ||
        key === 'k' ||
        key === 'f' ||
        e.key === 'Shift' ||
        e.key === 'Control' ||
        e.key === 'Enter'
      ) {
        e.preventDefault();
        if (!heldKeysRef.current.action) justPressedRef.current.action = true;
        heldKeysRef.current.action = true;
      } else if (key === '1' || key === 'a') {
        e.preventDefault();
        justPressedRef.current.selectTool = 'HOSE';
      } else if (key === '2' || key === 's') {
        e.preventDefault();
        justPressedRef.current.selectTool = 'AXE';
      } else if (key === '3' || key === 'd') {
        e.preventDefault();
        justPressedRef.current.selectTool = 'HALLIGAN';
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (e.key === 'ArrowLeft') heldKeysRef.current.left = false;
      else if (e.key === 'ArrowRight') heldKeysRef.current.right = false;
      else if (e.key === 'ArrowUp') heldKeysRef.current.up = false;
      else if (e.key === 'ArrowDown') heldKeysRef.current.down = false;
      else if (e.key === ' ' || key === 'w' || key === 'z') heldKeysRef.current.jump = false;
      else if (
        key === 'x' ||
        key === 'j' ||
        key === 'k' ||
        key === 'f' ||
        e.key === 'Shift' ||
        e.key === 'Control' ||
        e.key === 'Enter'
      ) {
        heldKeysRef.current.action = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllHeld);
    };
  }, []);

  // Dedicated 60fps requestAnimationFrame loop isolated from React renders
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let prevPad: PadState = EMPTY_PAD;
    const TOOL_ORDER: ToolType[] = ['HOSE', 'AXE', 'HALLIGAN'];

    // En menús y modales, el control se traduce a teclas (flechas / Enter / Escape)
    // para reutilizar la navegación por teclado que ya tiene cada pantalla.
    const sendKey = (key: string) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    };

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      const pad = readGamepad();
      const edge = (k: keyof PadState) => pad[k] && !prevPad[k];
      let padJumpEdge = false;
      let padActionEdge = false;
      let padTool: ToolType | undefined;

      if (engine && pad.connected) {
        if (engine.screen === 'PLAYING') {
          padJumpEdge = edge('jump');
          padActionEdge = (pad.action || pad.back) && !(prevPad.action || prevPad.back);
          if (edge('nextTool') || edge('prevTool')) {
            const i = TOOL_ORDER.indexOf(activeToolRef.current);
            const dir = edge('nextTool') ? 1 : -1;
            padTool = TOOL_ORDER[(i + dir + TOOL_ORDER.length) % TOOL_ORDER.length];
          }
          if (edge('start')) engine.setScreen('PAUSED');
        } else {
          if (edge('up')) sendKey('ArrowUp');
          if (edge('down')) sendKey('ArrowDown');
          if (edge('left')) sendKey('ArrowLeft');
          if (edge('right')) sendKey('ArrowRight');
          if (edge('jump') || edge('action')) sendKey('Enter');
          if (edge('back')) sendKey('Escape');
          if (edge('start')) sendKey(engine.screen === 'PAUSED' ? 'Escape' : 'Enter');
        }
      }
      // Al salir de PLAYING (pausa, fin de etapa) no arrastrar botones mantenidos
      const padActive = pad.connected && engine?.screen === 'PLAYING';
      prevPad = pad;

      const canvas = canvasRef.current;
      if (engine && canvas) {
        const input: InputState = {
          left: heldKeysRef.current.left || (padActive && pad.left),
          right: heldKeysRef.current.right || (padActive && pad.right),
          up: heldKeysRef.current.up || (padActive && pad.up),
          down: heldKeysRef.current.down || (padActive && pad.down),
          jumpHeld: heldKeysRef.current.jump || (padActive && pad.jump),
          jumpJustPressed: justPressedRef.current.jump || padJumpEdge,
          actionHeld: heldKeysRef.current.action || (padActive && (pad.action || pad.back)),
          actionJustPressed: justPressedRef.current.action || padActionEdge,
          selectTool: justPressedRef.current.selectTool ?? padTool,
        };
        justPressedRef.current.jump = false;
        justPressedRef.current.action = false;
        justPressedRef.current.selectTool = undefined;

        engine.update(rawDt, input);

        if (engine.screen === 'PLAYING' || engine.screen === 'PAUSED' || engine.screen === 'STAGE_CLEAR' || engine.screen === 'GAME_OVER' || engine.screen === 'WORLD_VICTORY') {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            engine.render(ctx, input);
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundFX.toggleMute();
    setMuted(nextMuted);
    try {
      window.localStorage.setItem('edb_muted', nextMuted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleTouchControl = useCallback(
    (key: 'left' | 'right' | 'up' | 'down' | 'jump' | 'action', pressed: boolean) => {
      if (key === 'jump' && pressed && !heldKeysRef.current.jump) {
        justPressedRef.current.jump = true;
      }
      if (key === 'action' && pressed && !heldKeysRef.current.action) {
        justPressedRef.current.action = true;
      }
      heldKeysRef.current[key] = pressed;
    },
    []
  );

  const engine = engineRef.current!;
  const isPortrait = viewport.h > viewport.w * 1.02;
  const isCompactLandscape = !isPortrait && (viewport.h < 540 || viewport.w < 920);

  return (
    <main className="relative w-screen h-[100dvh] bg-[#07090f] flex items-center justify-center overflow-hidden">
      {hud.screen === 'TITLE' && (
        <TitleScreen
          onStart={() => engine.startNewGame()}
          onContinue={() => engine.continueCampaign()}
          hasSavedProgress={engine.unlockedLevelIndex > 0}
          bestScore={Math.max(engine.bestScore, hud.score)}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenRanking={() => openRanking('campaign')}
        />
      )}

      {hud.screen === 'WORLD_MAP' && (
        <WorldMapScreen
          unlockedIndex={engine.unlockedLevelIndex}
          currentIndex={engine.levelIndex}
          score={hud.score}
          onSelectLevel={(idx) => engine.startLevel(idx)}
          onUnlockAll={() => engine.unlockAllLevels()}
          onBackToTitle={() => engine.setScreen('TITLE')}
        />
      )}

      {hud.screen !== 'TITLE' && hud.screen !== 'WORLD_MAP' && isPortrait && (
        <div className="relative w-full h-full flex flex-col justify-between bg-[#070a12]">
          {/* Top Docked HUD (outside canvas) */}
          <GameHud
            hud={hud}
            muted={muted}
            showTouchControls={showTouchControls}
            layout="docked"
            onSelectTool={(t) => engine.selectTool(t)}
            onTogglePause={() => engine.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED')}
            onToggleMute={handleToggleMute}
            onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
          />

          {/* Center 16:9 Unobstructed Game Viewport */}
          <div className="flex-1 flex items-center justify-center bg-[#04060b] px-0.5 min-h-0">
            <div className="relative w-full aspect-video max-h-full bg-black border-y-2 border-slate-700/90 shadow-[0_0_24px_rgba(0,0,0,0.9)] overflow-hidden">
              <canvas
                ref={canvasRef}
                width={V_WIDTH}
                height={V_HEIGHT}
                className="w-full h-full block pixelated"
              />
              <div className="absolute inset-0 pointer-events-none scanlines opacity-30" />

              {hud.statusBanner && (
                <div className="absolute top-2 inset-x-0 flex justify-center pointer-events-none px-2">
                  <div className="bg-[#0f172a]/90 border-2 border-yellow-300 px-3 py-1 shadow-[0_3px_0_#000]">
                    <p className="font-pixel-title text-[9px] text-yellow-300 text-center">
                      {hud.statusBanner}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Handheld Console Deck (outside canvas) */}
          {showTouchControls && hud.screen === 'PLAYING' ? (
            <TouchControls
              activeTool={hud.activeTool}
              isHazmat={hud.isHazmat}
              isVehicleRescue={hud.isVehicleRescue}
              isDriving={hud.isDriving}
              isGersa={hud.isGersa}
              isUsar={hud.isUsar}
              layout="docked"
              onSelectTool={(t) => engine.selectTool(t)}
              onControlChange={handleTouchControl}
            />
          ) : (
            <div className="w-full py-3 px-4 bg-[#0b101b] border-t-2 border-slate-700 text-center font-pixel-ui text-[10px] text-slate-400">
              Controles táctiles ocultos · Activa el ícono del mando arriba para jugar en pantalla
            </div>
          )}
        </div>
      )}

      {hud.screen !== 'TITLE' && hud.screen !== 'WORLD_MAP' && !isPortrait && (
        <div className="relative w-full h-full flex items-center justify-center bg-[#06080d]">
          {/* Isolated crisp 16:9 pixel-art canvas viewport */}
          <div className="relative w-full h-full max-w-[177.78dvh] max-h-[56.25vw] aspect-video bg-black shadow-[0_0_40px_rgba(0,0,0,0.9)] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={V_WIDTH}
              height={V_HEIGHT}
              className="w-full h-full block pixelated"
            />
            {/* Subtle CRT scanline texture (pointer-events-none) */}
            <div className="absolute inset-0 pointer-events-none scanlines opacity-35" />

            {/* 16-Bit Perimeter HUD */}
            <GameHud
              hud={hud}
              muted={muted}
              showTouchControls={showTouchControls}
              layout="overlay"
              compact={isCompactLandscape}
              onSelectTool={(t) => engine.selectTool(t)}
              onTogglePause={() => engine.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED')}
              onToggleMute={handleToggleMute}
              onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
            />
          </div>

          {/* Outer-edge Translucent Touch Controls (uses letterbox margins on wide phones) */}
          {showTouchControls && hud.screen === 'PLAYING' && (
            <TouchControls
              activeTool={hud.activeTool}
              isHazmat={hud.isHazmat}
              isVehicleRescue={hud.isVehicleRescue}
              isDriving={hud.isDriving}
              isGersa={hud.isGersa}
              isUsar={hud.isUsar}
              layout="overlay"
              compact={isCompactLandscape}
              onControlChange={handleTouchControl}
            />
          )}
        </div>
      )}

      {/* Game Modals */}
      {hud.screen === 'PAUSED' && (
        <PauseModal
          onResume={() => engine.setScreen('PLAYING')}
          onRetry={() => engine.retryLevel()}
          onWorldMap={() => engine.setScreen('WORLD_MAP')}
        />
      )}

      {hud.screen === 'STAGE_CLEAR' && (
        <StageClearModal
          hud={hud}
          onNextStage={() => engine.startLevel(hud.levelIndex + 1)}
          onWorldMap={() => engine.setScreen('WORLD_MAP')}
          rankingSlot={
            hud.stageStats && (
              <RankingSubmitPanel
                key={`${hud.stageStats.levelId}-${hud.stageStats.totalScore}`}
                levelId={hud.stageStats.levelId}
                stageScore={hud.stageStats.stageScore}
                onOpenRanking={openRanking}
              />
            )
          }
        />
      )}

      {hud.screen === 'GAME_OVER' && (
        <GameOverModal
          score={hud.score}
          onRetry={() => engine.retryLevel()}
          onBackToStation={() => engine.setScreen('WORLD_MAP')}
        />
      )}

      {hud.screen === 'WORLD_VICTORY' && (
        <WorldVictoryModal
          hud={hud}
          onPlayAgain={() => engine.startNewGame()}
          onWorldMap={() => engine.setScreen('WORLD_MAP')}
          rankingSlot={
            hud.stageStats && (
              <RankingSubmitPanel
                key={`${hud.stageStats.levelId}-${hud.stageStats.totalScore}`}
                levelId={hud.stageStats.levelId}
                stageScore={hud.stageStats.stageScore}
                onOpenRanking={openRanking}
              />
            )
          }
        />
      )}

      {ranking && (
        <RankingScreen initialBoard={ranking.board} initialLevel={ranking.level} onClose={closeRanking} />
      )}
    </main>
  );
}
