import { soundFX } from './audio';
import { MUNDO_1_LEVELS } from './levels';
import {
  drawAgitator,
  drawBackgroundRunner,
  drawBossInferno,
  drawBuilding,
  drawCrashVehicle,
  drawTopDownDrivingScene,
  drawScorchedMark,
  drawFireEffect,
  drawFirefighter,
  drawGersaDarknessOverlay,
  drawGersaDiver,
  drawGersaHazard,
  drawGersaTarget,
  drawGersaUnderwaterBackdrop,
  drawHazmatLeak,
  drawInteriorStairs,
  drawLadderBackdrop,
  drawLadderBuildingFacade,
  drawLadderMonitoringRadar,
  drawLadderWaterJet,
  drawObstacle,
  drawOverheadWires,
  drawPickupItem,
  drawPortStructure,
  drawPortWorker,
  drawProp,
  drawRescueTarget,
  drawSpeechBubble,
  drawTelescopicLadderAndBackFirefighter,
  drawUsarAcousticPings,
  drawUsarAftershockWarning,
  drawUsarBackdrop,
  drawUsarBreachWall,
  drawUsarDustCloud,
  drawUsarK9Dog,
  drawUsarOperator,
  drawUsarRubblePile,
  drawUsarShoringSpot,
  drawValparaisoBackground,
  drawWindowGranny,
  GERSA_SEABED_Y,
  GERSA_WATERLINE_Y,
  getDeconNozzleTip,
  getHoseNozzleTip,
  GROUND_Y,
  SIDEWALK_Y,
  V_HEIGHT,
  V_WIDTH,
} from './sprites';
import {
  Agitator,
  BossState,
  CrashVehicle,
  FallingEmber,
  FireNode,
  FloatingText,
  GameScreen,
  GersaHazard,
  GersaSonarPing,
  GersaTarget,
  HazmatLeak,
  HudSnapshot,
  InputState,
  LadderCell,
  LevelDef,
  ObstacleNode,
  Particle,
  PickupItem,
  PortStructure,
  PortWorker,
  PropDef,
  RescueTarget,
  ToolType,
  TopDownProp,
  TopDownTrackPoint,
  TopDownTrafficVehicle,
  UsarAcousticPing,
  UsarBreachWall,
  UsarDustCloud,
  UsarK9Dog,
  UsarRubblePile,
  UsarShoringSpot,
  UsarTunnelZone,
  WaterDrop,
  WindowGranny,
} from './types';
import { WeatherSystem } from './weather';

const SNES_FLAME_PALETTE = [
  '#ffffff',
  '#fef9c3',
  '#fde047',
  '#facc15',
  '#fb923c',
  '#f97316',
  '#ef4444',
  '#dc2626',
  '#991b1b',
];

const SNES_EMBER_PALETTE = ['#fef9c3', '#fef08a', '#facc15', '#fb923c', '#f97316', '#dc2626'];
const AGITATOR_TAUNTS = [
  '¡Apúrate bombero culiao!',
  "¡Pasa pa' cá la manguera!",
  '¡Apaga esta wea luego!',
  '¡Suelta el pitón, gil!',
];
const GRANNY_PHRASES = ['Bombero hagan algo!', 'Tiren agua bomberos wnes'];

export class GameEngine {
  public screen: GameScreen = 'TITLE';
  public levelIndex = 0;
  public unlockedLevelIndex = 0;
  public score = 0;
  public bestScore = 0;
  /** Puntaje acumulado al iniciar el intento actual de la etapa */
  private stageStartScore = 0;

  private level: LevelDef = MUNDO_1_LEVELS[0];
  private cameraX = 0;
  private cameraY = 0;
  private time = 0;
  private stageTimeRemaining = 180;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;

  // Player state
  private px = 90;
  private py = GROUND_Y;
  private pvx = 0;
  private pvy = 0;
  private facing: 1 | -1 = 1;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private hp = 10; // 5 hearts * 2
  private maxHp = 10;
  private air = 100;
  private maxAir = 100;
  private hosePressure = 100;
  private maxHosePressure = 100;
  private hosePressureLockout = false;
  private activeTool: ToolType = 'HOSE';
  private attackTimer = 0;
  private attackDuration = 0.24;
  private attackHitDone = false;
  private invulnTimer = 0;
  private hurtTimer = 0;
  private celebrateTimer = 0;
  private animTime = 0;
  private spraying = false;
  private spraySpawnAcc = 0;
  private deconSpraying = false;
  private deconSpraySpawnAcc = 0;
  private lowAirDamageAcc = 0;
  private outOfTimeDamageAcc = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private radioDispatchTimer = 0;
  private playerSpeechText = '';
  private playerSpeechTimer = 0;
  private pendingClearScreen: 'STAGE_CLEAR' | 'WORLD_VICTORY' | null = null;

  // Level entities
  private props: PropDef[] = [];
  private fires: FireNode[] = [];
  private obstacles: ObstacleNode[] = [];
  private rescues: RescueTarget[] = [];
  private agitators: Agitator[] = [];
  private grannies: WindowGranny[] = [];
  private items: PickupItem[] = [];
  private boss: BossState | null = null;
  private portStructures: PortStructure[] = [];
  private hazmatLeaks: HazmatLeak[] = [];
  private hazmatWorkers: PortWorker[] = [];
  private crashVehicles: CrashVehicle[] = [];
  private spreadFiresSpawned = 0;
  private maxSpreadFires = 6;
  private spreadSeq = 0;
  private ladderHeight = 148;
  private ladderAimOffsetX = 0;
  private ladderCells: LadderCell[] = [];
  private ladderInitialHeat = 1;
  private drivingDistance = 0;
  private drivingTargetDistance = 2400;
  private drivingSpeed = 52;
  private drivingSteer = 0;
  private drivingHornTimer = 0;
  private drivingHornCooldown = 0;
  private drivingShoutTimer = 0;
  private drivingShoutCooldown = 0;
  private drivingBraking = false;
  private topDownTrack: TopDownTrackPoint[] = [];
  private topDownProps: TopDownProp[] = [];
  private topDownTraffic: TopDownTrafficVehicle[] = [];
  private topDownPlayerX = 0;
  private topDownPlayerY = 0;
  private topDownPlayerAngle = -Math.PI / 2;
  private topDownTotalLength = 2400;
  private gersaTargets: GersaTarget[] = [];
  private gersaHazards: GersaHazard[] = [];
  private gersaSonarPings: GersaSonarPing[] = [];
  private gersaAimAngle = 0;
  private gersaSonarCooldown = 0;
  private gersaAirBubbleAcc = 0;
  private usarRubblePiles: UsarRubblePile[] = [];
  private usarShoringSpots: UsarShoringSpot[] = [];
  private usarBreachWalls: UsarBreachWall[] = [];
  private usarTunnels: UsarTunnelZone[] = [];
  private usarDustClouds: UsarDustCloud[] = [];
  private usarAcousticPings: UsarAcousticPing[] = [];
  private usarK9: UsarK9Dog = { x: 130, y: GROUND_Y, facing: 1, animTime: 0, barkTimer: 0, targetPileId: null, calloutText: '' };
  private usarQuakeState: 'CALM' | 'WARNING' | 'SHAKING' = 'CALM';
  private usarQuakeTimer = 13;
  private usarK9BarkCooldown = 0;
  private usarGeophoneCooldown = 0;
  private usarQuakeHitCooldown = 0;
  private bgRunners: Array<{
    x: number;
    lane: number;
    facing: 1 | -1;
    speed: number;
    phase: number;
    scale: number;
    panicking: boolean;
    shirtColor: string;
  }> = [];

  // Pooled projectiles & FX
  private waterDrops: WaterDrop[] = [];
  private embers: FallingEmber[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private weather = new WeatherSystem();

  private stageStats: HudSnapshot['stageStats'] = null;
  private lastHudEmit = 0;
  private onHudUpdate: (hud: HudSnapshot) => void;

  constructor(onHudUpdate: (hud: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    // Pre-allocate object pools
    for (let i = 0; i < 140; i++) {
      this.waterDrops.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, floorY: GROUND_Y, active: false });
    }
    for (let i = 0; i < 65; i++) {
      this.embers.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 3, life: 0, maxY: GROUND_Y + 2, active: false });
    }
    for (let i = 0; i < 480; i++) {
      this.particles.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#fff',
        gravity: 0,
        kind: 'SMOKE',
        active: false,
      });
    }
    this.loadSavedProgress();
  }

  private loadSavedProgress(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const savedUnlocked = Number.parseInt(window.localStorage.getItem('edb_unlocked_level') ?? '0', 10);
      const savedBest = Number.parseInt(window.localStorage.getItem('edb_best_score') ?? '0', 10);
      const savedScore = Number.parseInt(window.localStorage.getItem('edb_campaign_score') ?? '0', 10);
      if (Number.isFinite(savedUnlocked) && savedUnlocked > 0) {
        this.unlockedLevelIndex = Math.min(MUNDO_1_LEVELS.length - 1, savedUnlocked);
      }
      if (Number.isFinite(savedBest) && savedBest > 0) {
        this.bestScore = savedBest;
      }
      if (Number.isFinite(savedScore) && savedScore > 0) {
        this.score = savedScore;
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }

  private saveProgress(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      window.localStorage.setItem('edb_unlocked_level', String(this.unlockedLevelIndex));
      window.localStorage.setItem('edb_best_score', String(this.bestScore));
      window.localStorage.setItem('edb_campaign_score', String(this.score));
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'PLAYING') {
      this.deconSpraying = false;
      soundFX.setHoseSpraying(false);
    }
    this.emitHud(true);
  }

  public continueCampaign(): void {
    this.hp = this.maxHp;
    this.levelIndex = this.unlockedLevelIndex;
    this.screen = 'WORLD_MAP';
    soundFX.unlock();
    soundFX.playSiren();
    this.emitHud(true);
  }

  public startNewGame(): void {
    this.score = 0;
    this.unlockedLevelIndex = 0;
    this.hp = this.maxHp;
    this.saveProgress();
    this.screen = 'WORLD_MAP';
    soundFX.unlock();
    soundFX.playSiren();
    this.emitHud(true);
  }

  public unlockAllLevels(): void {
    this.unlockedLevelIndex = MUNDO_1_LEVELS.length - 1;
    this.saveProgress();
    this.emitHud(true);
  }

  public startLevel(index: number): void {
    const safeIdx = Math.max(0, Math.min(MUNDO_1_LEVELS.length - 1, index));
    this.levelIndex = safeIdx;
    this.level = MUNDO_1_LEVELS[safeIdx];
    this.screen = 'PLAYING';
    this.stageStartScore = this.score;

    this.px = this.level.spawnX;
    this.py = GROUND_Y;
    this.pvx = 0;
    this.pvy = 0;
    this.facing = 1;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    // Restore at least 3 hearts if starting a new stage after game over or low health
    if (this.hp <= 0) this.hp = this.maxHp;
    else this.hp = Math.max(this.hp, 6);
    this.air = this.maxAir;
    this.hosePressure = this.maxHosePressure;
    this.hosePressureLockout = false;
    this.activeTool = 'HOSE';
    this.attackTimer = 0;
    this.invulnTimer = 0;
    this.hurtTimer = 0;
    this.celebrateTimer = 0;
    this.lowAirDamageAcc = 0;
    this.outOfTimeDamageAcc = 0;
    const isWildland = this.level.biome === 'WUI' || this.level.biome === 'FOREST';
    const isPortHazmat = this.level.biome === 'PORT_HAZMAT';
    const isVehicleRescue = this.level.biome === 'VEHICLE_RESCUE';
    const isTopDownDriving = this.level.mode === 'TOPDOWN_DRIVING';
    const isGersa = this.level.mode === 'UNDERWATER';
    const isUsar = this.level.mode === 'USAR';
    this.stageTimeRemaining =
      this.level.mode === 'LADDER'
        ? 240
        : isTopDownDriving
          ? 120
          : isGersa
            ? 320
            : isUsar
              ? 340
              : this.level.isInterior
                ? 220
                : isPortHazmat
                  ? 340
                  : isVehicleRescue
                    ? 280
                    : isWildland
                      ? 195
                      : 175;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.radioDispatchTimer = 0;
    this.playerSpeechText = '';
    this.playerSpeechTimer = 0;
    this.pendingClearScreen = null;
    this.stageStats = null;
    this.cameraX = 0;
    this.cameraY = 0;
    this.portStructures = [];
    this.hazmatLeaks = [];
    this.hazmatWorkers = [];
    this.crashVehicles = [];
    this.deconSpraying = false;
    this.deconSpraySpawnAcc = 0;
    this.spreadFiresSpawned = 0;
    this.spreadSeq = 0;
    this.maxSpreadFires = isPortHazmat || isVehicleRescue ? 7 : isWildland ? 8 : this.level.isInterior ? 5 : 6;
    this.ladderHeight = 148;
    this.ladderAimOffsetX = 0;
    this.ladderCells = [];
    this.ladderInitialHeat = 1;
    this.drivingDistance = 0;
    this.drivingTargetDistance = 2400;
    this.drivingSpeed = 52;
    this.drivingSteer = 0;
    this.drivingHornTimer = 0;
    this.drivingHornCooldown = 0;
    this.drivingShoutTimer = 0;
    this.drivingShoutCooldown = 2.4;
    this.drivingBraking = false;
    this.topDownTrack = [];
    this.topDownProps = [];
    this.topDownTraffic = [];
    this.topDownPlayerX = 0;
    this.topDownPlayerY = 0;
    this.topDownPlayerAngle = -Math.PI / 2;
    this.topDownTotalLength = 2400;
    this.gersaTargets = [];
    this.gersaHazards = [];
    this.gersaSonarPings = [];
    this.gersaAimAngle = 0;
    this.gersaSonarCooldown = 0;
    this.gersaAirBubbleAcc = 0;
    this.usarRubblePiles = [];
    this.usarShoringSpots = [];
    this.usarBreachWalls = [];
    this.usarTunnels = [];
    this.usarDustClouds = [];
    this.usarAcousticPings = [];
    this.usarK9 = { x: this.level.spawnX + 42, y: GROUND_Y, facing: 1, animTime: 0, barkTimer: 0, targetPileId: null, calloutText: '' };
    this.usarQuakeState = 'CALM';
    this.usarQuakeTimer = 13;
    this.usarK9BarkCooldown = 1.2;
    this.usarGeophoneCooldown = 0;
    this.usarQuakeHitCooldown = 0;
    this.weather.configureForLevel(safeIdx, this.level.isInterior, this.level.biome ?? 'URBAN');

    if (isTopDownDriving) {
      this.populateTopDownDrivingScene();
    } else if (isGersa) {
      this.px = this.level.spawnX;
      this.py = GERSA_WATERLINE_Y + 20;
      this.populateGersaScene();
    } else if (isUsar) {
      this.populateUsarScene();
    }

    // Initialize Dräger-style aerial ladder building window/roof grid
    if (this.level.mode === 'LADDER' && this.level.ladderBuildings) {
      const hotspots = this.level.initialLadderHotspots ?? [];
      this.level.ladderBuildings.forEach((b, bIdx) => {
        const eaveY = 82;
        const baseY = 272;
        const floorStep = (baseY - eaveY) / b.floors;
        const colMargin = 24;
        const colStep = (b.width - colMargin * 2) / b.cols;

        // Row 0 = roof dormers, Rows 1..floors = stories top-to-bottom
        for (let row = 0; row <= b.floors; row++) {
          for (let col = 0; col < b.cols; col++) {
            // Ground floor leaves columns 1 & 3 for building entrance doors
            if (row === b.floors && (col === 1 || col === 3)) continue;
            const cx = Math.round(b.x + colMargin + col * colStep + (colStep - 24) * 0.5);
            const cy =
              row === 0
                ? 52
                : Math.round(eaveY + (row - 1) * floorStep + 10);
            const spot = hotspots.find(
              (h) => h.buildingIdx === bIdx && h.col === col && h.row === row
            );
            this.ladderCells.push({
              id: `lc_${bIdx}_${row}_${col}`,
              buildingIdx: bIdx,
              col,
              row,
              x: cx,
              y: cy,
              width: row === 0 ? 22 : 24,
              height: row === 0 ? 20 : 28,
              heat: spot ? spot.heat : 0,
              maxHeat: 100,
              charred: false,
              spreadTimer: 8.5 + Math.random() * 4.0,
              smokeTimer: Math.random() * 0.25,
              hitFlash: 0,
            });
          }
        }
      });
      this.ladderInitialHeat = Math.max(
        1,
        this.ladderCells.reduce((sum, c) => sum + c.heat, 0)
      );
      this.py = 336 - this.ladderHeight;
    }

    // Populate fleeing pedestrians along sidewalk/road lanes (omit inside interior, wildland forest, HAZMAT pier & coastal highway rescue)
    if (
      this.level.isInterior ||
      this.level.biome === 'FOREST' ||
      this.level.biome === 'PORT_HAZMAT' ||
      this.level.biome === 'VEHICLE_RESCUE' ||
      this.level.mode === 'UNDERWATER' ||
      this.level.mode === 'USAR'
    ) {
      this.bgRunners = [];
    } else {
      const shirtPalette = ['#94a3b8', '#cbd5e1', '#b91c1c', '#0369a1', '#b45309', '#4d7c0f', '#7c3aed'];
      const totalRunners = 12;
      this.bgRunners = [];
      for (let i = 0; i < totalRunners; i++) {
        const span = this.level.width - 120;
        const startX = 70 + (span / totalRunners) * i + (i % 3) * 18;
        this.bgRunners.push({
          x: Math.min(this.level.width - 40, startX),
          lane: i % 2,
          facing: i % 2 === 0 ? -1 : 1,
          speed: 56 + (i % 4) * 9,
          phase: i * 0.9,
          scale: 0.94 + (i % 3) * 0.04,
          panicking: true,
          shirtColor: shirtPalette[i % shirtPalette.length],
        });
      }
    }

    this.props = this.level.props.map((p) => ({
      ...p,
      felled: false,
      fallDir: 1,
      hitFlash: 0,
    }));

    this.fires = this.level.fires.map((f) => ({
      ...f,
      extinguished: false,
      emberTimer: 1.0 + Math.random() * 1.5,
      smokeTimer: Math.random() * 0.2,
      hitFlash: 0,
      spreadTimer: this.getSpreadBaseDelay(),
      spreadCount: 0,
      ...(f.kind === 'CROWN_FIRE' || f.kind === 'TREE'
        ? {
            chopHp: f.kind === 'CROWN_FIRE' ? 4 : 3,
            maxChopHp: f.kind === 'CROWN_FIRE' ? 4 : 3,
          }
        : {}),
    }));

    this.obstacles = this.level.obstacles.map((o) => ({
      ...o,
      broken: false,
      hitFlash: 0,
    }));

    this.rescues = this.level.rescues.map((r, i) => ({
      ...r,
      rescued: false,
      calloutTimer: 0,
      animPhase: i * 1.3,
      celebratingTimer: 0,
    }));

    this.agitators = this.level.agitators.map((a, idx) => ({
      id: a.id,
      x: a.x,
      y: a.y ?? GROUND_Y,
      vx: 0,
      variant: a.variant,
      facing: -1,
      patrolMinX: a.patrolMinX,
      patrolMaxX: a.patrolMaxX,
      state: 'PATROL',
      stateTimer: 0,
      wetness: 0,
      hitFlash: 0,
      animTime: Math.random() * 5,
      grabbingHose: false,
      tauntText: AGITATOR_TAUNTS[idx % AGITATOR_TAUNTS.length],
      tauntTimer: 0,
    }));

    this.items = this.level.items.map((it, i) => ({
      ...it,
      collected: false,
      bobPhase: i * 1.1,
    }));

    if (this.level.biome === 'PORT_HAZMAT') {
      this.populatePortHazmatScene();
      for (const f of this.fires) {
        if (f.spreadTimer === undefined) f.spreadTimer = this.getSpreadBaseDelay();
        if (f.spreadCount === undefined) f.spreadCount = 0;
      }
    } else if (this.level.biome === 'VEHICLE_RESCUE') {
      this.populateVehicleRescueScene();
    }

    this.populateRandomWindowGrannies();

    if (this.level.boss) {
      const bossFloorY = this.level.boss.y ?? GROUND_Y;
      this.boss = {
        active: true,
        name: this.level.boss.name,
        x: this.level.boss.x,
        y: bossFloorY - 116,
        width: 98,
        height: 116,
        hp: this.level.boss.hp,
        maxHp: this.level.boss.hp,
        phase: 1,
        attackTimer: 2.2,
        telegraphTimer: 0,
        hitFlash: 0,
        defeated: false,
        shieldedByDebrisId: 'o_boss_shield',
      };
    } else {
      this.boss = null;
    }

    for (const d of this.waterDrops) d.active = false;
    for (const e of this.embers) e.active = false;
    for (const p of this.particles) p.active = false;
    this.floatingTexts = [];

    const bannerText =
      this.level.mode === 'LADDER'
        ? '← → MOVER ESCALA · ↑ ↓ EXTENDER · AGUA APAGAR'
        : this.level.mode === 'TOPDOWN_DRIVING'
          ? 'CURVAS DEL CERRO · ← → DOBLAR · ↑ ACEL · ↓ FRENO · X SIRENA'
          : this.level.mode === 'UNDERWATER'
            ? 'GERSA MUELLE PRAT · SONAR (1/A) · CORTACABLES (2/S) · GLOBO (3/D)'
            : this.level.mode === 'USAR'
              ? 'USAR PLAN VALPO · GEÓFONO (1/A) · PUNTALES (2/S) · ROTOMARTILLO/COJÍN (3/D)'
              : this.level.biome === 'PORT_HAZMAT'
                ? 'PUERTO VALPARAÍSO · FUEGO, TAPÓN DE FUGAS Y DESCONTAMINACIÓN'
                : this.level.biome === 'VEHICLE_RESCUE'
                  ? 'AV. ESPAÑA · CUÑAS (2/S), MANDÍBULA HIDRÁULICA (3/D) Y FUEGO'
                  : `ETAPA ${this.level.code}: ${this.level.name.toUpperCase()}`;
    this.showBanner(
      bannerText,
      this.level.mode === 'LADDER' ||
        this.level.mode === 'TOPDOWN_DRIVING' ||
        this.level.mode === 'UNDERWATER' ||
        this.level.mode === 'USAR' ||
        this.level.biome === 'PORT_HAZMAT' ||
        this.level.biome === 'VEHICLE_RESCUE'
        ? 3.8
        : 2.8
    );
    soundFX.unlock();
    soundFX.playSiren();
    this.emitHud(true);
  }

  public retryLevel(): void {
    this.hp = this.maxHp;
    this.startLevel(this.levelIndex);
  }

  public selectTool(tool: ToolType): void {
    if (this.activeTool !== tool) {
      this.activeTool = tool;
      this.deconSpraying = false;
      if (tool !== 'HOSE') {
        this.spraying = false;
        soundFX.setHoseSpraying(false);
      } else {
        soundFX.setHoseSpraying(false);
      }
      soundFX.playToolSelect();
      this.emitHud(true);
    }
  }

  private showBanner(text: string, duration = 2.2): void {
    this.statusBanner = text;
    this.statusBannerTimer = duration;
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#fef08a',
    scale = 1,
    life = 1.1
  ): void {
    this.floatingTexts.push({ x, y, vy: -24, text, color, life, maxLife: life, scale });
  }

  private getComboMultiplier(): number {
    if (this.comboCount <= 1 || this.comboTimer <= 0) return 1;
    return Math.min(5, this.comboCount);
  }

  private awardComboPoints(x: number, y: number, basePts: number): { totalPts: number; multiplier: number } {
    this.comboCount += 1;
    this.comboTimer = 6.5;
    const multiplier = Math.min(5, this.comboCount);
    const totalPts = basePts * multiplier;
    this.score += totalPts;

    if (multiplier >= 2) {
      const comboColor =
        multiplier >= 5 ? '#f43f5e' : multiplier >= 4 ? '#fb923c' : multiplier >= 3 ? '#fde047' : '#4ade80';
      this.addFloatingText(x, y - 14, `¡COMBO x${multiplier}!`, comboColor, 1.35, 1.35);
    }

    return { totalPts, multiplier };
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    kind: Particle['kind'],
    size = 3,
    life = 0.5,
    gravity = 0
  ): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.color = color;
        p.kind = kind;
        p.size = size;
        p.life = life;
        p.maxLife = life;
        p.gravity = gravity;
        p.active = true;
        return;
      }
    }
  }

  private getSupportingFloorY(footY: number): number {
    if (!this.level.isInterior) return GROUND_Y;
    for (const fy of [30, 174, 318]) {
      if (footY <= fy + 10) return fy;
    }
    return GROUND_Y;
  }

  private spawnEmber(x: number, y: number, vx: number, vy: number, maxY = GROUND_Y + 2): void {
    for (const e of this.embers) {
      if (!e.active) {
        e.x = x;
        e.y = y;
        e.vx = vx;
        e.vy = vy;
        e.radius = 3;
        e.life = 4.5;
        e.maxY = maxY;
        e.active = true;
        return;
      }
    }
  }

  private spawnWaterDrop(x: number, y: number, vx: number, vy: number, floorY = GROUND_Y): void {
    for (const d of this.waterDrops) {
      if (!d.active) {
        d.x = x;
        d.y = y;
        d.vx = vx;
        d.vy = vy;
        d.life = 0.62;
        d.maxLife = 0.62;
        d.size = 3 + Math.random() * 2;
        d.floorY = floorY;
        d.active = true;
        return;
      }
    }
  }

  public update(rawDt: number, input: InputState): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.screen !== 'PLAYING') {
      this.deconSpraying = false;
      soundFX.setHoseSpraying(false);
      return;
    }

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) {
        this.statusBanner = null;
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.radioDispatchTimer > 0) {
      this.spraying = false;
      this.deconSpraying = false;
      soundFX.setHoseSpraying(false);
      this.pvx = 0;
      if (this.celebrateTimer > 0) this.celebrateTimer -= dt;
      for (const r of this.rescues) {
        if (r.celebratingTimer > 0) r.celebratingTimer -= dt;
      }
      for (const p of this.particles) {
        if (!p.active) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
      this.weather.update(dt, 0);
      this.radioDispatchTimer -= dt;
      if (this.radioDispatchTimer <= 0 && this.pendingClearScreen) {
        this.statusBanner = null;
        this.statusBannerTimer = 0;
        this.screen = this.pendingClearScreen;
        this.pendingClearScreen = null;
        soundFX.playStageClear();
        this.emitHud(true);
      }
      return;
    }

    if (input.selectTool) {
      this.selectTool(input.selectTool);
    }

    // Timers
    this.stageTimeRemaining = Math.max(0, this.stageTimeRemaining - dt);
    if (this.stageTimeRemaining <= 0) {
      this.outOfTimeDamageAcc += dt;
      if (this.outOfTimeDamageAcc >= 2.5) {
        this.outOfTimeDamageAcc = 0;
        this.damagePlayer(1, '¡TIEMPO AGOTADO!');
      }
    } else {
      this.outOfTimeDamageAcc = 0;
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.celebrateTimer > 0) this.celebrateTimer -= dt;
    if (this.playerSpeechTimer > 0) this.playerSpeechTimer = Math.max(0, this.playerSpeechTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Air (ERA) consumption - skip in DRIVING cabs & handled directly in UNDERWATER/USAR modes
    const airDrainRate =
      this.level.mode === 'TOPDOWN_DRIVING' ||
      this.level.mode === 'UNDERWATER' ||
      this.level.mode === 'USAR'
        ? 0
        : this.level.mode === 'LADDER'
          ? 0.75
          : this.level.isInterior
            ? 2.2
            : this.level.biome === 'FOREST'
              ? 2.25
              : this.level.biome === 'WUI'
                ? 2.0
                : this.level.biome === 'PORT_HAZMAT'
                  ? 1.9
                  : 1.7;
    if (this.level.mode !== 'UNDERWATER' && this.level.mode !== 'USAR') {
      this.air = Math.max(0, this.air - airDrainRate * dt);
      soundFX.updateLowAirBeep(dt, (this.air / this.maxAir) * 100);
      if (this.air <= 0) {
        this.lowAirDamageAcc += dt;
        if (this.lowAirDamageAcc >= 2.0) {
          this.lowAirDamageAcc = 0;
          this.damagePlayer(1, '¡SIN AIRE ERA!');
        }
      } else {
        this.lowAirDamageAcc = 0;
      }
    }

    if (this.level.mode === 'TOPDOWN_DRIVING') {
      this.updateTopDownDrivingMode(dt, input);
      return;
    }

    if (this.level.mode === 'UNDERWATER') {
      this.updateGersaMode(dt, input);
      return;
    }

    if (this.level.mode === 'USAR') {
      this.updateUsarMode(dt, input);
      return;
    }

    if (this.level.mode === 'LADDER') {
      this.updateLadderMode(dt, input);
      return;
    }

    // --- PLAYER MOVEMENT, MULTI-FLOOR & STAIR PHYSICS ---
    const isCrouching = input.down && this.grounded;
    let hoseGrabbed = false;
    for (const ag of this.agitators) {
      if (ag.grabbingHose) hoseGrabbed = true;
    }

    const stairs = this.level.stairs ?? [];
    const stairYAt = (st: NonNullable<LevelDef['stairs']>[number], x: number) => {
      const denom = st.xTop - st.xBottom || 1;
      const t = Math.max(0, Math.min(1, (x - st.xBottom) / denom));
      return st.yBottom + (st.yTop - st.yBottom) * t;
    };
    const isStairUnlocked = (st: NonNullable<LevelDef['stairs']>[number]) =>
      !st.blockedByObstacleId || this.obstacles.some((o) => o.id === st.blockedByObstacleId && o.broken);

    let moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Check if EDB is on or entering an interior staircase
    let activeStair: NonNullable<LevelDef['stairs']>[number] | null = null;
    if (this.level.isInterior) {
      for (const st of stairs) {
        if (!isStairUnlocked(st)) continue;
        const minX = Math.min(st.xBottom, st.xTop);
        const maxX = Math.max(st.xBottom, st.xTop);
        const midStair =
          this.py < st.yBottom - 2 &&
          this.py > st.yTop + 2 &&
          Math.abs(this.py - stairYAt(st, this.px)) <= 18 &&
          this.px >= minX - 10 &&
          this.px <= maxX + 10;
        const atBottomEntering =
          this.grounded &&
          Math.abs(this.py - st.yBottom) <= 10 &&
          Math.abs(this.px - st.xBottom) <= 26 &&
          (input.up || (moveDir !== 0 && moveDir === Math.sign(st.xTop - st.xBottom)));
        const atTopDescending =
          this.grounded &&
          Math.abs(this.py - st.yTop) <= 10 &&
          ((Math.abs(this.px - st.xTop) <= 24 && input.down) ||
            (Math.abs(this.px - st.xTop) <= 14 && moveDir !== 0 && moveDir === Math.sign(st.xBottom - st.xTop)));

        if (midStair || atBottomEntering || atTopDescending) {
          activeStair = st;
          break;
        }
      }
    }

    if (activeStair) {
      // Allow holding UP or DOWN on stairs even without left/right pressed
      if (moveDir === 0) {
        if (input.up) moveDir = Math.sign(activeStair.xTop - activeStair.xBottom);
        else if (input.down) moveDir = Math.sign(activeStair.xBottom - activeStair.xTop);
      }
    }

    if (moveDir !== 0 && this.attackTimer <= 0) {
      this.facing = moveDir > 0 ? 1 : -1;
    }

    const baseSpeed = isCrouching && !activeStair ? 64 : hoseGrabbed ? 92 : activeStair ? 155 : 185;
    const targetVx = moveDir * baseSpeed;
    this.pvx += (targetVx - this.pvx) * Math.min(1, dt * 16);

    // Coyote time & jump buffer
    if (this.grounded) {
      this.coyoteTimer = 0.09;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (input.jumpJustPressed) {
      this.jumpBufferTimer = 0.1;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const prevY = this.py;
    let jumpedOffStair = false;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && (!isCrouching || activeStair)) {
      this.pvy = -325;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      jumpedOffStair = Boolean(activeStair);
      soundFX.playJump();
    }

    this.px += this.pvx * dt;

    if (activeStair && !jumpedOffStair) {
      this.pvy = 0;
      this.grounded = true;
      this.py = stairYAt(activeStair, this.px);
    } else {
      this.pvy += 880 * dt;
      this.py += this.pvy * dt;

      if (this.level.isInterior) {
        const floorLevels = [30, 174, 318];
        let landed = false;

        // Check landing on unlocked staircase during fall
        if (this.pvy >= 0) {
          for (const st of stairs) {
            if (!isStairUnlocked(st)) continue;
            const minX = Math.min(st.xBottom, st.xTop);
            const maxX = Math.max(st.xBottom, st.xTop);
            if (this.px >= minX - 4 && this.px <= maxX + 4) {
              const sy = stairYAt(st, this.px);
              if (prevY <= sy + 10 && this.py >= sy) {
                this.py = sy;
                this.pvy = 0;
                this.grounded = true;
                landed = true;
                break;
              }
            }
          }
        }

        if (!landed && this.pvy >= 0) {
          for (const fy of floorLevels) {
            // Skip floor landing inside stairwell opening of upper floors
            const inStairHole =
              fy < 318 &&
              stairs.some((st) => {
                if (Math.abs(st.yTop - fy) > 12) return false;
                const hMin = Math.min(st.xBottom, st.xTop);
                const hMax = Math.max(st.xBottom, st.xTop);
                return this.px > hMin + 2 && this.px < hMax - 2;
              });
            if (inStairHole) continue;

            if (prevY <= fy + 10 && this.py >= fy) {
              this.py = fy;
              this.pvy = 0;
              this.grounded = true;
              landed = true;
              break;
            }
          }
        }

        if (!landed && this.py >= GROUND_Y) {
          this.py = GROUND_Y;
          this.pvy = 0;
          this.grounded = true;
        }
      } else if (this.py >= GROUND_Y) {
        this.py = GROUND_Y;
        this.pvy = 0;
        this.grounded = true;
      }
    }

    // Clamp to level bounds (inner masonry walls for 1-5 interior) and same-floor wooden mounds
    const minBoundX = this.level.isInterior ? 34 : 28;
    const maxBoundX = this.level.isInterior ? this.level.width - 36 : this.level.width - 32;
    this.px = Math.max(minBoundX, Math.min(maxBoundX, this.px));

    for (const obs of this.obstacles) {
      if (obs.broken) continue;
      if (obs.kind === 'WOOD_MOUND' && Math.abs(this.py - (obs.y + obs.height)) < 38) {
        const halfP = 14;
        if (this.px + halfP > obs.x && this.px - halfP < obs.x + obs.width) {
          if (this.px < obs.x + obs.width / 2) {
            this.px = obs.x - halfP;
          } else {
            this.px = obs.x + obs.width + halfP;
          }
        }
      }
    }

    this.animTime += dt * (Math.abs(this.pvx) > 125 ? 1.2 : 1.0);

    // --- TOOL ACTIONS & HOSE WATER PRESSURE MANAGEMENT ---
    const isWildlandBiome = this.level.biome === 'WUI' || this.level.biome === 'FOREST';
    const wantsSpray = this.activeTool === 'HOSE' && input.actionHeld && this.hurtTimer <= 0;

    if (this.activeTool === 'HOSE') {
      this.deconSpraying = false;
      if (wantsSpray && !this.hosePressureLockout && this.hosePressure > 0) {
        this.spraying = true;
        const pressureDrain = isWildlandBiome ? 27 : 23;
        this.hosePressure = Math.max(0, this.hosePressure - pressureDrain * dt);
        if (this.hosePressure <= 0) {
          this.hosePressure = 0;
          this.hosePressureLockout = true;
          this.spraying = false;
          soundFX.setHoseSpraying(false);
          soundFX.playMetalImpact();
          this.addFloatingText(this.px, this.py - 58, '¡BAJA DE PRESIÓN!', '#38bdf8');
          this.showBanner('¡BAJA DE PRESIÓN EN LA LÍNEA! ESPERA REPRESURIZACIÓN', 2.2);
        }
      } else {
        this.spraying = false;
        if (wantsSpray && this.hosePressureLockout && input.actionJustPressed) {
          this.addFloatingText(this.px, this.py - 54, '¡SIN PRESIÓN!', '#fb923c');
        }
      }

      soundFX.setHoseSpraying(this.spraying);
      if (this.spraying) {
        this.spraySpawnAcc += dt;
        const aimUp = input.up;
        const currentAnim = this.getPlayerAnim(isCrouching);
        const nozzle = getHoseNozzleTip(this.px, this.py, {
          facing: this.facing,
          anim: currentAnim,
          animTime: this.animTime,
          aimUp,
          spraying: this.spraying,
        });
        const dropFloorY = this.getSupportingFloorY(this.py);
        while (this.spraySpawnAcc >= 0.016) {
          this.spraySpawnAcc -= 0.016;
          const speed = 420 + Math.random() * 45;
          const angle = aimUp ? -0.66 : -0.02;
          const cos = Math.cos(angle) * this.facing;
          const sin = Math.sin(angle);
          this.spawnWaterDrop(
            nozzle.x,
            nozzle.y,
            cos * speed + (Math.random() - 0.5) * 18,
            sin * speed + (Math.random() - 0.5) * 16,
            dropFloorY
          );
        }
      }
    } else {
      this.spraying = false;

      if (this.level.biome === 'PORT_HAZMAT' && this.activeTool === 'HALLIGAN') {
        this.deconSpraying = input.actionHeld && this.hurtTimer <= 0;
        soundFX.setHoseSpraying(this.deconSpraying);
        if (this.deconSpraying) {
          this.deconSpraySpawnAcc += dt;
          const currentAnim = this.getPlayerAnim(isCrouching);
          const tip = getDeconNozzleTip(this.px, this.py, {
            facing: this.facing,
            anim: currentAnim,
            animTime: this.animTime,
            spraying: false,
          });
          while (this.deconSpraySpawnAcc >= 0.025) {
            this.deconSpraySpawnAcc -= 0.025;
            const col =
              Math.random() < 0.45
                ? '#34d399'
                : Math.random() < 0.75
                  ? '#a7f3d0'
                  : '#ffffff';
            this.spawnParticle(
              tip.x,
              tip.y + (Math.random() - 0.5) * 4,
              this.facing * (195 + Math.random() * 85),
              (Math.random() - 0.5) * 48,
              col,
              'SPLASH',
              Math.random() > 0.5 ? 3 : 2,
              0.38,
              30
            );
          }
        }
      } else {
        this.deconSpraying = false;
        soundFX.setHoseSpraying(false);

        if (input.actionJustPressed && this.attackTimer <= 0) {
          this.attackDuration = this.activeTool === 'AXE' ? 0.22 : 0.28;
          this.attackTimer = this.attackDuration;
          this.attackHitDone = false;
          if (this.activeTool === 'AXE') {
            soundFX.playAxeSwing();
          } else {
            soundFX.playHalliganSwing();
          }
        }

        if (this.attackTimer > 0) {
          this.attackTimer -= dt;
          const progress = 1 - this.attackTimer / this.attackDuration;
          if (!this.attackHitDone && progress >= 0.35) {
            this.attackHitDone = true;
            this.performMeleeHit();
          }
        }
      }
    }

    // Recover hose pressure whenever not actively spraying
    if (!this.spraying) {
      const recoveryRate = this.hosePressureLockout ? 19 : 38;
      this.hosePressure = Math.min(this.maxHosePressure, this.hosePressure + recoveryRate * dt);
      if (this.hosePressureLockout && this.hosePressure >= 48) {
        this.hosePressureLockout = false;
        this.addFloatingText(this.px, this.py - 54, '¡PRESIÓN LISTA!', '#7dd3fc');
      }
    }

    // --- UPDATE WATER DROPS ---
    for (const d of this.waterDrops) {
      if (!d.active) continue;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 170 * dt;
      d.life -= dt;

      if (d.life <= 0 || d.y >= d.floorY + 2) {
        if (d.y >= d.floorY + 2) {
          this.spawnParticle(d.x, d.floorY, (Math.random() - 0.5) * 40, -25 - Math.random() * 25, '#bae6fd', 'SPLASH', 2, 0.25, 160);
        }
        d.active = false;
        continue;
      }

      // Check hitting fires
      let hitSomething = false;
      for (const f of this.fires) {
        if (f.extinguished) continue;
        if (d.x >= f.x - 6 && d.x <= f.x + f.width + 6 && d.y >= f.y - 6 && d.y <= f.y + f.height + 6) {
          f.hp -= 1.85;
          f.hitFlash = 0.08;
          hitSomething = true;
          if (this.level.biome === 'VEHICLE_RESCUE') {
            for (const v of this.crashVehicles) {
              if (v.fireId === f.id || (d.x >= v.x - 10 && d.x <= v.x + v.width + 10)) {
                v.heatTimer = Math.max(0, v.heatTimer - 1.8);
              }
            }
          }
          this.spawnParticle(d.x, d.y, (Math.random() - 0.5) * 35, -35 - Math.random() * 35, '#e2e8f0', 'SMOKE', 4, 0.45, -15);
          if (Math.random() < 0.45) {
            const sparkCol = SNES_EMBER_PALETTE[Math.floor(Math.random() * 4)];
            this.spawnParticle(
              d.x,
              d.y,
              (Math.random() - 0.5) * 95,
              -45 - Math.random() * 55,
              sparkCol,
              'SPARK',
              2,
              0.38,
              140
            );
          }
          if (f.hp <= 0) {
            this.extinguishFire(f);
          }
          break;
        }
      }

      if (hitSomething) {
        d.active = false;
        continue;
      }

      // Check hitting embers mid-air
      for (const e of this.embers) {
        if (!e.active) continue;
        if (Math.hypot(d.x - e.x, d.y - e.y) < 10) {
          e.active = false;
          this.spawnParticle(e.x, e.y, 0, -20, '#cbd5e1', 'SMOKE', 3, 0.3, -10);
          d.active = false;
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Check hitting HAZMAT chemical leaks (water mist suppresses toxic gas cloud briefly, but rubber plug seals it)
      if (this.level.biome === 'PORT_HAZMAT') {
        for (const leak of this.hazmatLeaks) {
          if (leak.sealed) continue;
          const cloudReachX = leak.x + leak.direction * 18;
          if (Math.abs(d.x - cloudReachX) < 30 && Math.abs(d.y - leak.y) < 32) {
            if (leak.kind === 'GAS_LEAK') {
              const wasSuppressed = leak.vaporSuppressedTimer > 0.2;
              leak.vaporSuppressedTimer = 4.5;
              if (!wasSuppressed) {
                this.addFloatingText(leak.x, leak.y - 26, '¡NUBE ABATIDA! USA TAPÓN (2/S)', '#7dd3fc', 0.9, 1.0);
              }
            }
            this.spawnParticle(d.x, d.y, (Math.random() - 0.5) * 40, -25 - Math.random() * 25, '#bae6fd', 'SPLASH', 3, 0.28, 120);
            d.active = false;
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) continue;
      }

      // Check hitting agitators (non-lethal soaking & pushback!)
      for (const ag of this.agitators) {
        if (ag.state === 'FLEEING') continue;
        if (Math.abs(d.x - ag.x) < 16 && d.y >= ag.y - 58 && d.y <= ag.y) {
          ag.wetness = Math.min(1.8, ag.wetness + 0.11);
          ag.x += this.facing * 2.5;
          ag.grabbingHose = false;
          if (ag.wetness >= 0.55 && ag.state !== 'SOAKED') {
            ag.state = 'SOAKED';
            ag.stateTimer = 1.05;
            soundFX.playAgitatorPush();
            this.addFloatingText(ag.x, ag.y - 62, '¡EMPAPADO!', '#7dd3fc');
          }
          if (ag.wetness >= 1.6) {
            ag.state = 'FLEEING';
            ag.stateTimer = 4.0;
            this.score += 50;
            this.addFloatingText(ag.x, ag.y - 70, '+50', '#bae6fd');
          }
          d.active = false;
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Check hitting Window Grannies (spraying enough water forces her back inside!)
      for (const g of this.grannies) {
        if (g.state !== 'PEEKING') continue;
        if (
          d.x >= g.x - 12 &&
          d.x <= g.x + g.width + 12 &&
          d.y >= g.y - 12 &&
          d.y <= g.y + g.height + 16
        ) {
          g.wetness = Math.min(g.maxWetness, g.wetness + 0.085);
          g.hitFlash = 0.08;
          this.spawnParticle(
            d.x,
            d.y,
            (Math.random() - 0.5) * 48,
            -28 - Math.random() * 28,
            '#bae6fd',
            'SPLASH',
            2,
            0.28,
            160
          );
          if (g.wetness >= g.maxWetness) {
            this.forceGrannyInside(g);
          }
          d.active = false;
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Check hitting Boss Inferno Core
      if (this.boss && this.boss.active && !this.boss.defeated) {
        const shieldObs = this.obstacles.find((o) => o.id === this.boss?.shieldedByDebrisId);
        const shielded = shieldObs && !shieldObs.broken;
        if (
          d.x >= this.boss.x - 4 &&
          d.x <= this.boss.x + this.boss.width + 4 &&
          d.y >= this.boss.y - 8 &&
          d.y <= this.boss.y + this.boss.height
        ) {
          if (shielded) {
            this.spawnParticle(d.x, d.y, -40, -25, '#94a3b8', 'SMOKE', 3, 0.3);
          } else {
            this.boss.hp -= 1.65;
            this.boss.hitFlash = 0.06;
            this.spawnParticle(d.x, d.y, -25 + Math.random() * 50, -40, '#e2e8f0', 'SMOKE', 4, 0.4, -15);
            if (this.boss.hp <= 0) {
              this.defeatBoss();
            }
          }
          d.active = false;
        }
      }
    }

    // --- UPDATE FIRES & EMBERS (Abundant dense smoke for indoor structure fires!) ---
    for (const f of this.fires) {
      if (f.extinguished) continue;
      if (f.hitFlash > 0) f.hitFlash -= dt;

      f.smokeTimer -= dt;
      if (f.smokeTimer <= 0) {
        f.smokeTimer = this.level.isInterior ? 0.065 + Math.random() * 0.08 : 0.14 + Math.random() * 0.18;
        const count = this.level.isInterior ? 2 : 1;
        for (let s = 0; s < count; s++) {
          const smokeCol = this.level.isInterior
            ? Math.random() > 0.42
              ? '#334155'
              : Math.random() > 0.5
                ? '#475569'
                : '#1e293b'
            : Math.random() > 0.4
              ? '#475569'
              : '#64748b';
          this.spawnParticle(
            f.x + Math.random() * f.width,
            f.y + 4,
            (Math.random() - 0.5) * 26,
            -36 - Math.random() * 26,
            smokeCol,
            'SMOKE',
            this.level.isInterior ? 11 + Math.floor(Math.random() * 6) : 10,
            this.level.isInterior ? 1.55 : 1.2,
            -10
          );
        }
      }

      // Drop burning embers & emit 16-bit SNES flame tongues / rising ember motes if within camera range
      if (Math.abs(f.x - this.px) < 520) {
        const intensity = Math.max(0.25, f.hp / f.maxHp);

        // Rising randomized SNES flame particles
        if (Math.random() < Math.min(0.7, dt * 19) * (0.45 + 0.55 * intensity)) {
          const flameCol = SNES_FLAME_PALETTE[Math.floor(Math.random() * 5)];
          this.spawnParticle(
            f.x + 4 + Math.random() * Math.max(6, f.width - 8),
            f.y + f.height * (0.25 + Math.random() * 0.55),
            (Math.random() - 0.5) * 28,
            -42 - Math.random() * 46,
            flameCol,
            'FLAME',
            3 + Math.floor(Math.random() * 3),
            0.26 + Math.random() * 0.24,
            -32
          );
        }

        // Rising glowing ember sparks
        if (Math.random() < Math.min(0.75, dt * 22)) {
          const emberCol = SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)];
          this.spawnParticle(
            f.x + Math.random() * f.width,
            f.y + Math.random() * (f.height * 0.65),
            (Math.random() - 0.5) * 44,
            -26 - Math.random() * 44,
            emberCol,
            'SPARK',
            Math.random() > 0.65 ? 3 : 2,
            0.55 + Math.random() * 0.65,
            -16
          );
        }

        f.emberTimer -= dt;
        if (f.emberTimer <= 0) {
          f.emberTimer = f.emberInterval + Math.random() * 0.55;
          const fireFloorY = this.getSupportingFloorY(f.y + f.height);
          this.spawnEmber(
            f.x + Math.random() * f.width,
            f.y + 8,
            (Math.random() - 0.5) * 64,
            56 + Math.random() * 48,
            fireFloorY + 2
          );
        }
      }

      // Fire contact damage across ALL scenes whenever firefighter overlaps active flames
      const playerLeft = this.px - 10;
      const playerRight = this.px + 10;
      const playerTop = isCrouching ? this.py - 36 : this.py - 52;
      const playerBottom = this.py;
      const fireLeft = f.x + 5;
      const fireRight = f.x + f.width - 5;
      const fireTop = f.y + 6;
      const fireBottom = f.y + f.height;
      if (
        playerRight > fireLeft &&
        playerLeft < fireRight &&
        playerBottom > fireTop &&
        playerTop < fireBottom
      ) {
        this.damagePlayer(1, '¡QUEMADURA!');
      }
    }

    for (const p of this.props) {
      if ((p.hitFlash ?? 0) > 0) {
        p.hitFlash = Math.max(0, (p.hitFlash ?? 0) - dt);
      }
    }

    this.updateFirePropagation(dt);

    // Extra drifting interior ceiling smoke plumes & rising hot cinders
    if (this.level.isInterior) {
      const currentFloorY = this.getSupportingFloorY(this.py);
      if (Math.random() < 0.45) {
        this.spawnParticle(
          this.cameraX + Math.random() * V_WIDTH,
          currentFloorY - 96 - Math.random() * 22,
          -14 + (Math.random() - 0.5) * 18,
          -10 - Math.random() * 14,
          Math.random() > 0.5 ? '#1e293b' : '#334155',
          'SMOKE',
          12 + Math.floor(Math.random() * 6),
          1.45,
          -4
        );
      }
      if (Math.random() < 0.35) {
        this.spawnParticle(
          this.cameraX + Math.random() * V_WIDTH,
          currentFloorY - 8 - Math.random() * 55,
          (Math.random() - 0.5) * 24,
          -28 - Math.random() * 26,
          SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)],
          'SPARK',
          Math.random() > 0.7 ? 3 : 2,
          0.95,
          -10
        );
      }
      if (this.boss && !this.boss.defeated) {
        if (Math.random() < 0.35) {
          this.spawnParticle(
            this.boss.x + Math.random() * this.boss.width,
            this.boss.y + 12,
            (Math.random() - 0.5) * 32,
            -44 - Math.random() * 28,
            '#334155',
            'SMOKE',
            14,
            1.4,
            -12
          );
        }
        if (Math.random() < 0.55) {
          this.spawnParticle(
            this.boss.x + Math.random() * this.boss.width,
            this.boss.y + Math.random() * (this.boss.height * 0.7),
            (Math.random() - 0.5) * 46,
            -50 - Math.random() * 45,
            SNES_FLAME_PALETTE[Math.floor(Math.random() * 5)],
            'FLAME',
            3 + Math.floor(Math.random() * 3),
            0.35 + Math.random() * 0.25,
            -28
          );
        }
        if (Math.random() < 0.45) {
          this.spawnParticle(
            this.boss.x + Math.random() * this.boss.width,
            this.boss.y + Math.random() * this.boss.height,
            (Math.random() - 0.5) * 70,
            -35 - Math.random() * 48,
            SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)],
            'SPARK',
            Math.random() > 0.5 ? 3 : 2,
            0.85,
            -14
          );
        }
      }
    }

    // Update falling embers
    for (const e of this.embers) {
      if (!e.active) continue;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 80 * dt;
      e.life -= dt;
      if (Math.random() < 0.35) {
        this.spawnParticle(e.x, e.y, 0, -14, '#fb923c', 'FLAME', 3, 0.22);
      }
      if (e.life <= 0 || e.y >= e.maxY) {
        this.spawnParticle(e.x, e.maxY - 2, (Math.random() - 0.5) * 42, -36, '#facc15', 'SPARK', 3, 0.28, 180);
        e.active = false;
        continue;
      }
      // Hit player?
      const playerTop = isCrouching ? this.py - 40 : this.py - 56;
      if (Math.abs(e.x - this.px) < 14 && e.y >= playerTop && e.y <= this.py) {
        e.active = false;
        this.damagePlayer(1, '¡BRASA!');
      }
    }

    // --- UPDATE BACKGROUND FLEEING CIVILIANS ---
    for (const r of this.bgRunners) {
      r.phase += dt;
      let nearestFireX: number | null = null;
      let nearestDist = 340;
      for (const f of this.fires) {
        if (f.extinguished) continue;
        const fx = f.x + f.width / 2;
        const d = Math.abs(r.x - fx);
        if (d < nearestDist) {
          nearestDist = d;
          nearestFireX = fx;
        }
      }
      if (nearestFireX !== null) {
        r.panicking = true;
        r.facing = r.x >= nearestFireX ? 1 : -1;
        r.x += r.facing * r.speed * 1.45 * dt;
      } else {
        r.panicking = false;
        r.x += r.facing * r.speed * 0.65 * dt;
      }
      if (r.x < 16) {
        r.x = this.level.width - 24;
      } else if (r.x > this.level.width - 16) {
        r.x = 24;
      }
    }

    // --- UPDATE OBSTACLES (Emit flames & smoke from BURNING_BRANCHES + contact burn damage) ---
    for (const obs of this.obstacles) {
      if (obs.hitFlash > 0) obs.hitFlash -= dt;
      if (!obs.broken && obs.kind === 'BURNING_BRANCHES') {
        // Stepping straight into burning brush deals burn damage (safe from normal axe range)
        if (
          Math.abs(this.px - (obs.x + obs.width / 2)) < obs.width * 0.34 &&
          this.py > obs.y + 4 &&
          this.py <= obs.y + obs.height + 10
        ) {
          this.damagePlayer(1, '¡QUEMADURA!');
        }

        if (Math.abs(obs.x - this.px) < 420) {
          if (Math.random() < Math.min(0.65, dt * 14)) {
            const sparkCol = SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)];
            this.spawnParticle(
              obs.x + 6 + Math.random() * (obs.width - 12),
              obs.y + 8 + Math.random() * 18,
              (Math.random() - 0.5) * 32,
              -28 - Math.random() * 34,
              sparkCol,
              Math.random() > 0.45 ? 'FLAME' : 'SPARK',
              3,
              0.35 + Math.random() * 0.25,
              -20
            );
          }
          if (Math.random() < Math.min(0.35, dt * 7)) {
            this.spawnParticle(
              obs.x + Math.random() * obs.width,
              obs.y + 4,
              (Math.random() - 0.5) * 20,
              -30 - Math.random() * 20,
              '#475569',
              'SMOKE',
              8,
              0.95,
              -10
            );
          }
        }
      }
    }

    // --- UPDATE AGITATORS (+50% faster / more aggressive in WUI & Forest) ---
    const agDiffMult = isWildlandBiome ? 1.28 : 1.08;
    for (const ag of this.agitators) {
      if (ag.hitFlash > 0) ag.hitFlash -= dt;
      if (ag.tauntTimer > 0) ag.tauntTimer = Math.max(0, ag.tauntTimer - dt);
      ag.animTime += dt;
      ag.wetness = Math.max(0, ag.wetness - dt * (isWildlandBiome ? 0.24 : 0.18));

      if (ag.state === 'FLEEING') {
        ag.facing = ag.x < this.px ? -1 : 1;
        ag.x += ag.facing * 95 * dt;
        ag.tauntTimer = 0;
        continue;
      }

      if (ag.state === 'SOAKED') {
        ag.stateTimer -= dt;
        ag.tauntTimer = 0;
        if (ag.stateTimer <= 0) {
          ag.state = 'PATROL';
        }
        continue;
      }

      const distToPlayer = Math.abs(this.px - ag.x);
      ag.grabbingHose = false;

      if (ag.state === 'WINDUP') {
        ag.stateTimer -= dt;
        if (ag.stateTimer <= 0) {
          ag.state = 'ATTACK';
          ag.stateTimer = 0.22;
          if (distToPlayer < 38 && Math.abs(this.py - ag.y) < 30) {
            this.damagePlayer(1, '¡GOLPE!');
          }
        }
        continue;
      }

      if (ag.state === 'ATTACK') {
        ag.stateTimer -= dt;
        if (ag.stateTimer <= 0) {
          ag.state = 'CHASE';
        }
        continue;
      }

      if (distToPlayer < 290 && Math.abs(this.py - ag.y) < 42) {
        ag.state = 'CHASE';
        ag.facing = this.px > ag.x ? 1 : -1;
        if (distToPlayer < 165 && ag.tauntTimer <= 0) {
          ag.tauntText =
            Math.random() < 0.5 ? '¡Apúrate bombero culiao!' : "¡Pasa pa' cá la manguera!";
          ag.tauntTimer = 2.6;
        }
        if (distToPlayer < 30 && Math.abs(this.py - ag.y) < 28) {
          ag.state = 'WINDUP';
          ag.stateTimer = isWildlandBiome ? 0.22 : 0.26;
          if (ag.tauntTimer <= 0.4) {
            ag.tauntText = '¡Apúrate bombero culiao!';
            ag.tauntTimer = 2.4;
          }
        } else {
          if (distToPlayer < 56 && Math.sign(this.px - ag.x) === this.facing) {
            ag.grabbingHose = true;
            if (ag.tauntTimer <= 0.4) {
              ag.tauntText = "¡Pasa pa' cá la manguera!";
              ag.tauntTimer = 2.5;
            }
          }
          ag.x += ag.facing * 94 * agDiffMult * dt;
        }
      } else {
        ag.state = 'PATROL';
        ag.x += ag.facing * 58 * agDiffMult * dt;
        if (ag.x <= ag.patrolMinX) {
          ag.x = ag.patrolMinX;
          ag.facing = 1;
        } else if (ag.x >= ag.patrolMaxX) {
          ag.x = ag.patrolMaxX;
          ag.facing = -1;
        }
      }
    }

    // --- UPDATE PORT HAZMAT LEAKS, SPILLS & OVERPACK DRUMS ---
    if (this.level.biome === 'PORT_HAZMAT') {
      this.updateHazmatEntities(dt);
    }

    // --- UPDATE VEHICLE RESCUE CRASHED VEHICLES & OVERHEAT ---
    if (this.level.biome === 'VEHICLE_RESCUE') {
      this.updateVehicleRescueEntities(dt);
    }

    // --- UPDATE RANDOM WINDOW GRANNIES ---
    this.updateWindowGrannies(dt);

    // --- UPDATE BOSS (LEVEL 1-8) ---
    if (this.boss && this.boss.active && !this.boss.defeated) {
      if (this.boss.hitFlash > 0) this.boss.hitFlash -= dt;
      const hpRatio = this.boss.hp / this.boss.maxHp;
      this.boss.phase = hpRatio > 0.6 ? 1 : hpRatio > 0.3 ? 2 : 3;
      const bossFloorY = this.boss.y + this.boss.height;

      // Direct contact with Boss inferno hurts player
      const pTop = isCrouching ? this.py - 36 : this.py - 52;
      if (
        this.px + 10 > this.boss.x + 6 &&
        this.px - 10 < this.boss.x + this.boss.width - 6 &&
        this.py > this.boss.y + 8 &&
        pTop < bossFloorY
      ) {
        this.damagePlayer(1, '¡LLAMARADA!');
      }

      if (this.boss.telegraphTimer > 0) {
        this.boss.telegraphTimer -= dt;
        if (this.boss.telegraphTimer <= 0) {
          // Unleash ember volley along Boss floor level toward player!
          const count = this.boss.phase + 3;
          for (let i = 0; i < count; i++) {
            this.spawnEmber(
              this.boss.x + 10,
              this.boss.y + 18 + i * 14,
              -90 - i * 32 - Math.random() * 25,
              -72 - Math.random() * 48,
              bossFloorY + 2
            );
          }
          soundFX.playExtinguish();
          this.boss.attackTimer = this.boss.phase === 3 ? 1.35 : this.boss.phase === 2 ? 1.7 : 2.05;
        }
      } else {
        this.boss.attackTimer -= dt;
        if (this.boss.attackTimer <= 0 && Math.abs(this.px - this.boss.x) < 460 && Math.abs(this.py - bossFloorY) < 68) {
          this.boss.telegraphTimer = 0.5;
        }
      }
    }

    // --- UPDATE RESCUES ---
    for (const r of this.rescues) {
      if (r.rescued) {
        if (r.celebratingTimer > 0) r.celebratingTimer -= dt;
        continue;
      }

      const lockedObs = r.lockedByObstacleId
        ? this.obstacles.find((o) => o.id === r.lockedByObstacleId && !o.broken)
        : undefined;
      const blockingFire = r.blockedByFireId
        ? this.fires.find((f) => f.id === r.blockedByFireId && !f.extinguished)
        : undefined;

      if (lockedObs || blockingFire) continue;

      // Auto-rescue window civilian when fire cleared & player nearby, or touch street/floor rescue target
      const distX = Math.abs(this.px - r.x);
      const distY = Math.abs(this.py - r.y);
      if (!this.level.isInterior && r.y < SIDEWALK_Y - 20) {
        if (distX < 180) {
          this.completeRescue(r);
        }
      } else if (distX < 28 && distY < 42) {
        this.completeRescue(r);
      }
    }

    // --- UPDATE PICKUPS ---
    for (const it of this.items) {
      if (it.collected) continue;
      const isHiddenInside = Boolean(
        it.lockedByObstacleId && this.obstacles.some((o) => o.id === it.lockedByObstacleId && !o.broken)
      );
      if (isHiddenInside) continue;
      if (Math.abs(this.px - it.x) < 20 && Math.abs(this.py - it.y) < 34) {
        it.collected = true;
        if (it.kind === 'AIR_BOTTLE') {
          this.air = Math.min(this.maxAir, this.air + 45);
          soundFX.playPickup(true);
          this.addFloatingText(it.x, it.y - 24, '+45% AIRE', '#38bdf8');
        } else {
          const heal = it.kind === 'COCA_COLA' ? 2 : it.kind === 'COMPLETO' ? 4 : 6;
          const label = it.kind === 'COCA_COLA' ? '+1 CORAZÓN' : it.kind === 'COMPLETO' ? '+2 CORAZONES' : '+3 CORAZONES';
          this.hp = Math.min(this.maxHp, this.hp + heal);
          soundFX.playPickup(false);
          this.addFloatingText(it.x, it.y - 24, label, '#4ade80');
        }
        this.score += 75;
        for (let k = 0; k < 8; k++) {
          this.spawnParticle(it.x, it.y - 10, (Math.random() - 0.5) * 70, -40 - Math.random() * 40, '#fef08a', 'STAR', 3, 0.45, 120);
        }
      }
    }

    // --- UPDATE PARTICLES & FLOATING TEXT ---
    for (const p of this.particles) {
      if (!p.active) continue;
      if (p.kind === 'FLAME') {
        p.vx += Math.sin(this.time * 26 + p.y * 0.25) * 48 * dt;
        const lifeUsed = 1 - Math.max(0, p.life) / p.maxLife;
        const baseIdx = Math.floor(lifeUsed * 5);
        const flickerIdx = Math.min(SNES_FLAME_PALETTE.length - 1, baseIdx + Math.floor(Math.random() * 3));
        p.color = SNES_FLAME_PALETTE[flickerIdx];
      } else if (p.kind === 'SPARK') {
        p.vx += (Math.random() - 0.5) * 95 * dt;
        if (Math.random() < 0.35) {
          p.color = SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)];
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // --- CAMERA SMOOTH FOLLOW & WEATHER UPDATE ---
    const prevCamX = this.cameraX;
    const targetCamX = Math.max(0, Math.min(this.level.width - V_WIDTH, this.px - V_WIDTH * 0.36));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 8);

    const targetCamY = this.level.isInterior ? Math.max(-288, Math.min(0, this.py - GROUND_Y)) : 0;
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 8);

    this.weather.update(dt, this.cameraX - prevCamX);

    // --- CHECK STAGE CLEAR ---
    this.checkStageClear();

    // Emit HUD snapshot ~15fps or on key changes
    if (this.time - this.lastHudEmit > 0.065) {
      this.emitHud(false);
    }
  }

  private performMeleeHit(): void {
    const reachX = this.px + this.facing * 36;
    let hitMetal = false;
    let hitSomething = false;

    // HAZMAT Port Valparaíso tool interaction (Slot 2: Tapón + Mazo Negro para sellar fugas)
    if (this.level.biome === 'PORT_HAZMAT' && this.activeTool === 'AXE') {
      for (const leak of this.hazmatLeaks) {
        if (leak.sealed) continue;
        if (Math.abs(reachX - leak.x) < 46 && Math.abs(this.py - leak.y) < 68) {
          hitSomething = true;
          leak.hitsRemaining -= 1;
          leak.hitFlash = 0.1;
          this.hitstopTimer = 0.045;
          this.triggerShake(2.5, 0.14);
          for (let i = 0; i < 6; i++) {
            this.spawnParticle(
              leak.x,
              leak.y,
              (Math.random() - 0.5) * 110,
              -45 - Math.random() * 55,
              i % 2 === 0 ? '#111827' : '#fef08a',
              'SPARK',
              3,
              0.35,
              220
            );
          }
          if (leak.hitsRemaining <= 0) {
            leak.sealed = true;
            soundFX.playBreakObstacle();
            this.hitstopTimer = 0.065;
            this.triggerShake(4, 0.22);
            const { totalPts } = this.awardComboPoints(leak.x, leak.y - 16, 180);
            this.addFloatingText(leak.x, leak.y - 24, `¡FUGA TAPONEADA! +${totalPts}`, '#bef264');
          } else {
            soundFX.playMetalImpact();
            this.addFloatingText(leak.x, leak.y - 20, `TAPÓN ${leak.maxHits - leak.hitsRemaining}/${leak.maxHits}`, '#facc15', 0.9, 0.7);
          }
          break;
        }
      }
    }

    // VEHICLE_RESCUE tool interactions (Slot 2: Cuñas de Estabilización, Slot 3: Mandíbula Hidráulica)
    if (this.level.biome === 'VEHICLE_RESCUE') {
      for (const v of this.crashVehicles) {
        if (reachX < v.x - 18 || reachX > v.x + v.width + 18) continue;
        const cx = v.x + v.width / 2;
        const cy = v.y - v.height * 0.5;
        const vehicleBurning = this.isVehicleBurning(v);

        if (this.activeTool === 'AXE') {
          if (v.needsStabilization && !v.stabilized) {
            hitSomething = true;
            v.stabilizeHits -= 1;
            v.hitFlash = 0.1;
            this.hitstopTimer = 0.045;
            this.triggerShake(2.2, 0.12);
            for (let i = 0; i < 6; i++) {
              this.spawnParticle(
                cx + (Math.random() - 0.5) * 28,
                v.y - 6,
                (Math.random() - 0.5) * 105,
                -35 - Math.random() * 40,
                i % 2 === 0 ? '#facc15' : '#92400e',
                'WOOD',
                3,
                0.35,
                220
              );
            }
            if (v.stabilizeHits <= 0) {
              v.stabilized = true;
              soundFX.playBreakObstacle();
              const { totalPts } = this.awardComboPoints(cx, v.y - v.height - 10, 140);
              this.addFloatingText(cx, v.y - v.height - 16, `¡ESTABILIZADO! +${totalPts}`, '#facc15');
            } else {
              soundFX.playMetalImpact();
              this.addFloatingText(cx, v.y - v.height - 14, `CUÑAS ${v.maxStabilizeHits - v.stabilizeHits}/${v.maxStabilizeHits}`, '#fde047', 0.9, 0.7);
            }
            break;
          }
        } else if (this.activeTool === 'HALLIGAN') {
          if (!v.hasTrappedVictim || v.victimRescued) continue;
          hitSomething = true;
          hitMetal = true;
          if (vehicleBurning) {
            soundFX.playMetalImpact();
            this.addFloatingText(cx, v.y - v.height - 18, '¡APAGA EL FUEGO PRIMERO!', '#fb923c', 0.95, 1.0);
            break;
          }
          if (v.needsStabilization && !v.stabilized) {
            this.triggerShake(4, 0.25);
            soundFX.playMetalImpact();
            this.damagePlayer(1, '¡ESTABILIZA CON CUÑAS (2/S)!');
            break;
          }
          v.cutHits -= 1;
          v.hitFlash = 0.1;
          this.hitstopTimer = 0.05;
          this.triggerShake(2.8, 0.15);
          for (let i = 0; i < 8; i++) {
            this.spawnParticle(
              cx + (Math.random() - 0.5) * 20,
              cy,
              (Math.random() - 0.5) * 130,
              -50 - Math.random() * 65,
              i % 2 === 0 ? '#fef08a' : '#94a3b8',
              'SPARK',
              3,
              0.38,
              240
            );
          }
          if (v.cutHits <= 0) {
            v.victimRescued = true;
            this.celebrateTimer = 0.7;
            soundFX.playRescue(false);
            const { totalPts } = this.awardComboPoints(cx, v.y - v.height - 12, 240);
            this.addFloatingText(cx, v.y - v.height - 18, `¡RESCATADO! +${totalPts}`, '#38bdf8', 1.05, 1.2);
            for (let k = 0; k < 10; k++) {
              this.spawnParticle(
                cx,
                cy,
                (Math.random() - 0.5) * 85,
                -45 - Math.random() * 45,
                k % 2 === 0 ? '#facc15' : '#38bdf8',
                'STAR',
                3,
                0.55,
                110
              );
            }
            this.emitHud(true);
          } else {
            soundFX.playMetalImpact();
            this.addFloatingText(cx, v.y - v.height - 14, `CORTE ${v.maxCutHits - v.cutHits}/${v.maxCutHits}`, '#7dd3fc', 0.9, 0.7);
          }
          break;
        }
      }
    }

    // Chop down burning trees (TREE / CROWN_FIRE) with the Firefighter Axe (2/S)
    if (this.level.biome !== 'PORT_HAZMAT' && this.level.biome !== 'VEHICLE_RESCUE' && Math.abs(this.py - GROUND_Y) < 42) {
      for (const f of this.fires) {
        if (f.extinguished) continue;
        if (f.kind !== 'TREE' && f.kind !== 'CROWN_FIRE') continue;
        const cx = f.x + f.width / 2;
        if (Math.abs(reachX - cx) < 48 || Math.abs(this.px - cx) < 42) {
          hitSomething = true;
          if (this.activeTool === 'AXE') {
            const maxChop = f.maxChopHp ?? (f.kind === 'CROWN_FIRE' ? 4 : 3);
            const curChop = f.chopHp ?? maxChop;
            f.chopHp = curChop - 1;
            f.maxChopHp = maxChop;
            f.hitFlash = 0.1;

            let treeProp: PropDef | undefined;
            let bestDist = 42;
            for (const p of this.props) {
              if (p.felled) continue;
              if (p.kind !== 'TREE' && p.kind !== 'PINE_TREE' && p.kind !== 'EUCALYPTUS') continue;
              const dist = Math.abs(p.x - cx);
              if (dist < bestDist) {
                bestDist = dist;
                treeProp = p;
              }
            }
            if (treeProp) {
              treeProp.hitFlash = 0.14;
            }

            this.hitstopTimer = 0.045;
            this.triggerShake(2.5, 0.14);
            for (let i = 0; i < 7; i++) {
              this.spawnParticle(
                cx + (Math.random() - 0.5) * 10,
                SIDEWALK_Y - 22 + (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 140,
                -55 - Math.random() * 75,
                i % 3 === 0 ? '#facc15' : '#92400e',
                i % 3 === 0 ? 'SPARK' : 'WOOD',
                4,
                0.42,
                260
              );
            }

            if (f.chopHp <= 0) {
              if (treeProp) {
                treeProp.felled = true;
                treeProp.fallDir = this.facing;
              }
              soundFX.playBreakObstacle();
              this.hitstopTimer = 0.07;
              this.triggerShake(4.5, 0.24);
              for (let i = 0; i < 12; i++) {
                this.spawnParticle(
                  cx + this.facing * (12 + Math.random() * 44),
                  SIDEWALK_Y - 6 - Math.random() * 14,
                  this.facing * (45 + Math.random() * 80),
                  -35 - Math.random() * 55,
                  i % 2 === 0 ? '#78350f' : '#15803d',
                  'WOOD',
                  4,
                  0.52,
                  260
                );
              }
              this.extinguishFire(f);
              this.addFloatingText(cx, SIDEWALK_Y - 48, '¡ÁRBOL TUMBADO!', '#fde047', 1.1, 1.2);
            } else {
              soundFX.playAgitatorPush();
              this.addFloatingText(
                cx,
                SIDEWALK_Y - 38,
                `HACHAZO ${maxChop - f.chopHp}/${maxChop}`,
                '#fbbf24',
                0.9,
                0.7
              );
            }
          } else {
            hitMetal = true;
            soundFX.playMetalImpact();
            this.addFloatingText(cx, SIDEWALK_Y - 38, '¡USA HACHA (2/S)!', '#fb923c');
          }
          break;
        }
      }
    }

    // Hit obstacles on same floor
    for (const obs of this.obstacles) {
      if (obs.broken) continue;
      if (Math.abs(reachX - (obs.x + obs.width / 2)) < 38 && Math.abs(this.py - (obs.y + obs.height)) < 42) {
        hitSomething = true;
        const isCorrectTool = obs.requiredTool === this.activeTool;
        if (isCorrectTool) {
          obs.hp -= 1;
          obs.hitFlash = 0.1;
          hitMetal = obs.requiredTool === 'HALLIGAN';
          this.hitstopTimer = 0.045;
          this.triggerShake(2.5, 0.14);
          for (let i = 0; i < 7; i++) {
            this.spawnParticle(
              obs.x + obs.width / 2,
              obs.y + obs.height / 2,
              (Math.random() - 0.5) * 140,
              -60 - Math.random() * 80,
              hitMetal ? '#fef08a' : '#b45309',
              hitMetal ? 'SPARK' : 'WOOD',
              4,
              0.42,
              260
            );
          }

          if (obs.hp <= 0) {
            obs.broken = true;
            soundFX.playBreakObstacle();
            this.score += 120;
            this.hitstopTimer = 0.065;
            this.triggerShake(4, 0.22);

            const revealedItem = this.items.find((it) => it.lockedByObstacleId === obs.id && !it.collected);
            const breakText =
              obs.kind === 'WOOD_MOUND'
                ? '¡CAMINO DESPEJADO! +120'
                : obs.kind === 'BURNING_BRANCHES'
                  ? '¡ANIMAL LIBERADO! +120'
                  : obs.kind === 'WOOD_SUPPLY_DOOR'
                    ? revealedItem
                      ? '¡SUMINISTROS ADENTRO! +120'
                      : '¡CAJA ABIERTA! +120'
                    : '¡ENTRADA FORZADA! +120';
            this.addFloatingText(obs.x + obs.width / 2, obs.y - 12, breakText, '#facc15');

            if (revealedItem) {
              for (let k = 0; k < 8; k++) {
                this.spawnParticle(
                  revealedItem.x,
                  revealedItem.y - 12,
                  (Math.random() - 0.5) * 70,
                  -45 - Math.random() * 35,
                  '#fef08a',
                  'STAR',
                  3,
                  0.45,
                  100
                );
              }
            }

            if (obs.rescueId) {
              const r = this.rescues.find((res) => res.id === obs.rescueId);
              if (r && !r.rescued) {
                this.completeRescue(r);
              }
            }
          } else if (hitMetal) {
            soundFX.playMetalImpact();
          }
        } else {
          soundFX.playMetalImpact();
          this.addFloatingText(
            obs.x + obs.width / 2,
            obs.y - 16,
            obs.requiredTool === 'HALLIGAN' ? '¡USA HALLIGAN (3/D)!' : '¡USA HACHA (2/S)!',
            '#fb923c'
          );
        }
      }
    }

    // Push back agitators on same floor (non-lethal knockback)
    for (const ag of this.agitators) {
      if (ag.state === 'FLEEING') continue;
      if (Math.abs(reachX - ag.x) < 38 && Math.abs(this.py - ag.y) < 42) {
        hitSomething = true;
        ag.hitFlash = 0.12;
        ag.grabbingHose = false;
        ag.x += this.facing * 36;
        ag.state = 'SOAKED';
        ag.stateTimer = 1.2;
        soundFX.playAgitatorPush();
        this.hitstopTimer = 0.035;
        this.triggerShake(2, 0.1);
        this.addFloatingText(ag.x, ag.y - 62, '¡ALÉJATE!', '#facc15');
      }
    }

    if (hitMetal && !hitSomething) {
      soundFX.playMetalImpact();
    }
  }

  private extinguishFire(f: FireNode): void {
    f.extinguished = true;
    const fx = f.x + f.width / 2;
    const { totalPts } = this.awardComboPoints(fx, f.y, 150);
    soundFX.playExtinguish();
    this.triggerShake(2, 0.12);
    this.addFloatingText(fx, f.y, `¡EXTINGUIDO! +${totalPts}`, '#7dd3fc');

    for (let i = 0; i < 16; i++) {
      this.spawnParticle(
        f.x + Math.random() * f.width,
        f.y + Math.random() * f.height,
        (Math.random() - 0.5) * 70,
        -30 - Math.random() * 50,
        i % 2 === 0 ? '#e2e8f0' : '#94a3b8',
        'SMOKE',
        5,
        0.75,
        -12
      );
    }
    for (let i = 0; i < 10; i++) {
      this.spawnParticle(
        f.x + Math.random() * f.width,
        f.y + Math.random() * f.height,
        (Math.random() - 0.5) * 115,
        -55 - Math.random() * 65,
        SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)],
        'SPARK',
        Math.random() > 0.5 ? 3 : 2,
        0.55 + Math.random() * 0.35,
        85
      );
    }

    // Check if any window civilian was waiting for this fire
    for (const r of this.rescues) {
      if (!r.rescued && r.blockedByFireId === f.id) {
        this.completeRescue(r);
      }
    }
  }

  private completeRescue(r: RescueTarget): void {
    r.rescued = true;
    r.celebratingTimer = 1.8;
    this.celebrateTimer = 0.85;
    const isKitten = r.kind === 'KITTEN';
    const basePts = isKitten ? 250 : 200;
    const { totalPts } = this.awardComboPoints(r.x, r.y - 28, basePts);
    soundFX.playRescue(isKitten);
    this.addFloatingText(
      r.x,
      r.y - 28,
      isKitten ? `¡GATITO SALVO! +${totalPts}` : `¡RESCATADO! +${totalPts}`,
      '#fef08a'
    );
    for (let i = 0; i < 12; i++) {
      this.spawnParticle(
        r.x,
        r.y - 16,
        (Math.random() - 0.5) * 90,
        -50 - Math.random() * 50,
        i % 2 === 0 ? '#facc15' : '#4ade80',
        'STAR',
        3,
        0.65,
        110
      );
    }
    this.emitHud(true);
  }

  private defeatBoss(): void {
    if (!this.boss || this.boss.defeated) return;
    this.boss.defeated = true;
    this.boss.active = false;
    this.score += 1000;
    this.hitstopTimer = 0.08;
    this.triggerShake(6, 0.45);
    soundFX.playBreakObstacle();
    this.addFloatingText(this.boss.x + 30, this.boss.y, '¡INCENDIO GENERAL CONTROLADO! +1000', '#facc15');
    for (let i = 0; i < 30; i++) {
      this.spawnParticle(
        this.boss.x + Math.random() * this.boss.width,
        this.boss.y + Math.random() * this.boss.height,
        (Math.random() - 0.5) * 140,
        -60 - Math.random() * 90,
        i % 3 === 0 ? '#e2e8f0' : '#facc15',
        'SMOKE',
        6,
        1.0,
        -10
      );
    }
    // Extinguish remaining minor embers
    for (const e of this.embers) e.active = false;
  }

  private damagePlayer(amount: number, reason: string): void {
    if (this.invulnTimer > 0 || this.screen !== 'PLAYING') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.25;
    this.hurtTimer = 0.28;
    if (this.level.mode !== 'LADDER') {
      this.pvy = -120;
      this.pvx = -this.facing * 80;
      this.grounded = false;
    }
    soundFX.playHurt();
    this.triggerShake(4, 0.25);
    this.addFloatingText(this.px, this.py - 46, reason, '#ef4444');
    this.emitHud(true);

    if (this.hp <= 0) {
      this.saveProgress();
      this.screen = 'GAME_OVER';
      soundFX.playGameOver();
      this.emitHud(true);
    }
  }

  private checkStageClear(): void {
    if (this.pendingClearScreen) return;

    const isDriving = this.level.mode === 'TOPDOWN_DRIVING';
    const isGersa = this.level.mode === 'UNDERWATER';
    const isUsar = this.level.mode === 'USAR';
    const allFiresOut = isDriving
      ? this.drivingDistance >= this.drivingTargetDistance
      : isGersa
        ? this.gersaTargets.every((t) => t.rescued)
        : isUsar
          ? this.usarRubblePiles.every((p) => !p.hasVictim || p.rescued)
          : this.level.mode === 'LADDER'
            ? this.ladderCells.every((c) => c.heat <= 0)
            : this.fires.every((f) => f.extinguished);
    const allRescued = isDriving || isGersa || isUsar ? true : this.rescues.every((r) => r.rescued);
    const bossDone = isDriving || isGersa || isUsar || !this.boss || this.boss.defeated;
    const hazmatDone =
      this.level.biome !== 'PORT_HAZMAT' ||
      (this.hazmatLeaks.every((l) => l.sealed) &&
        this.hazmatWorkers.every((w) => w.state !== 'CONTAMINATED'));
    const vehicleRescueDone =
      this.level.biome !== 'VEHICLE_RESCUE' ||
      this.crashVehicles.every(
        (v) => (!v.needsStabilization || v.stabilized) && (!v.hasTrappedVictim || v.victimRescued)
      );

    if (allFiresOut && allRescued && bossDone && hazmatDone && vehicleRescueDone) {
      const timeBonus = Math.round(this.stageTimeRemaining) * 5;
      this.score += timeBonus;
      const isVehicleRescue = this.level.biome === 'VEHICLE_RESCUE';
      const kittensRescued = this.rescues.filter((r) => r.kind === 'KITTEN' && r.rescued).length;
      const kittensTotal = this.rescues.filter((r) => r.kind === 'KITTEN').length;
      const civiliansRescued = isGersa
        ? this.gersaTargets.filter((t) => t.rescued).length
        : isUsar
          ? this.usarRubblePiles.filter((p) => p.hasVictim && p.rescued).length
          : isVehicleRescue
            ? this.crashVehicles.filter((v) => v.hasTrappedVictim && v.victimRescued).length
            : this.rescues.filter((r) => r.kind === 'CIVILIAN' && r.rescued).length;
      const civiliansTotal = isGersa
        ? this.gersaTargets.length
        : isUsar
          ? this.usarRubblePiles.filter((p) => p.hasVictim).length
          : isVehicleRescue
            ? this.crashVehicles.filter((v) => v.hasTrappedVictim).length
            : this.rescues.filter((r) => r.kind === 'CIVILIAN').length;

      this.stageStats = {
        civiliansRescued,
        civiliansTotal,
        kittensRescued,
        kittensTotal,
        timeBonus,
        totalScore: this.score,
        stageScore: Math.max(0, this.score - this.stageStartScore),
        levelId: this.level.id,
      };

      for (const e of this.embers) e.active = false;
      this.spraying = false;
      this.deconSpraying = false;
      soundFX.setHoseSpraying(false);

      if (this.levelIndex >= MUNDO_1_LEVELS.length - 1) {
        this.pendingClearScreen = 'WORLD_VICTORY';
      } else {
        this.unlockedLevelIndex = Math.max(this.unlockedLevelIndex, this.levelIndex + 1);
        this.pendingClearScreen = 'STAGE_CLEAR';
      }
      this.saveProgress();

      this.radioDispatchTimer = 2.35;
      this.celebrateTimer = 2.35;
      soundFX.playRadioDispatch();
      this.showBanner(
        isDriving
          ? 'RADIO EDB: "CENTRAL, CARRO BOMBA EN EL LUGAR"'
          : isGersa
            ? 'RADIO GERSA: "CENTRAL, RESCATE SUBACUÁTICO COMPLETADO"'
            : isUsar
              ? 'RADIO USAR-BoCH: "CENTRAL, ESTRUCTURA MARCADA INSARAG Y VÍCTIMAS RESCATADAS"'
              : 'RADIO EDB: "CENTRAL, EMERGENCIA CONTROLADA"',
        2.35
      );
      this.emitHud(true);
    }
  }

  private triggerDrivingShout(force = false): void {
    if (!force && this.drivingShoutCooldown > 0) return;
    if (this.drivingShoutTimer > 0.2 && !force) return;
    this.drivingShoutTimer = 1.45;
    this.drivingShoutCooldown = force ? 1.5 : 5.6;
  }

  private sampleTopDownTrackAtDist = (dist: number): TopDownTrackPoint => {
    const pts = this.topDownTrack;
    if (pts.length === 0) {
      return { x: 0, y: 0, dist: 0, angle: -Math.PI / 2, nx: 1, ny: 0, curvature: 0 };
    }
    if (dist <= pts[0].dist) return pts[0];
    const last = pts[pts.length - 1];
    if (dist >= last.dist) return last;

    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].dist <= dist) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(0.001, b.dist - a.dist);
    const t = Math.max(0, Math.min(1, (dist - a.dist) / span));
    let da = b.angle - a.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const angle = a.angle + da * t;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      dist,
      angle,
      nx: -Math.sin(angle),
      ny: Math.cos(angle),
      curvature: a.curvature + (b.curvature - a.curvature) * t,
    };
  };

  private populateTopDownDrivingScene(): void {
    // Winding uphill Catmull-Rom spline with sweeping S-bends and U-hairpins
    const waypoints = [
      { x: 0, y: 260 },
      { x: 0, y: 60 },
      { x: 150, y: -120 },
      { x: 350, y: -210 },
      { x: 420, y: -380 },
      { x: 220, y: -510 },
      { x: -120, y: -560 },
      { x: -370, y: -690 },
      { x: -390, y: -880 },
      { x: -130, y: -1000 },
      { x: 220, y: -1060 },
      { x: 400, y: -1210 },
      { x: 310, y: -1390 },
      { x: 20, y: -1490 },
      { x: -260, y: -1620 },
      { x: -290, y: -1810 },
      { x: -60, y: -1950 },
      { x: 190, y: -2070 },
      { x: 160, y: -2280 },
      { x: 90, y: -2500 },
    ];

    const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        0.5 *
        (2 * p1 +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
      );
    };

    const rawPts: Array<{ x: number; y: number }> = [];
    const stepsPerSeg = 14;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const w0 = waypoints[Math.max(0, i - 1)];
      const w1 = waypoints[i];
      const w2 = waypoints[i + 1];
      const w3 = waypoints[Math.min(waypoints.length - 1, i + 2)];
      for (let s = 0; s < stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        rawPts.push({
          x: catmull(w0.x, w1.x, w2.x, w3.x, t),
          y: catmull(w0.y, w1.y, w2.y, w3.y, t),
        });
      }
    }
    rawPts.push(waypoints[waypoints.length - 1]);

    const track: TopDownTrackPoint[] = [];
    let accDist = 0;
    for (let i = 0; i < rawPts.length; i++) {
      const cur = rawPts[i];
      const prev = rawPts[Math.max(0, i - 1)];
      const next = rawPts[Math.min(rawPts.length - 1, i + 1)];
      if (i > 0) {
        accDist += Math.hypot(cur.x - prev.x, cur.y - prev.y);
      }
      const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
      track.push({
        x: cur.x,
        y: cur.y,
        dist: accDist,
        angle,
        nx: -Math.sin(angle),
        ny: Math.cos(angle),
        curvature: 0,
      });
    }

    for (let i = 1; i < track.length - 1; i++) {
      let da = track[i + 1].angle - track[i - 1].angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const ds = Math.max(1, track[i + 1].dist - track[i - 1].dist);
      track[i].curvature = da / ds;
    }

    this.topDownTrack = track;
    this.topDownTotalLength = accDist;
    this.drivingDistance = 30;
    this.drivingTargetDistance = Math.max(500, accDist - 140);
    this.drivingSpeed = 68;

    const startPt = this.sampleTopDownTrackAtDist(30);
    this.topDownPlayerX = startPt.x;
    this.topDownPlayerY = startPt.y;
    this.topDownPlayerAngle = startPt.angle;
    this.cameraX = this.topDownPlayerX - V_WIDTH * 0.5;
    this.cameraY = this.topDownPlayerY - V_HEIGHT * 0.5;

    // Generate lush trees, Valparaíso colorful tin-roofed houses & timber logs off-road
    const props: TopDownProp[] = [];
    const housePalette = ['#dc2626', '#eab308', '#0284c7', '#ea580c', '#16a34a', '#7c3aed'];
    const treePalette = ['#15803d', '#16a34a', '#166534', '#22c55e'];
    const minDistToTrack = (px: number, py: number) => {
      let best = Infinity;
      for (let i = 0; i < track.length; i += 2) {
        const d = Math.hypot(px - track[i].x, py - track[i].y);
        if (d < best) best = d;
      }
      return best;
    };

    for (let i = 0; i < 340; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898 + 3.1) * 43758.5453);
      const h2 = Math.abs(Math.sin(i * 78.233 + 9.7) * 29431.17);
      const f1 = h1 - Math.floor(h1);
      const f2 = h2 - Math.floor(h2);
      const wx = -640 + f1 * 1320;
      const wy = 420 - f2 * 3100;
      const clearance = minDistToTrack(wx, wy);

      if (i % 7 === 0 && clearance >= 112 && clearance <= 260) {
        props.push({
          x: wx,
          y: wy,
          kind: 'HOUSE',
          color: housePalette[i % housePalette.length],
          size: 38 + (i % 3) * 8,
          angle: ((i % 5) - 2) * 0.14,
        });
      } else if (i % 13 === 0 && clearance >= 96 && clearance <= 210) {
        props.push({
          x: wx,
          y: wy,
          kind: 'LOGS',
          color: '#92400e',
          size: 24,
          angle: f1 * Math.PI,
        });
      } else if (clearance >= 96) {
        props.push({
          x: wx,
          y: wy,
          kind: i % 4 === 0 ? 'BUSH' : 'PINE_TREE',
          color: treePalette[i % treePalette.length],
          size: i % 4 === 0 ? 11 + (i % 5) : 17 + (i % 9),
          angle: 0,
        });
      }
    }
    this.topDownProps = props;

    // Populate Valparaíso hill traffic along track spline
    const microColors = ['#15803d', '#0284c7', '#dc2626', '#ca8a04'];
    const carColors = ['#64748b', '#b91c1c', '#0284c7', '#d97706', '#e2e8f0', '#4f46e5'];
    const laneOffsets = [-38, 0, 38];
    const traffic: TopDownTrafficVehicle[] = [];
    let dist = 250;
    let idx = 0;

    while (dist < this.drivingTargetDistance - 180) {
      const pattern = idx % 7;
      const laneIdx = (idx * 2 + (idx % 3)) % 3;
      const laneOffset = laneOffsets[laneIdx];

      if (pattern === 0) {
        traffic.push({
          id: `td_${idx}`,
          kind: 'MICRO',
          trackDist: dist,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed: 36 + (idx % 3) * 4,
          color: microColors[idx % microColors.length],
          yielded: false,
          passed: false,
          animPhase: idx * 0.7,
        });
      } else if (pattern === 1) {
        const brand = idx % 2 === 0 ? 'RAPPI' : 'UBER_EATS';
        const nextOffset = laneOffsets[(laneIdx + 1) % 3];
        traffic.push({
          id: `td_${idx}`,
          kind: 'DELIVERY_MOTO',
          brand,
          trackDist: dist,
          laneOffset,
          targetLaneOffset: nextOffset,
          speed: 58 + (idx % 3) * 4,
          color: brand === 'RAPPI' ? '#ff5a1f' : '#22c55e',
          yielded: false,
          passed: false,
          animPhase: idx * 0.9,
          laneChangeTimer: 1.5 + (idx % 3) * 0.4,
        });
      } else if (pattern === 2) {
        traffic.push({
          id: `td_${idx}`,
          kind: 'COLECTIVO',
          trackDist: dist,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed: 48 + (idx % 3) * 4,
          color: '#111827',
          yielded: false,
          passed: false,
          animPhase: idx * 0.7,
        });
      } else if (pattern === 3) {
        traffic.push({
          id: `td_${idx}`,
          kind: 'PRIVATE_CAR',
          trackDist: dist,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed: 52 + (idx % 3) * 4,
          color: carColors[idx % carColors.length],
          yielded: false,
          passed: false,
          animPhase: idx * 0.7,
        });
      } else if (pattern === 4) {
        const sideOffset = idx % 2 === 0 ? -38 : 38;
        const otherOffset = sideOffset === -38 ? 0 : -38;
        traffic.push({
          id: `td_${idx}a`,
          kind: 'PARKED_CAR',
          trackDist: dist,
          laneOffset: sideOffset,
          targetLaneOffset: sideOffset,
          speed: 0,
          color: carColors[(idx + 2) % carColors.length],
          yielded: false,
          passed: false,
          animPhase: idx * 0.6,
        });
        traffic.push({
          id: `td_${idx}b`,
          kind: 'PRIVATE_CAR',
          trackDist: dist + 55,
          laneOffset: otherOffset,
          targetLaneOffset: otherOffset,
          speed: 54,
          color: carColors[(idx + 4) % carColors.length],
          yielded: false,
          passed: false,
          animPhase: idx * 0.8,
        });
      } else if (pattern === 5) {
        const altOffset = laneOffsets[(laneIdx + 1) % 3];
        const brand = idx % 2 === 0 ? 'UBER_EATS' : 'RAPPI';
        traffic.push({
          id: `td_${idx}a`,
          kind: 'MICRO',
          trackDist: dist,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed: 38,
          color: microColors[(idx + 1) % microColors.length],
          yielded: false,
          passed: false,
          animPhase: idx * 0.5,
        });
        traffic.push({
          id: `td_${idx}b`,
          kind: 'DELIVERY_MOTO',
          brand,
          trackDist: dist + 30,
          laneOffset: altOffset,
          targetLaneOffset: altOffset,
          speed: 62,
          color: brand === 'RAPPI' ? '#ff5a1f' : '#22c55e',
          yielded: false,
          passed: false,
          animPhase: idx * 1.1,
          laneChangeTimer: 1.7,
        });
      } else {
        const brand = idx % 2 === 0 ? 'RAPPI' : 'UBER_EATS';
        const motoOffset = laneOffsets[(laneIdx + 2) % 3];
        traffic.push({
          id: `td_${idx}a`,
          kind: 'COLECTIVO',
          trackDist: dist,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed: 48,
          color: '#111827',
          yielded: false,
          passed: false,
          animPhase: idx * 0.6,
        });
        traffic.push({
          id: `td_${idx}b`,
          kind: 'DELIVERY_MOTO',
          brand,
          trackDist: dist + 35,
          laneOffset: motoOffset,
          targetLaneOffset: motoOffset,
          speed: 64,
          color: brand === 'RAPPI' ? '#ff5a1f' : '#22c55e',
          yielded: false,
          passed: false,
          animPhase: idx * 1.2,
          laneChangeTimer: 1.4,
        });
      }

      dist += 145 + (idx % 3) * 28;
      idx++;
    }

    this.topDownTraffic = traffic;
  }

  private updateTopDownDrivingMode(dt: number, input: InputState): void {
    this.activeTool = 'HOSE';
    this.spraying = false;
    this.deconSpraying = false;
    soundFX.setHoseSpraying(false);

    if (this.drivingHornTimer > 0) this.drivingHornTimer = Math.max(0, this.drivingHornTimer - dt);
    if (this.drivingHornCooldown > 0) this.drivingHornCooldown = Math.max(0, this.drivingHornCooldown - dt);
    if (this.drivingShoutTimer > 0) this.drivingShoutTimer = Math.max(0, this.drivingShoutTimer - dt);
    if (this.drivingShoutCooldown > 0) this.drivingShoutCooldown = Math.max(0, this.drivingShoutCooldown - dt);

    // Project current position onto spline
    const projectPlayer = () => {
      let bestIdx = 0;
      let bestDistSq = Infinity;
      for (let i = 0; i < this.topDownTrack.length; i++) {
        const dx = this.topDownPlayerX - this.topDownTrack[i].x;
        const dy = this.topDownPlayerY - this.topDownTrack[i].y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      const pt = this.topDownTrack[bestIdx];
      const dx = this.topDownPlayerX - pt.x;
      const dy = this.topDownPlayerY - pt.y;
      const tx = Math.cos(pt.angle);
      const ty = Math.sin(pt.angle);
      const along = dx * tx + dy * ty;
      const lateral = dx * pt.nx + dy * pt.ny;
      return {
        pt,
        trackDist: Math.max(0, Math.min(this.topDownTotalLength, pt.dist + along)),
        lateral,
      };
    };

    const preProj = projectPlayer();

    // Periodic shout when approaching vehicles ahead
    if (this.drivingShoutCooldown <= 0) {
      const ahead = this.topDownTraffic.some((e) => {
        const dz = e.trackDist - preProj.trackDist;
        return dz > 20 && dz < 260;
      });
      if (ahead) {
        this.triggerDrivingShout(false);
      }
    }

    // Two-tone Siren ("Sirena")
    if ((input.actionJustPressed || input.actionHeld) && this.drivingHornCooldown <= 0) {
      this.drivingHornTimer = 0.7;
      this.drivingHornCooldown = 0.72;
      soundFX.playTwoToneSiren();

      let yieldedAny = false;
      const lanes = [-38, 0, 38];
      for (const ent of this.topDownTraffic) {
        const dz = ent.trackDist - preProj.trackDist;
        if (dz < 25 || dz > 520) continue;
        if (ent.kind !== 'PARKED_CAR' && !ent.yielded) {
          ent.yielded = true;
          let bestLane = ent.laneOffset;
          let bestSep = Math.abs(ent.laneOffset - preProj.lateral);
          for (const candidate of lanes) {
            const sep = Math.abs(candidate - preProj.lateral);
            if (sep > bestSep) {
              bestSep = sep;
              bestLane = candidate;
            }
          }
          ent.targetLaneOffset = bestLane;
          this.score += 50;
          yieldedAny = true;
        }
      }

      if (yieldedAny) {
        this.addFloatingText(V_WIDTH * 0.5, V_HEIGHT * 0.34, '¡PASA BOMBERO! +50', '#fde047', 1.0, 0.9);
        this.triggerDrivingShout(false);
      }
    }

    // Acceleration, braking & smooth arcade steering
    const accelerating = input.up;
    this.drivingBraking = input.down || input.jumpHeld;

    if (this.drivingBraking) {
      this.drivingSpeed = Math.max(28, this.drivingSpeed - 140 * dt);
    } else if (accelerating) {
      this.drivingSpeed = Math.min(148, this.drivingSpeed + 72 * dt);
    } else {
      const cruise = 74;
      if (this.drivingSpeed < cruise) {
        this.drivingSpeed = Math.min(cruise, this.drivingSpeed + 38 * dt);
      } else {
        this.drivingSpeed = Math.max(cruise, this.drivingSpeed - 34 * dt);
      }
    }

    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.drivingSteer += (steerInput - this.drivingSteer) * Math.min(1, dt * 15);
    const turnRate = this.drivingBraking ? 3.25 : 2.85;
    this.topDownPlayerAngle += this.drivingSteer * turnRate * dt;

    const worldSpeedPx = this.drivingSpeed * 1.95;
    this.topDownPlayerX += Math.cos(this.topDownPlayerAngle) * worldSpeedPx * dt;
    this.topDownPlayerY += Math.sin(this.topDownPlayerAngle) * worldSpeedPx * dt;

    // Soft outer wooden-rail containment (no speed traps, no curb damage!)
    const proj = projectPlayer();
    const maxLateral = 68;
    if (Math.abs(proj.lateral) > maxLateral) {
      const clampedLat = Math.sign(proj.lateral) * maxLateral;
      const basePt = this.sampleTopDownTrackAtDist(proj.trackDist);
      this.topDownPlayerX = basePt.x + basePt.nx * clampedLat;
      this.topDownPlayerY = basePt.y + basePt.ny * clampedLat;
      let da = basePt.angle - this.topDownPlayerAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      this.topDownPlayerAngle += da * Math.min(1, dt * 8);
    }
    if (proj.trackDist < 12) {
      const startPt = this.sampleTopDownTrackAtDist(12);
      this.topDownPlayerX = startPt.x + startPt.nx * Math.max(-maxLateral, Math.min(maxLateral, proj.lateral));
      this.topDownPlayerY = startPt.y + startPt.ny * Math.max(-maxLateral, Math.min(maxLateral, proj.lateral));
    }

    this.drivingDistance = Math.min(this.drivingTargetDistance, Math.max(this.drivingDistance, proj.trackDist));

    // Update camera with smooth forward look-ahead
    const lookAhead = 46;
    const targetCamX = this.topDownPlayerX + Math.cos(this.topDownPlayerAngle) * lookAhead - V_WIDTH * 0.5;
    const targetCamY = this.topDownPlayerY + Math.sin(this.topDownPlayerAngle) * lookAhead - V_HEIGHT * 0.5;
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 9);
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 9);

    // Update road traffic & oriented collision checks
    const laneChoices = [-38, 0, 38];
    for (const ent of this.topDownTraffic) {
      if (ent.speed > 0) {
        ent.trackDist = Math.min(this.drivingTargetDistance + 80, ent.trackDist + ent.speed * 1.15 * dt);
      }

      const dz = ent.trackDist - proj.trackDist;

      if (ent.kind === 'DELIVERY_MOTO' && !ent.yielded && dz > 50 && dz < 420) {
        if (ent.laneChangeTimer !== undefined) {
          ent.laneChangeTimer -= dt;
          if (ent.laneChangeTimer <= 0) {
            ent.laneChangeTimer = 1.5 + Math.random() * 1.0;
            const curIdx = laneChoices.reduce(
              (best, val, i) => (Math.abs(val - ent.targetLaneOffset) < Math.abs(laneChoices[best] - ent.targetLaneOffset) ? i : best),
              1
            );
            const nextIdx = curIdx === 0 ? 1 : curIdx === 2 ? 1 : Math.random() < 0.5 ? 0 : 2;
            ent.targetLaneOffset = laneChoices[nextIdx];
          }
        }
        ent.laneOffset += (ent.targetLaneOffset - ent.laneOffset) * Math.min(1, dt * 2.5);
      } else if (ent.kind !== 'PARKED_CAR') {
        ent.laneOffset += (ent.targetLaneOffset - ent.laneOffset) * Math.min(1, dt * 2.8);
      }

      if (!ent.passed && proj.trackDist > ent.trackDist + 38) {
        ent.passed = true;
        this.score += 60;
        this.addFloatingText(V_WIDTH * 0.5, V_HEIGHT * 0.38, '+60 ADELANTAMIENTO', '#7dd3fc', 0.9, 0.75);
        if (ent.kind === 'DELIVERY_MOTO') {
          this.triggerDrivingShout(true);
        }
      }

      // Oriented vehicle collision check
      if (!ent.passed && Math.abs(dz) < 75 && this.invulnTimer <= 0) {
        const pt = this.sampleTopDownTrackAtDist(ent.trackDist);
        const vx = pt.x + pt.nx * ent.laneOffset;
        const vy = pt.y + pt.ny * ent.laneOffset;
        const dx = this.topDownPlayerX - vx;
        const dy = this.topDownPlayerY - vy;
        const cosA = Math.cos(pt.angle);
        const sinA = Math.sin(pt.angle);
        const localFwd = dx * cosA + dy * sinA;
        const localSide = -dx * sinA + dy * cosA;
        const halfLen = ent.kind === 'MICRO' ? 22 : ent.kind === 'DELIVERY_MOTO' ? 10 : 15;
        const halfWid = ent.kind === 'MICRO' ? 10 : ent.kind === 'DELIVERY_MOTO' ? 5 : 8;

        if (Math.abs(localFwd) < halfLen + 20 && Math.abs(localSide) < halfWid + 10) {
          ent.passed = true;
          this.drivingSpeed = Math.max(30, this.drivingSpeed * 0.54);
          soundFX.playTruckBump();
          this.triggerShake(5.5, 0.32);
          const msg =
            ent.kind === 'DELIVERY_MOTO'
              ? ent.brand === 'RAPPI'
                ? '¡MOTO RAPPI!'
                : '¡MOTO UBER EATS!'
              : ent.kind === 'PARKED_CAR'
                ? '¡AUTO ESTACIONADO!'
                : ent.kind === 'PRIVATE_CAR'
                  ? '¡AUTO PARTICULAR!'
                  : ent.kind === 'COLECTIVO'
                    ? '¡TAXI COLECTIVO!'
                    : '¡MICROBÚS EN PISTA!';
          this.damagePlayer(1, msg);
          if (ent.kind === 'DELIVERY_MOTO') {
            this.triggerDrivingShout(true);
          }
        }
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.checkStageClear();

    if (this.time - this.lastHudEmit > 0.065) {
      this.emitHud(false);
    }
  }

  private updateLadderMode(dt: number, input: InputState): void {
    this.activeTool = 'HOSE';
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const extDir = (input.up ? 1 : 0) - (input.down ? 1 : 0);

    if (moveDir !== 0) {
      this.facing = moveDir > 0 ? 1 : -1;
    }

    // Move ladder truck horizontally & telescope ladder vertically
    this.px = Math.max(54, Math.min(this.level.width - 54, this.px + moveDir * 185 * dt));
    this.ladderHeight = Math.max(30, Math.min(210, this.ladderHeight + extDir * 145 * dt));
    this.py = 336 - this.ladderHeight;
    this.ladderAimOffsetX += (moveDir * 8 - this.ladderAimOffsetX) * Math.min(1, dt * 10);
    this.animTime += dt;

    // Hose spray & pressure management on aerial ladder
    const wantsSpray = (input.actionHeld || input.jumpHeld) && this.hurtTimer <= 0;
    if (wantsSpray && !this.hosePressureLockout && this.hosePressure > 0) {
      this.spraying = true;
      this.hosePressure = Math.max(0, this.hosePressure - 8.5 * dt);
      if (this.hosePressure <= 0) {
        this.hosePressure = 0;
        this.hosePressureLockout = true;
        this.spraying = false;
        soundFX.setHoseSpraying(false);
        soundFX.playMetalImpact();
        this.addFloatingText(this.px, this.py - 54, '¡BAJA DE PRESIÓN!', '#38bdf8');
      }
    } else {
      this.spraying = false;
      if (wantsSpray && this.hosePressureLockout && (input.actionJustPressed || input.jumpJustPressed)) {
        this.addFloatingText(this.px, this.py - 52, '¡SIN PRESIÓN!', '#fb923c');
      }
    }
    soundFX.setHoseSpraying(this.spraying);

    if (!this.spraying) {
      const recoveryRate = this.hosePressureLockout ? 36 : 54;
      this.hosePressure = Math.min(this.maxHosePressure, this.hosePressure + recoveryRate * dt);
      if (this.hosePressureLockout && this.hosePressure >= 40) {
        this.hosePressureLockout = false;
        this.addFloatingText(this.px, this.py - 52, '¡PRESIÓN LISTA!', '#7dd3fc');
      }
    }

    // Water stream targets the window/roof row immediately ABOVE the firefighter's helmet!
    const impactX = this.px + this.ladderAimOffsetX;
    const impactY = this.py - 72;

    if (this.spraying) {
      // Mist & steam droplets at facade target
      if (Math.random() < 0.72) {
        this.spawnParticle(
          impactX + (Math.random() - 0.5) * 20,
          impactY + (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 72,
          -26 - Math.random() * 48,
          '#bae6fd',
          'SPLASH',
          3,
          0.34,
          170
        );
      }
    }

    // Update burning building grid cells (cooling, slow re-ignition, slower strategic spreading)
    const buildings = this.level.ladderBuildings ?? [];
    for (const c of this.ladderCells) {
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);

      if (c.heat <= 0) continue;

      const cx = c.x + c.width * 0.5;
      const cy = c.y + c.height * 0.5;

      // Douse cell in the row directly above the firefighter's head
      let beingSprayed = false;
      if (this.spraying) {
        const dist = Math.hypot(cx - impactX, cy - impactY);
        if (dist <= 38) {
          beingSprayed = true;
          const coolRate = dist <= 22 ? 58 : 30;
          c.heat = Math.max(0, c.heat - coolRate * dt);
          c.hitFlash = 0.08;
          if (Math.random() < 0.45) {
            this.spawnParticle(
              cx + (Math.random() - 0.5) * c.width,
              cy + (Math.random() - 0.5) * c.height,
              (Math.random() - 0.5) * 40,
              -36 - Math.random() * 32,
              '#e2e8f0',
              'SMOKE',
              5,
              0.55,
              -15
            );
          }
          if (c.heat <= 0) {
            c.heat = 0;
            c.charred = true;
            soundFX.playExtinguish();
            const { totalPts } = this.awardComboPoints(cx, c.y, 150);
            this.addFloatingText(cx, c.y, `¡APAGADO! +${totalPts}`, '#7dd3fc');
            this.air = Math.min(this.maxAir, this.air + 3.5);
            for (let i = 0; i < 14; i++) {
              this.spawnParticle(
                c.x + Math.random() * c.width,
                c.y + Math.random() * c.height,
                (Math.random() - 0.5) * 65,
                -30 - Math.random() * 45,
                i % 2 === 0 ? '#e2e8f0' : '#94a3b8',
                'SMOKE',
                6,
                0.7,
                -10
              );
            }
            continue;
          }
        }
      }

      // Neglected active fires gently regain heat if left half-cooled
      if (!beingSprayed && c.heat >= 25 && c.heat < 100) {
        c.heat = Math.min(100, c.heat + 1.1 * dt);
      }

      // Smoke & SNES flame particles on active windows
      c.smokeTimer -= dt;
      if (c.smokeTimer <= 0) {
        c.smokeTimer = 0.16 + Math.random() * 0.18;
        this.spawnParticle(
          c.x + Math.random() * c.width,
          c.y,
          (Math.random() - 0.5) * 22,
          -34 - Math.random() * 24,
          Math.random() > 0.45 ? '#334155' : '#475569',
          'SMOKE',
          9,
          1.15,
          -10
        );
      }

      if (Math.abs(cx - this.px) < 420 && Math.random() < Math.min(0.45, dt * 10)) {
        this.spawnParticle(
          c.x + Math.random() * c.width,
          c.y + Math.random() * (c.height * 0.7),
          (Math.random() - 0.5) * 35,
          -35 - Math.random() * 35,
          SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)],
          'SPARK',
          2,
          0.55,
          -12
        );
      }

      // Occasional falling ember from roaring upper-story fires
      if (c.heat >= 74 && Math.abs(cx - this.px) < 380 && Math.random() < dt * 0.1) {
        this.spawnEmber(
          cx + (Math.random() - 0.5) * 16,
          c.y + c.height * 0.5,
          (Math.random() - 0.5) * 34,
          46 + Math.random() * 32,
          327
        );
      }

      // Direct flame touch hurts firefighter if basket lingers directly inside roaring blaze
      if (c.heat >= 62 && !beingSprayed) {
        const pTop = this.py - 50;
        if (
          this.px + 10 > c.x + 2 &&
          this.px - 10 < c.x + c.width - 2 &&
          this.py > c.y - 6 &&
          pTop < c.y + c.height
        ) {
          this.damagePlayer(1, '¡QUEMADURA!');
        }
      }

      // Balanced fire propagation to neighboring windows / roof dormers
      if (c.heat >= 55 && !beingSprayed) {
        c.spreadTimer -= dt * (0.42 + 0.45 * (c.heat / 100));
        if (c.spreadTimer <= 0) {
          c.spreadTimer = 10.5 + Math.random() * 5.0;
          const bDef = buildings[c.buildingIdx];
          const candidates: LadderCell[] = [];
          for (const n of this.ladderCells) {
            if (n.heat >= 22) continue;
            if (n.buildingIdx === c.buildingIdx) {
              const dc = Math.abs(n.col - c.col);
              const dr = n.row - c.row;
              if (dc === 0 && dr === -1) {
                candidates.push(n, n);
              } else if ((dc === 1 && dr === 0) || (dc === 0 && dr === 1)) {
                candidates.push(n);
              }
            } else if (c.heat >= 88 && bDef) {
              const adjacentLeft = n.buildingIdx === c.buildingIdx - 1 && c.col === 0 && n.col >= (buildings[n.buildingIdx]?.cols ?? 1) - 1;
              const adjacentRight = n.buildingIdx === c.buildingIdx + 1 && c.col === bDef.cols - 1 && n.col === 0;
              if ((adjacentLeft || adjacentRight) && Math.abs(n.row - c.row) <= 1) {
                candidates.push(n);
              }
            }
          }
          if (candidates.length > 0) {
            const target = candidates[Math.floor(Math.random() * candidates.length)];
            target.heat = 42;
            target.charred = false;
            target.spreadTimer = 11.0 + Math.random() * 4.5;
            if (Math.abs(target.x - this.px) < 360) {
              this.addFloatingText(target.x + target.width / 2, target.y - 4, '¡SE PROPAGA!', '#fb923c', 0.9, 0.9);
            }
          }
        }
      }
    }

    // Update falling embers vs firefighter on ladder
    for (const e of this.embers) {
      if (!e.active) continue;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 80 * dt;
      e.life -= dt;
      if (Math.random() < 0.35) {
        this.spawnParticle(e.x, e.y, 0, -14, '#fb923c', 'FLAME', 3, 0.22);
      }
      if (e.life <= 0 || e.y >= e.maxY) {
        this.spawnParticle(e.x, e.maxY - 2, (Math.random() - 0.5) * 42, -36, '#facc15', 'SPARK', 3, 0.28, 180);
        e.active = false;
        continue;
      }
      if (Math.abs(e.x - this.px) < 15 && e.y >= this.py - 56 && e.y <= this.py) {
        e.active = false;
        this.damagePlayer(1, '¡BRASA!');
      }
    }

    // Update window grannies in aerial ladder stage too
    this.updateWindowGrannies(dt, this.spraying ? { x: impactX, y: impactY } : null);

    // Update pooled particles & floating text
    for (const p of this.particles) {
      if (!p.active) continue;
      if (p.kind === 'SPARK') {
        p.vx += (Math.random() - 0.5) * 85 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Smooth horizontal camera pan following aerial ladder
    const prevCamX = this.cameraX;
    const targetCamX = Math.max(0, Math.min(this.level.width - V_WIDTH, this.px - V_WIDTH * 0.5));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 8);
    this.weather.update(dt, this.cameraX - prevCamX);

    this.checkStageClear();

    if (this.time - this.lastHudEmit > 0.065) {
      this.emitHud(false);
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const isLadder = this.level.mode === 'LADDER';
    const isTopDownDriving = this.level.mode === 'TOPDOWN_DRIVING';
    const isDriving = isTopDownDriving;
    const isGersa = this.level.mode === 'UNDERWATER';
    const isUsar = this.level.mode === 'USAR';
    const totalFireHp = isLadder
      ? this.ladderInitialHeat
      : this.fires.reduce((s, f) => s + f.maxHp, 0) + (this.boss ? this.boss.maxHp : 0);
    const currentFireHp = isLadder
      ? this.ladderCells.reduce((s, c) => s + c.heat, 0)
      : this.fires.reduce((s, f) => s + (f.extinguished ? 0 : Math.max(0, f.hp)), 0) +
        (this.boss && !this.boss.defeated ? Math.max(0, this.boss.hp) : 0);

    const isVehicleRescue = this.level.biome === 'VEHICLE_RESCUE';
    const kittensRescued = this.rescues.filter((r) => r.kind === 'KITTEN' && r.rescued).length;
    const kittensTotal = this.rescues.filter((r) => r.kind === 'KITTEN').length;
    const usarVictimsRescued = isUsar ? this.usarRubblePiles.filter((p) => p.hasVictim && p.rescued).length : 0;
    const usarVictimsTotal = isUsar ? this.usarRubblePiles.filter((p) => p.hasVictim).length : 0;
    const usarShoredCount = isUsar ? this.usarShoringSpots.filter((s) => s.shored).length : 0;
    const usarShoredTotal = isUsar ? this.usarShoringSpots.length : 0;
    const usarRemainingPct =
      isUsar && usarVictimsTotal > 0
        ? Math.round(((usarVictimsTotal - usarVictimsRescued) / usarVictimsTotal) * 100)
        : 0;

    const civiliansRescued = isGersa
      ? this.gersaTargets.filter((t) => t.rescued).length
      : isUsar
        ? usarVictimsRescued
        : isVehicleRescue
          ? this.crashVehicles.filter((v) => v.hasTrappedVictim && v.victimRescued).length
          : this.rescues.filter((r) => r.kind === 'CIVILIAN' && r.rescued).length;
    const civiliansTotal = isGersa
      ? this.gersaTargets.length
      : isUsar
        ? usarVictimsTotal
        : isVehicleRescue
          ? this.crashVehicles.filter((v) => v.hasTrappedVictim).length
          : this.rescues.filter((r) => r.kind === 'CIVILIAN').length;

    const gersaTargetsRescued = isGersa ? this.gersaTargets.filter((t) => t.rescued).length : 0;
    const gersaTargetsTotal = isGersa ? this.gersaTargets.length : 0;
    const gersaDepthM = isGersa
      ? Math.max(0, Math.round(((this.py - GERSA_WATERLINE_Y) / Math.max(1, GERSA_SEABED_Y - GERSA_WATERLINE_Y)) * 18))
      : 0;
    const gersaRemainingPct =
      isGersa && gersaTargetsTotal > 0
        ? Math.round(((gersaTargetsTotal - gersaTargetsRescued) / gersaTargetsTotal) * 100)
        : 0;

    const rescueVehiclesTotal = this.crashVehicles.filter(
      (v) => v.needsStabilization || v.hasTrappedVictim
    ).length;
    const rescueVehiclesRemaining = this.crashVehicles.filter(
      (v) => (v.needsStabilization && !v.stabilized) || (v.hasTrappedVictim && !v.victimRescued)
    ).length;

    const drivingProgressPct = isDriving
      ? Math.min(100, Math.round((this.drivingDistance / Math.max(1, this.drivingTargetDistance)) * 100))
      : 0;
    const drivingDistanceRemainingM = isDriving
      ? Math.max(0, Math.round(this.drivingTargetDistance - this.drivingDistance))
      : 0;
    const drivingHornCooldownPct = isDriving
      ? Math.max(0, Math.min(100, Math.round((1 - this.drivingHornCooldown / 0.72) * 100)))
      : 100;

    return {
      screen: this.screen,
      levelIndex: this.levelIndex,
      levelCode: this.level.code,
      levelName: this.level.name,
      hp: this.hp,
      maxHp: this.maxHp,
      air: Math.round(this.air),
      maxAir: this.maxAir,
      hosePressure: Math.round(this.hosePressure),
      hosePressureLockout: this.hosePressureLockout,
      activeTool: this.activeTool,
      kittensRescued,
      kittensTotal,
      civiliansRescued,
      civiliansTotal,
      fireRemainingPct: isDriving
        ? 100 - drivingProgressPct
        : isGersa
          ? gersaRemainingPct
          : isUsar
            ? usarRemainingPct
            : currentFireHp <= 0
              ? 0
              : Math.min(100, Math.max(1, Math.round((currentFireHp / Math.max(1, totalFireHp)) * 100))),
      score: this.score,
      timeRemaining: Math.ceil(this.stageTimeRemaining),
      comboCount: this.comboCount,
      comboMultiplier: this.getComboMultiplier(),
      comboTimerPct: this.comboTimer > 0 ? Math.min(100, Math.round((this.comboTimer / 6.5) * 100)) : 0,
      isHazmat: this.level.biome === 'PORT_HAZMAT',
      hazmatLeaksRemaining: this.hazmatLeaks.filter((l) => !l.sealed).length,
      hazmatLeaksTotal: this.hazmatLeaks.length,
      hazmatWorkersRemaining: this.hazmatWorkers.filter((w) => w.state === 'CONTAMINATED').length,
      hazmatWorkersTotal: this.hazmatWorkers.length,
      isVehicleRescue,
      rescueVehiclesRemaining,
      rescueVehiclesTotal,
      isDriving,
      isTopDownDriving,
      drivingSpeedKmh: Math.round(this.drivingSpeed),
      drivingProgressPct,
      drivingDistanceRemainingM,
      drivingHornCooldownPct,
      isGersa,
      gersaTargetsRescued,
      gersaTargetsTotal,
      gersaDepthM,
      isUsar,
      usarVictimsRescued,
      usarVictimsTotal,
      usarShoredCount,
      usarShoredTotal,
      usarQuakeState: this.usarQuakeState,
      usarQuakeCountdown: Math.max(0, Math.ceil(this.usarQuakeTimer)),
      bossHpPct: this.boss && !this.boss.defeated ? Math.max(0, Math.round((this.boss.hp / this.boss.maxHp) * 100)) : null,
      bossName: this.boss && !this.boss.defeated ? this.boss.name : null,
      statusBanner: this.statusBanner,
      stageStats: this.stageStats,
    };
  }

  private emitHud(force: boolean): void {
    if (force || this.time - this.lastHudEmit >= 0.06) {
      this.lastHudEmit = this.time;
      this.onHudUpdate(this.getHudSnapshot());
    }
  }

  public render(ctx: CanvasRenderingContext2D, input: InputState): void {
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(Math.round(sx), Math.round(sy));
    }

    if (this.level.mode === 'TOPDOWN_DRIVING') {
      this.renderTopDownDrivingMode(ctx);
      ctx.restore();
      return;
    }

    if (this.level.mode === 'UNDERWATER') {
      this.renderGersaMode(ctx, input);
      ctx.restore();
      return;
    }

    if (this.level.mode === 'USAR') {
      this.renderUsarMode(ctx, input);
      ctx.restore();
      return;
    }

    if (this.level.mode === 'LADDER') {
      this.renderLadderMode(ctx);
      ctx.restore();
      return;
    }

    // 1. Background & Valparaíso parallax hills / WUI / Forest / 3-floor interior
    drawValparaisoBackground(
      ctx,
      this.cameraX,
      this.level.skyTop,
      this.level.skyBottom,
      this.level.isInterior,
      this.level.width,
      this.cameraY,
      this.level.stairs ?? [],
      this.time,
      this.level.biome ?? 'URBAN'
    );
    this.weather.renderSkyOverlay(ctx);
    this.weather.renderBackgroundFog(ctx);

    // 2. Buildings & Port Valparaíso HAZMAT Structures (Ships, Cranes, Containers)
    for (const ps of this.portStructures) {
      drawPortStructure(ctx, ps, this.cameraX, this.time);
    }
    for (const b of this.level.buildings) {
      drawBuilding(ctx, b, this.cameraX);
    }

    // 2.5 Random Elderly Women yelling from building windows
    for (const g of this.grannies) {
      drawWindowGranny(ctx, g, this.cameraX, this.time, this.cameraY);
    }

    // 3. Street props & overhead utility wires
    for (const prop of this.props) {
      drawProp(ctx, prop, this.cameraX);
    }
    drawOverheadWires(ctx, this.props, this.cameraX);

    // 3.5 Sidewalk fleeing civilians running away from nearby fire hazards (proportionate SNES scale)
    for (const r of this.bgRunners) {
      drawBackgroundRunner(
        ctx,
        r.x - this.cameraX,
        SIDEWALK_Y + 2 + r.lane * 3,
        r.facing,
        r.phase,
        r.scale,
        r.panicking,
        r.shirtColor
      );
    }

    // 3.8 Interior 3-floor carpeted staircases (Level 1-5)
    if (this.level.isInterior && this.level.stairs && this.level.stairs.length > 0) {
      const brokenIds = new Set(this.obstacles.filter((o) => o.broken).map((o) => o.id));
      drawInteriorStairs(ctx, this.level.stairs, brokenIds, this.cameraX, this.cameraY, this.time);
    }

    // 4. Obstacles & Port HAZMAT Leaks + Contaminated Port Workers
    for (const obs of this.obstacles) {
      drawObstacle(
        ctx,
        obs,
        this.cameraX,
        this.time,
        this.level.isInterior,
        this.cameraY,
        this.level.biome ?? 'URBAN'
      );
    }
    for (const leak of this.hazmatLeaks) {
      drawHazmatLeak(ctx, leak, this.cameraX, this.time);
    }
    for (const worker of this.hazmatWorkers) {
      drawPortWorker(ctx, worker, this.cameraX, this.time);
    }

    // 5. Rescues (Civilians in windows/doors, Orange kittens & Crashed highway vehicles)
    for (const v of this.crashVehicles) {
      drawCrashVehicle(ctx, v, this.cameraX, this.time, this.isVehicleBurning(v));
    }
    for (const r of this.rescues) {
      const isLocked = Boolean(
        r.lockedByObstacleId && this.obstacles.some((o) => o.id === r.lockedByObstacleId && !o.broken)
      );
      const isBlockedByFire = Boolean(
        r.blockedByFireId && this.fires.some((f) => f.id === r.blockedByFireId && !f.extinguished)
      );
      drawRescueTarget(ctx, r, this.cameraX, this.time, isLocked, isBlockedByFire, this.cameraY);
    }

    // 6. Fires (flaming windows, burning trees, debris) & charred extinguished windows
    for (const f of this.fires) {
      const sx = Math.round(f.x - this.cameraX);
      const sy = Math.round(f.y - this.cameraY);
      if (sx + f.width < -20 || sx > V_WIDTH + 20) continue;
      if (sy + f.height < -40 || sy > V_HEIGHT + 40) continue;
      if (f.extinguished) {
        if (!this.level.isInterior && f.kind !== 'TREE' && f.kind !== 'CROWN_FIRE' && f.kind !== 'BUSH_FIRE') {
          drawScorchedMark(ctx, sx, sy, f.width, f.height);
        }
        continue;
      }
      const intensity = Math.max(0.25, f.hp / f.maxHp);
      drawFireEffect(ctx, sx, sy, f.width, f.height, intensity, this.time, f.kind);
    }

    // 7. Boss Inferno Core (Level 1-5)
    if (this.boss) {
      drawBossInferno(ctx, this.boss, this.cameraX, this.time, this.cameraY);
    }

    // 8. Chilean Food & SCBA Air Pickup Items (skip items hidden behind unbroken supply doors)
    for (const it of this.items) {
      if (it.collected) continue;
      const isHiddenInside = Boolean(
        it.lockedByObstacleId && this.obstacles.some((o) => o.id === it.lockedByObstacleId && !o.broken)
      );
      if (isHiddenInside) continue;
      const sx = it.x - this.cameraX;
      const sy = it.y - this.cameraY;
      if (sx < -30 || sx > V_WIDTH + 30 || sy < -40 || sy > V_HEIGHT + 40) continue;
      drawPickupItem(ctx, it.kind, sx, sy, it.bobPhase, this.time);
    }

    // 9. Agitators (non-lethal street troublemakers)
    for (const ag of this.agitators) {
      drawAgitator(ctx, ag, this.cameraX, this.cameraY);
    }

    // 10. Physical trailing fire hose behind EDB!
    this.drawTrailingHose(ctx, input.down && this.grounded);

    // 11. Protagonist EDB
    const playerScreenX = this.px - this.cameraX;
    const playerScreenY = this.py - this.cameraY;
    const isCrouching = input.down && this.grounded;
    const anim = this.getPlayerAnim(isCrouching);

    const attackProgress = this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0;

    drawFirefighter(ctx, playerScreenX, playerScreenY, {
      facing: this.facing,
      anim,
      animTime: this.animTime,
      tool: this.activeTool,
      aimUp: input.up,
      spraying: this.spraying,
      attackProgress,
      invulnTimer: this.invulnTimer,
      suitVariant:
        this.level.biome === 'PORT_HAZMAT'
          ? 'HAZMAT_LIME'
          : this.level.biome === 'VEHICLE_RESCUE'
            ? 'RESCUE_ORANGE'
            : 'TURNOUT',
      deconSpraying: this.deconSpraying,
    });

    if (this.radioDispatchTimer > 0) {
      drawSpeechBubble(ctx, playerScreenX, Math.round(playerScreenY - 84), 'Central, emergencia controlada');
    } else if (this.playerSpeechTimer > 0 && this.playerSpeechText) {
      drawSpeechBubble(ctx, playerScreenX, Math.round(playerScreenY - 84), this.playerSpeechText);
    }

    // 12. Pressurized Water Stream / Decon Mist Cone + Water Drops
    if (this.spraying) {
      const nozzle = getHoseNozzleTip(playerScreenX, playerScreenY, {
        facing: this.facing,
        anim,
        animTime: this.animTime,
        aimUp: input.up,
        spraying: this.spraying,
      });
      this.drawWaterBeam(ctx, nozzle.x, nozzle.y, nozzle.angle);
    } else if (this.deconSpraying) {
      const tip = getDeconNozzleTip(playerScreenX, playerScreenY, {
        facing: this.facing,
        anim,
        animTime: this.animTime,
        spraying: false,
      });
      this.drawDeconSprayBeam(ctx, tip.x, tip.y);
    }
    for (const d of this.waterDrops) {
      if (!d.active) continue;
      const sx = Math.round(d.x - this.cameraX);
      const sy = Math.round(d.y - this.cameraY);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx - 1, sy - 1, d.size, d.size);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 1, 1);
    }

    // 13. Falling Embers (16-bit SNES strobing fiery cores & pixel trails)
    const emberTick = Math.floor(this.time * 24);
    for (const e of this.embers) {
      if (!e.active) continue;
      const sx = Math.round(e.x - this.cameraX);
      const sy = Math.round(e.y - this.cameraY);
      const flicker = (emberTick + Math.round(e.x)) % 3;
      // Trailing hot spark pixel opposite velocity
      ctx.fillStyle = flicker === 0 ? '#dc2626' : '#f97316';
      ctx.fillRect(sx - Math.round(Math.sign(e.vx) * 2), sy - 5, 2, 2);
      ctx.fillStyle = flicker === 1 ? '#b91c1c' : '#dc2626';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.fillStyle = flicker === 2 ? '#fb923c' : '#facc15';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = flicker === 0 ? '#ffffff' : '#fef9c3';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }

    // 14. Pooled Particles (SNES flickering flames, glowing embers, smoke, wood splinters, splashes, stars)
    const sparkTick = Math.floor(this.time * 28);
    for (const p of this.particles) {
      if (!p.active) continue;
      const sx = Math.round(p.x - this.cameraX);
      const sy = Math.round(p.y - this.cameraY);
      const ratio = Math.max(0.15, p.life / p.maxLife);
      if (p.kind === 'FLAME') {
        ctx.globalAlpha = Math.min(1, Math.ceil(ratio * 4) / 4);
        ctx.fillStyle = p.color;
        const half = Math.floor(p.size / 2);
        ctx.fillRect(sx - half, sy - half, p.size, p.size);
        if (p.size >= 3 && ratio > 0.35) {
          ctx.fillStyle = (sparkTick + sx) % 2 === 0 ? '#fef9c3' : '#facc15';
          ctx.fillRect(sx, sy, Math.max(1, p.size - 2), Math.max(1, p.size - 2));
        }
      } else if (p.kind === 'SPARK') {
        ctx.globalAlpha = Math.min(1, Math.ceil(ratio * 4) / 4);
        const glint = (sparkTick + sx + sy) % 3 === 0;
        if (glint) {
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(sx - 1, sy - 1, p.size + 2, p.size + 2);
        }
        ctx.fillStyle = p.color;
        const half = Math.floor(p.size / 2);
        ctx.fillRect(sx - half, sy - half, p.size, p.size);
        if (glint) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 1, 1);
        }
      } else {
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - Math.floor(p.size / 2), sy - Math.floor(p.size / 2), p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;

    // 14.5 Foreground Valparaíso street mist, coastal rain & splashes
    this.weather.renderForegroundWeather(ctx);

    // 15. Floating Score & Rescue Callouts
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const sx = Math.round(ft.x - this.cameraX);
      const sy = Math.round(ft.y - this.cameraY);
      const scale = ft.scale ?? 1;
      ctx.save();
      ctx.translate(sx, sy);
      if (scale !== 1) {
        ctx.scale(scale, scale);
      }
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, 1, 1);
      ctx.fillText(ft.text, -1, 0);
      ctx.fillText(ft.text, 0, -1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left';

    // 16. Guidance pointer when all fires are out or HAZMAT leaks/contaminated workers remain
    const remainingFires = this.fires.filter((f) => !f.extinguished);
    const remainingRescues = this.rescues.filter((r) => !r.rescued);
    const remainingLeaks = this.hazmatLeaks.filter((l) => !l.sealed);
    const remainingWorkers = this.hazmatWorkers.filter((w) => w.state === 'CONTAMINATED');
    const remainingRescueVehicles = this.crashVehicles.filter(
      (v) => (v.needsStabilization && !v.stabilized) || (v.hasTrappedVictim && !v.victimRescued)
    );
    if (remainingFires.length === 0 && remainingRescues.length > 0 && !this.boss?.active) {
      const target = remainingRescues[0];
      const label =
        this.level.isInterior && target.y < this.py - 60
          ? '↑ SUBIR ESCALERA (RESCATE)'
          : target.x > this.px
            ? '¡RESCATE PENDIENTE →!'
            : '¡← RESCATE PENDIENTE!';
      this.drawGuidanceArrow(ctx, label);
    } else if (remainingFires.length === 0 && remainingRescueVehicles.length > 0) {
      const target = remainingRescueVehicles.reduce((best, v) =>
        Math.abs(v.x + v.width / 2 - this.px) < Math.abs(best.x + best.width / 2 - this.px) ? v : best
      );
      const targetX = target.x + target.width / 2;
      if (Math.abs(targetX - this.px) > 150) {
        this.drawGuidanceArrow(ctx, targetX > this.px ? '¡RESCATE VEHICULAR →!' : '¡← RESCATE VEHICULAR!');
      }
    } else if (remainingFires.length === 0 && remainingLeaks.length > 0) {
      const target = remainingLeaks.reduce((best, l) =>
        Math.abs(l.x - this.px) < Math.abs(best.x - this.px) ? l : best
      );
      this.drawGuidanceArrow(ctx, target.x > this.px ? '¡TAPONEAR FUGA →!' : '¡← TAPONEAR FUGA!');
    } else if (remainingFires.length === 0 && remainingWorkers.length > 0) {
      const target = remainingWorkers.reduce((best, w) =>
        Math.abs(w.x - this.px) < Math.abs(best.x - this.px) ? w : best
      );
      if (Math.abs(target.x - this.px) > 150) {
        this.drawGuidanceArrow(ctx, target.x > this.px ? '¡DESCONTAMINAR →!' : '¡← DESCONTAMINAR!');
      }
    } else if (remainingFires.length > 0) {
      const nearest = remainingFires.reduce((best, f) =>
        Math.abs(f.x - this.px) + Math.abs(f.y + f.height - this.py) <
        Math.abs(best.x - this.px) + Math.abs(best.y + best.height - this.py)
          ? f
          : best
      );
      if (this.level.isInterior && nearest.y + nearest.height < this.py - 60) {
        this.drawGuidanceArrow(ctx, '↑ SUBIR AL PISO SUPERIOR');
      } else if (Math.abs(nearest.x - this.px) > 360) {
        const dir = nearest.x > this.px ? 'FUEGO →' : '← FUEGO';
        this.drawGuidanceArrow(ctx, dir);
      }
    } else if (this.boss && this.boss.active && !this.boss.defeated && this.py > 100) {
      this.drawGuidanceArrow(ctx, '↑ SUBIR AL PISO 3 (JEFE)');
    }

    ctx.restore();
  }

  private renderTopDownDrivingMode(ctx: CanvasRenderingContext2D): void {
    drawTopDownDrivingScene(ctx, {
      playerX: this.topDownPlayerX,
      playerY: this.topDownPlayerY,
      playerAngle: this.topDownPlayerAngle,
      speedKmh: this.drivingSpeed,
      braking: this.drivingBraking,
      hornTimer: this.drivingHornTimer,
      shoutTimer: this.drivingShoutTimer,
      shoutText: '¡Córrete ctm!',
      invulnTimer: this.invulnTimer,
      time: this.time,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      distance: this.drivingDistance,
      targetDistance: this.drivingTargetDistance,
      trackPoints: this.topDownTrack,
      props: this.topDownProps,
      traffic: this.topDownTraffic,
      sampleTrackAtDist: this.sampleTopDownTrackAtDist,
    });

    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const sx = Math.round(ft.x);
      const sy = Math.round(ft.y);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, sx + 1, sy + 1);
      ctx.fillText(ft.text, sx - 1, sy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.textAlign = 'left';
  }

  private renderLadderMode(ctx: CanvasRenderingContext2D): void {
    const buildings = this.level.ladderBuildings ?? [];
    drawLadderBackdrop(ctx, this.cameraX, this.level.skyTop, this.level.skyBottom, this.time);

    for (let i = 0; i < buildings.length; i++) {
      drawLadderBuildingFacade(ctx, buildings[i], i, this.ladderCells, this.cameraX, this.time);
    }

    for (const g of this.grannies) {
      drawWindowGranny(ctx, g, this.cameraX, this.time);
    }

    const screenX = this.px - this.cameraX;
    const ladderTopY = 336 - this.ladderHeight;
    const impactScreenX = screenX + this.ladderAimOffsetX;
    const impactScreenY = ladderTopY - 72; // Targets the row immediately above firefighter's head
    const nozzleScreenX = screenX + 11;
    const nozzleScreenY = ladderTopY - 58;

    // Real Fire Ladder Truck + Telescopic Ladder + Back-View Firefighter
    drawTelescopicLadderAndBackFirefighter(ctx, {
      screenX,
      ladderTopY,
      streetY: 336,
      truckFacing: this.facing,
      animTime: this.animTime,
      spraying: this.spraying,
      aimOffsetX: this.ladderAimOffsetX,
      invulnTimer: this.invulnTimer,
    });

    // Drawn AFTER firefighter so the high-pressure water arc above his shoulder & head is 100% visible!
    drawLadderWaterJet(
      ctx,
      nozzleScreenX,
      nozzleScreenY,
      impactScreenX,
      impactScreenY,
      this.spraying,
      this.time
    );

    if (this.radioDispatchTimer > 0) {
      drawSpeechBubble(ctx, screenX, Math.round(ladderTopY - 78), 'Central, fuego controlado en altura');
    } else if (this.playerSpeechTimer > 0 && this.playerSpeechText) {
      drawSpeechBubble(ctx, screenX, Math.round(ladderTopY - 78), this.playerSpeechText);
    }

    // Falling embers
    const emberTick = Math.floor(this.time * 24);
    for (const e of this.embers) {
      if (!e.active) continue;
      const sx = Math.round(e.x - this.cameraX);
      const sy = Math.round(e.y);
      const flicker = (emberTick + Math.round(e.x)) % 3;
      ctx.fillStyle = flicker === 0 ? '#dc2626' : '#f97316';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }

    // Particles (smoke, sparks, splashes)
    for (const p of this.particles) {
      if (!p.active) continue;
      const sx = Math.round(p.x - this.cameraX);
      const sy = Math.round(p.y);
      ctx.globalAlpha = Math.max(0.15, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - Math.floor(p.size / 2), sy - Math.floor(p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating score & spread callouts
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const sx = Math.round(ft.x - this.cameraX);
      const sy = Math.round(ft.y);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, sx + 1, sy + 1);
      ctx.fillText(ft.text, sx - 1, sy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.textAlign = 'left';

    // Offscreen fire guidance pointer + Dräger-style MONITOR DE FOCOS radar
    const activeCells = this.ladderCells.filter((c) => c.heat > 0);
    if (activeCells.length > 0) {
      const nearest = activeCells.reduce((best, c) =>
        Math.abs(c.x - this.px) < Math.abs(best.x - this.px) ? c : best
      );
      if (Math.abs(nearest.x - this.px) > 310) {
        this.drawGuidanceArrow(ctx, nearest.x > this.px ? 'FUEGO →' : '← FUEGO');
      }
    }

    drawLadderMonitoringRadar(ctx, buildings, this.ladderCells, this.cameraX, this.level.width, this.time);
  }

  private drawTrailingHose(ctx: CanvasRenderingContext2D, crouching: boolean): void {
    const startX = Math.max(-50, this.level.hydrantX - this.cameraX);
    const endX = this.px - this.cameraX - this.facing * 6;
    const endY = (crouching ? this.py - 16 : this.py - 24) - this.cameraY;

    const tracePath = () => {
      ctx.beginPath();
      if (!this.level.isInterior || this.py > 265) {
        const gY = GROUND_Y - 3 - this.cameraY;
        ctx.moveTo(startX, gY);
        ctx.lineTo(endX - this.facing * 48, gY);
        ctx.quadraticCurveTo(endX - this.facing * 18, gY + 2, endX, endY);
      } else {
        // Route charged hose line up Piso 1 -> Piso 2 -> Piso 3 staircases!
        const p1Y = 315 - this.cameraY;
        const p2Y = 171 - this.cameraY;
        const p3Y = 27 - this.cameraY;
        const s1BottomX = 1350 - this.cameraX;
        const s1TopX = 1190 - this.cameraX;
        const s2BottomX = 115 - this.cameraX;
        const s2TopX = 275 - this.cameraX;

        ctx.moveTo(startX, p1Y);
        ctx.lineTo(s1BottomX, p1Y);
        if (this.py > 180 && this.px >= 1170) {
          ctx.lineTo(endX, endY);
        } else if (this.py > 105) {
          ctx.lineTo(s1TopX, p2Y);
          ctx.lineTo(endX - this.facing * 32, p2Y);
          ctx.quadraticCurveTo(endX - this.facing * 12, p2Y + 2, endX, endY);
        } else {
          ctx.lineTo(s1TopX, p2Y);
          ctx.lineTo(s2BottomX, p2Y);
          if (this.py > 38) {
            ctx.lineTo(endX, endY);
          } else {
            ctx.lineTo(s2TopX, p3Y);
            ctx.lineTo(endX - this.facing * 32, p3Y);
            ctx.quadraticCurveTo(endX - this.facing * 12, p3Y + 2, endX, endY);
          }
        }
      }
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f1219';
    ctx.lineWidth = 6;
    tracePath();
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    tracePath();
    ctx.stroke();
  }

  private getPlayerAnim(isCrouching: boolean): Parameters<typeof drawFirefighter>[3]['anim'] {
    if (this.hurtTimer > 0) return 'HURT';
    if (this.celebrateTimer > 0) return 'CELEBRATE';
    if (this.attackTimer > 0) return this.activeTool === 'AXE' ? 'AXE' : 'HALLIGAN';
    if (isCrouching) return 'CROUCH';
    if (Math.abs(this.pvx) > 95) return 'RUN';
    if (Math.abs(this.pvx) > 12) return 'WALK';
    return 'IDLE';
  }

  private drawWaterBeam(
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    angle: number
  ): void {
    const len = 175;
    const endX = startX + Math.cos(angle) * this.facing * len;
    const endY = startY + Math.sin(angle) * len + Math.sin(this.time * 40) * 1.5;

    // Tapered pressurized water cone aligned straight out of the rotated silver pitón
    const perpX = -Math.sin(angle) * this.facing;
    const perpY = Math.cos(angle);

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(startX + perpX * 2, startY + perpY * 2);
    ctx.lineTo(endX + perpX * 10, endY + perpY * 10);
    ctx.lineTo(endX - perpX * 10, endY - perpY * 10);
    ctx.lineTo(startX - perpX * 2, startY - perpY * 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(startX + perpX * 1, startY + perpY * 1);
    ctx.lineTo(endX + perpX * 6, endY + perpY * 6);
    ctx.lineTo(endX - perpX * 6, endY - perpY * 6);
    ctx.lineTo(startX - perpX * 1, startY - perpY * 1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  private drawDeconSprayBeam(
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number
  ): void {
    const len = 132;
    const endX = startX + this.facing * len;
    const flutter = Math.sin(this.time * 36) * 2.5;
    const endY = startY + flutter;

    ctx.fillStyle = 'rgba(52, 211, 153, 0.34)';
    ctx.beginPath();
    ctx.moveTo(startX, startY - 2);
    ctx.lineTo(endX, endY - 24);
    ctx.lineTo(endX, endY + 24);
    ctx.lineTo(startX, startY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(167, 243, 208, 0.52)';
    ctx.beginPath();
    ctx.moveTo(startX, startY - 1);
    ctx.lineTo(endX - this.facing * 12, endY - 13);
    ctx.lineTo(endX - this.facing * 12, endY + 13);
    ctx.lineTo(startX, startY + 1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX - this.facing * 26, endY);
    ctx.stroke();
  }

  private drawGuidanceArrow(ctx: CanvasRenderingContext2D, label: string): void {
    if (Math.floor(this.time * 3) % 2 === 0) return;
    ctx.font = 'bold 9px monospace';
    const w = ctx.measureText(label).width + 16;
    const x = V_WIDTH - w - 14;
    const y = 76;
    ctx.fillStyle = '#0f1219';
    ctx.fillRect(x - 1, y - 1, w + 2, 18);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x, y, w, 16);
    ctx.fillStyle = '#0f1219';
    ctx.fillText(label, x + 8, y + 11);
  }

  private populateRandomWindowGrannies(): void {
    this.grannies = [];
    if (
      this.level.biome === 'PORT_HAZMAT' ||
      this.level.biome === 'VEHICLE_RESCUE' ||
      this.level.mode === 'TOPDOWN_DRIVING' ||
      this.level.mode === 'UNDERWATER' ||
      this.level.mode === 'USAR'
    )
      return;
    const candidates: Array<{ x: number; y: number; width: number; height: number; ladderCellId?: string }> = [];

    if (this.level.mode === 'LADDER') {
      for (const c of this.ladderCells) {
        if (c.heat === 0 && c.row >= 1) {
          candidates.push({ x: c.x, y: c.y, width: c.width, height: c.height, ladderCellId: c.id });
        }
      }
    } else if (this.level.buildings.length > 0) {
      for (const b of this.level.buildings) {
        if (b.style === 'MODERNO') continue;
        if (b.floors === 2) {
          const topY = SIDEWALK_Y - 206;
          const count = Math.max(2, Math.floor(b.width / 60));
          const step = b.width / count;
          for (let i = 0; i < count; i++) {
            const wx = Math.round(b.x + step * i + step / 2 - 15);
            candidates.push({ x: wx, y: topY + 26, width: 30, height: 41 });
          }
        }
        if (b.style === 'WOOD_CABIN' || b.style === 'RESIDENTIAL_HOUSE') {
          const h = b.floors === 2 ? 206 : 122;
          const topY = SIDEWALK_Y - h;
          const shopY = topY + h - 68;
          const winW = Math.min(56, Math.max(36, Math.floor(b.width * 0.3)));
          const winX = b.x + 16;
          candidates.push({
            x: winX + Math.round((winW - 32) / 2),
            y: shopY + 8,
            width: 32,
            height: 38,
          });
        }
      }
    }

    // Filter out windows occupied by active fires or rescue civilians
    const valid = candidates.filter((cand) => {
      const cx = cand.x + cand.width / 2;
      const cy = cand.y + cand.height / 2;
      const hitsFire = this.fires.some(
        (f) =>
          cx >= f.x - 18 &&
          cx <= f.x + f.width + 18 &&
          cy >= f.y - 18 &&
          cy <= f.y + f.height + 18
      );
      if (hitsFire) return false;
      const hitsRescue = this.rescues.some(
        (r) => Math.abs(cx - r.x) < 34 && Math.abs(cand.y + cand.height - r.y) < 36
      );
      return !hitsRescue;
    });

    // Fisher-Yates shuffle for true randomness on every attempt
    for (let i = valid.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [valid[i], valid[j]] = [valid[j], valid[i]];
    }

    const minSpacing = this.level.mode === 'LADDER' ? 150 : 210;
    const maxCount = this.level.mode === 'LADDER' ? 3 : 2 + Math.floor(Math.random() * 2);

    for (const cand of valid) {
      if (this.grannies.length >= maxCount) break;
      if (this.grannies.some((existing) => Math.abs(existing.x - cand.x) < minSpacing)) continue;
      this.grannies.push({
        id: `granny_${this.grannies.length}`,
        x: cand.x,
        y: cand.y,
        width: cand.width,
        height: cand.height,
        state: 'HIDDEN',
        wetness: 0,
        maxWetness: 1.0,
        phrase: GRANNY_PHRASES[Math.floor(Math.random() * GRANNY_PHRASES.length)],
        phraseTimer: 2.6 + Math.random() * 1.2,
        cooldownTimer: 0.3 + Math.random() * 1.2,
        retreatTimer: 0,
        hitFlash: 0,
        animPhase: Math.random() * 6.28,
        ladderCellId: cand.ladderCellId,
      });
    }
  }

  private updateWindowGrannies(
    dt: number,
    ladderSprayImpact: { x: number; y: number } | null = null
  ): void {
    for (const g of this.grannies) {
      if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt);

      if (g.ladderCellId) {
        const cell = this.ladderCells.find((c) => c.id === g.ladderCellId);
        if (cell && cell.heat > 0) {
          g.state = 'DONE';
          continue;
        }
      } else if (
        g.state !== 'DONE' &&
        this.fires.some(
          (f) =>
            !f.extinguished &&
            g.x + g.width > f.x - 6 &&
            g.x < f.x + f.width + 6 &&
            g.y + g.height > f.y - 6 &&
            g.y < f.y + f.height + 6
        )
      ) {
        g.state = 'DONE';
        continue;
      }

      if (g.state === 'DONE') continue;

      if (g.state === 'RETREATING') {
        g.retreatTimer -= dt;
        if (g.retreatTimer <= 0) {
          g.state = 'DONE';
        }
        continue;
      }

      const gx = g.x + g.width / 2;
      const gy = g.y + g.height / 2;
      const distX = Math.abs(this.px - gx);

      if (g.state === 'HIDDEN') {
        g.cooldownTimer -= dt;
        if (g.cooldownTimer <= 0 && distX < 360) {
          g.state = 'PEEKING';
          g.phrase = GRANNY_PHRASES[Math.floor(Math.random() * GRANNY_PHRASES.length)];
          g.phraseTimer = 2.6 + Math.random() * 1.2;
        }
        continue;
      }

      // PEEKING: alternate shouting & handle aerial ladder spray or wetness decay
      g.phraseTimer -= dt;
      if (g.phraseTimer <= 0) {
        const nextPhrase =
          g.phrase === GRANNY_PHRASES[0] ? GRANNY_PHRASES[1] : GRANNY_PHRASES[0];
        g.phrase = Math.random() < 0.7 ? nextPhrase : GRANNY_PHRASES[Math.floor(Math.random() * GRANNY_PHRASES.length)];
        g.phraseTimer = 2.5 + Math.random() * 1.3;
      }

      let beingHosed = false;
      if (ladderSprayImpact && Math.hypot(gx - ladderSprayImpact.x, gy - ladderSprayImpact.y) <= 40) {
        beingHosed = true;
        g.wetness = Math.min(g.maxWetness, g.wetness + 1.45 * dt);
        g.hitFlash = 0.08;
        if (Math.random() < 0.6) {
          this.spawnParticle(
            gx + (Math.random() - 0.5) * 16,
            gy + (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 60,
            -25 - Math.random() * 35,
            '#bae6fd',
            'SPLASH',
            3,
            0.32,
            160
          );
        }
        if (g.wetness >= g.maxWetness) {
          this.forceGrannyInside(g);
          continue;
        }
      }

      if (!beingHosed && g.wetness > 0) {
        g.wetness = Math.max(0, g.wetness - 0.06 * dt);
      }

      if (distX > 480 && g.wetness <= 0.05) {
        g.state = 'HIDDEN';
        g.cooldownTimer = 1.4 + Math.random() * 1.8;
      }
    }
  }

  private forceGrannyInside(g: WindowGranny): void {
    g.state = 'RETREATING';
    g.retreatTimer = 0.45;
    g.wetness = g.maxWetness;
    soundFX.playAgitatorPush();
    this.score += 100;
    const gx = g.x + g.width / 2;
    this.addFloatingText(gx, g.y - 8, '+100', '#7dd3fc');
    this.playerSpeechText = 'Callate vieja Culiá';
    this.playerSpeechTimer = 2.5;
    for (let i = 0; i < 10; i++) {
      this.spawnParticle(
        g.x + Math.random() * g.width,
        g.y + Math.random() * g.height,
        (Math.random() - 0.5) * 80,
        -35 - Math.random() * 45,
        i % 2 === 0 ? '#bae6fd' : '#38bdf8',
        'SPLASH',
        3,
        0.38,
        160
      );
    }
  }

  private populatePortHazmatScene(): void {
    const baseSlots: Array<{
      x: number;
      kind: PortStructure['kind'];
      width: number;
      tiers?: 1 | 2;
      colors: string[];
    }> = [
      { x: 180, kind: 'CONTAINER_STACK', width: 108, tiers: 2, colors: ['#0284c7', '#ea580c'] },
      { x: 342, kind: 'CARGO_SHIP', width: 224, colors: ['#1e293b'] },
      { x: 608, kind: 'GANTRY_CRANE', width: 126, colors: ['#dc2626'] },
      { x: 778, kind: 'CONTAINER_STACK', width: 112, tiers: 1, colors: ['#15803d'] },
      { x: 948, kind: 'CARGO_SHIP', width: 232, colors: ['#0f172a'] },
      { x: 1222, kind: 'CONTAINER_STACK', width: 110, tiers: 2, colors: ['#ca8a04', '#0284c7'] },
      { x: 1404, kind: 'GANTRY_CRANE', width: 132, colors: ['#e11d48'] },
      { x: 1590, kind: 'CONTAINER_STACK', width: 114, tiers: 2, colors: ['#b91c1c', '#0f766e'] },
      { x: 1796, kind: 'CARGO_SHIP', width: 232, colors: ['#1e3a5f'] },
      { x: 2076, kind: 'CONTAINER_STACK', width: 122, tiers: 2, colors: ['#ea580c', '#1d4ed8'] },
      { x: 2252, kind: 'GANTRY_CRANE', width: 126, colors: ['#dc2626'] },
      // Second half of doubled Puerto Valparaíso pier (2480 -> 4960)
      { x: 2470, kind: 'CONTAINER_STACK', width: 114, tiers: 1, colors: ['#0284c7'] },
      { x: 2642, kind: 'CARGO_SHIP', width: 228, colors: ['#0f172a'] },
      { x: 2920, kind: 'GANTRY_CRANE', width: 130, colors: ['#b91c1c'] },
      { x: 3098, kind: 'CONTAINER_STACK', width: 116, tiers: 2, colors: ['#15803d', '#ca8a04'] },
      { x: 3280, kind: 'CARGO_SHIP', width: 232, colors: ['#1e293b'] },
      { x: 3560, kind: 'CONTAINER_STACK', width: 112, tiers: 2, colors: ['#0f766e', '#ea580c'] },
      { x: 3746, kind: 'GANTRY_CRANE', width: 132, colors: ['#dc2626'] },
      { x: 3932, kind: 'CONTAINER_STACK', width: 116, tiers: 1, colors: ['#1d4ed8'] },
      { x: 4110, kind: 'CARGO_SHIP', width: 232, colors: ['#1e3a5f'] },
      { x: 4390, kind: 'CONTAINER_STACK', width: 120, tiers: 2, colors: ['#b91c1c', '#eab308'] },
      { x: 4576, kind: 'GANTRY_CRANE', width: 130, colors: ['#e11d48'] },
    ];

    const indices = baseSlots.map((_, idx) => idx);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    const fireCount = 9 + Math.floor(Math.random() * 2); // 9 or 10 structure fires along doubled pier
    const leakCount = 7; // Liquid + gas chemical leaks across doubled pier

    const fireIndices = new Set(indices.slice(0, fireCount));
    const leakIndices = new Set(indices.slice(fireCount, fireCount + leakCount));

    const onuCodes = ['1203', '1017', '1789', '1005', '1824', '1075'];
    const toxicColors = ['#84cc16', '#facc15', '#a855f7', '#22d3ee'];
    let leakSeq = 0;

    this.portStructures = baseSlots.map((slot, idx) => {
      let hazard: PortStructure['hazard'] = 'SAFE';
      let placard: string | undefined;

      if (fireIndices.has(idx)) {
        hazard = 'FIRE';
        if (slot.kind === 'CARGO_SHIP') {
          const variant = Math.random();
          if (variant < 0.34) {
            // Burning ship wheelhouse / deckhouse bridge (154..216)
            this.fires.push({
              id: `hf_${idx}`,
              x: slot.x + 20,
              y: 160,
              width: 50,
              height: 54,
              kind: 'STRUCTURE_FIRE',
              hp: 134,
              maxHp: 134,
              extinguished: false,
              emberTimer: 1.0 + Math.random(),
              emberInterval: 1.15,
              smokeTimer: 0.1,
              hitFlash: 0,
            });
          } else if (variant < 0.68) {
            // Burning deck containers midship (164..216)
            this.fires.push({
              id: `hf_${idx}`,
              x: slot.x + 88,
              y: 166,
              width: 62,
              height: 50,
              kind: 'STRUCTURE_FIRE',
              hp: 136,
              maxHp: 136,
              extinguished: false,
              emberTimer: 1.0 + Math.random(),
              emberInterval: 1.15,
              smokeTimer: 0.1,
              hitFlash: 0,
            });
          } else {
            // Hull & lower cargo blaze near bow (216..260)
            this.fires.push({
              id: `hf_${idx}`,
              x: slot.x + 142,
              y: 214,
              width: 60,
              height: 46,
              kind: 'STRUCTURE_FIRE',
              hp: 130,
              maxHp: 130,
              extinguished: false,
              emberTimer: 1.0 + Math.random(),
              emberInterval: 1.2,
              smokeTimer: 0.1,
              hitFlash: 0,
            });
          }
        } else if (slot.kind === 'GANTRY_CRANE') {
          const onLowerCab = Math.random() < 0.55;
          this.fires.push({
            id: `hf_${idx}`,
            x: onLowerCab ? slot.x + 8 : slot.x + Math.round(slot.width * 0.28),
            y: onLowerCab ? 240 : 136,
            width: onLowerCab ? 44 : 54,
            height: 50,
            kind: 'STRUCTURE_FIRE',
            hp: 128,
            maxHp: 128,
            extinguished: false,
            emberTimer: 1.0 + Math.random(),
            emberInterval: 1.2,
            smokeTimer: 0.1,
            hitFlash: 0,
          });
        } else {
          // CONTAINER_STACK: flames directly on upper container (178..236) or lower container (236..294)
          const onUpper = slot.tiers === 2 && Math.random() < 0.58;
          this.fires.push({
            id: `hf_${idx}`,
            x: slot.x + 18 + (idx % 2) * 18,
            y: onUpper ? 180 : 238,
            width: 58,
            height: 54,
            kind: 'STRUCTURE_FIRE',
            hp: onUpper ? 132 : 122,
            maxHp: onUpper ? 132 : 122,
            extinguished: false,
            emberTimer: 1.0 + Math.random(),
            emberInterval: 1.2,
            smokeTimer: 0.1,
            hitFlash: 0,
          });
        }
      } else if (leakIndices.has(idx)) {
        const leakKind: HazmatLeak['kind'] = leakSeq % 2 === 0 ? 'LIQUID_LEAK' : 'GAS_LEAK';
        hazard = leakKind;
        placard = onuCodes[leakSeq % onuCodes.length];
        const color = toxicColors[leakSeq % toxicColors.length];
        const dir: 1 | -1 = leakSeq % 2 === 0 ? 1 : -1;
        const lx =
          slot.kind === 'CARGO_SHIP'
            ? slot.x + Math.round(slot.width * 0.52)
            : dir > 0
              ? slot.x + slot.width - 4
              : slot.x + 4;
        this.hazmatLeaks.push({
          id: `hl_${leakSeq}`,
          x: lx,
          y: SIDEWALK_Y - 14,
          kind: leakKind,
          placardCode: placard,
          color,
          hitsRemaining: 3,
          maxHits: 3,
          sealed: false,
          hitFlash: 0,
          vaporSuppressedTimer: 0,
          direction: dir,
        });
        leakSeq++;
      }

      return {
        id: `ps_${idx}`,
        x: slot.x,
        kind: slot.kind,
        width: slot.width,
        tiers: slot.tiers,
        colors: slot.colors,
        placard,
        hazard,
      };
    });

    // Contaminated port workers (orange hi-vis + white hard hats) across doubled 4960px pier
    const workerSpots = [390, 880, 1420, 1980, 2520, 3080, 3620, 4160, 4640];
    const workerCallouts = ['¡Ayuda, contaminado!', '¡Arde el químico!'];
    this.hazmatWorkers = workerSpots.map((wx, i) => ({
      id: `pw_${i}`,
      x: wx,
      y: GROUND_Y,
      facing: i % 2 === 0 ? -1 : 1,
      patrolMinX: Math.max(240, wx - 90),
      patrolMaxX: Math.min(this.level.width - 80, wx + 90),
      state: 'CONTAMINATED',
      deconProgress: 0,
      maxDecon: 1.0,
      contaminationColor: toxicColors[i % toxicColors.length],
      hitFlash: 0,
      animTime: i * 1.1,
      calloutText: workerCallouts[i % workerCallouts.length],
      speechTimer: 0,
    }));
  }

  private updateHazmatEntities(dt: number): void {
    for (const leak of this.hazmatLeaks) {
      if (leak.hitFlash > 0) leak.hitFlash = Math.max(0, leak.hitFlash - dt);
      if (leak.vaporSuppressedTimer > 0) {
        leak.vaporSuppressedTimer = Math.max(0, leak.vaporSuppressedTimer - dt);
      }
      if (leak.sealed) continue;

      // Ambient toxic leak mist/droplets
      if (Math.abs(leak.x - this.px) < 420 && Math.random() < Math.min(0.65, dt * 14)) {
        const isSuppressedGas = leak.kind === 'GAS_LEAK' && leak.vaporSuppressedTimer > 0;
        this.spawnParticle(
          leak.x + leak.direction * (10 + Math.random() * 24),
          leak.y + (Math.random() - 0.5) * 14,
          leak.direction * (25 + Math.random() * 30),
          leak.kind === 'GAS_LEAK' ? -18 - Math.random() * 22 : 25 + Math.random() * 35,
          isSuppressedGas ? '#bae6fd' : leak.color,
          leak.kind === 'GAS_LEAK' ? 'SMOKE' : 'SPLASH',
          leak.kind === 'GAS_LEAK' ? (isSuppressedGas ? 4 : 8) : 3,
          0.55,
          leak.kind === 'GAS_LEAK' ? -8 : 140
        );
      }

      // Direct exposure to active un-suppressed toxic spray or gas plume hurts Level A suit integrity
      const activeHazard = leak.kind === 'LIQUID_LEAK' || leak.vaporSuppressedTimer <= 0;
      if (activeHazard) {
        const hazardCenterX = leak.x + leak.direction * 22;
        if (Math.abs(this.px - hazardCenterX) < 18 && this.py > leak.y - 24) {
          this.air = Math.max(0, this.air - 2.4 * dt);
          this.damagePlayer(1, leak.kind === 'GAS_LEAK' ? '¡GAS TÓXICO!' : '¡ÁCIDO QUÍMICO!');
        }
      }
    }

    for (const w of this.hazmatWorkers) {
      if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
      if (w.state === 'GONE') continue;

      if (w.state === 'LEAVING') {
        w.animTime += dt;
        w.speechTimer = Math.max(0, w.speechTimer - dt);
        w.x += w.facing * 95 * dt;
        if (w.x < -40 || w.x > this.level.width + 40 || Math.abs(w.x - this.px) > 480) {
          w.state = 'GONE';
        }
        continue;
      }

      // CONTAMINATED state: stumble slowly along pier & emit faint chemical residue
      w.animTime += dt;
      w.x += w.facing * 24 * dt;
      if (w.x <= w.patrolMinX) {
        w.x = w.patrolMinX;
        w.facing = 1;
      } else if (w.x >= w.patrolMaxX) {
        w.x = w.patrolMaxX;
        w.facing = -1;
      }

      if (Math.abs(w.x - this.px) < 380 && Math.random() < Math.min(0.3, dt * 6)) {
        this.spawnParticle(
          w.x + (Math.random() - 0.5) * 14,
          w.y - 24 - Math.random() * 14,
          (Math.random() - 0.5) * 14,
          -14 - Math.random() * 16,
          w.contaminationColor,
          'SMOKE',
          3,
          0.55,
          -5
        );
      }

      // Direct contact with contaminated port worker damages the firefighter
      if (Math.abs(this.px - w.x) < 20 && Math.abs(this.py - w.y) < 38) {
        this.damagePlayer(1, '¡CONTAMINADO!');
      }

      // Spraying decon mist cone onto contaminated worker
      if (this.deconSpraying) {
        const dx = (w.x - this.px) * this.facing;
        if (dx > -8 && dx < 142 && Math.abs(w.y - this.py) < 48) {
          w.deconProgress = Math.min(w.maxDecon, w.deconProgress + 0.95 * dt);
          w.hitFlash = 0.08;
          if (Math.random() < 0.65) {
            this.spawnParticle(
              w.x + (Math.random() - 0.5) * 18,
              w.y - 24 - Math.random() * 24,
              (Math.random() - 0.5) * 58,
              -24 - Math.random() * 34,
              Math.random() > 0.45 ? '#a7f3d0' : '#ffffff',
              'SPLASH',
              3,
              0.34,
              140
            );
          }

          if (w.deconProgress >= w.maxDecon) {
            w.state = 'LEAVING';
            w.facing = w.x >= this.px ? 1 : -1;
            w.calloutText = '¡Gracias!';
            w.speechTimer = 3.2;
            this.playerSpeechText = 'Descontaminado';
            this.playerSpeechTimer = 2.0;
            this.celebrateTimer = 0.45;
            soundFX.playRescue(false);
            const { totalPts } = this.awardComboPoints(w.x, w.y - 44, 200);
            this.addFloatingText(w.x, w.y - 52, `¡DESCONTAMINADO! +${totalPts}`, '#34d399');
            for (let k = 0; k < 10; k++) {
              this.spawnParticle(
                w.x,
                w.y - 30,
                (Math.random() - 0.5) * 85,
                -45 - Math.random() * 45,
                k % 2 === 0 ? '#34d399' : '#fef08a',
                'STAR',
                3,
                0.5,
                110
              );
            }
            this.emitHud(true);
          }
        }
      }
    }
  }

  private populateVehicleRescueScene(): void {
    const defs = this.level.crashVehicles ?? [];
    const dims: Record<CrashVehicle['kind'], { width: number; height: number }> = {
      SEDAN: { width: 88, height: 42 },
      SUV_OVERTURNED: { width: 86, height: 54 },
      VAN: { width: 104, height: 52 },
      PASSENGER_BUS: { width: 174, height: 68 },
    };

    this.crashVehicles = defs.map((def, idx) => {
      const { width, height } = dims[def.kind];
      const maxStab = def.needsStabilization ? (def.stabilizeHits ?? 2) : 0;
      const maxCut = def.hasTrappedVictim ? (def.cutHits ?? 2) : 0;
      let fireId: string | undefined;

      if (def.initiallyBurning) {
        fireId = `fv_${def.id}_${idx}`;
        const fw = def.kind === 'PASSENGER_BUS' ? 68 : 54;
        const fh = def.kind === 'PASSENGER_BUS' ? 54 : 46;
        const fx =
          def.kind === 'PASSENGER_BUS'
            ? def.x + Math.round(width * 0.62)
            : def.x + Math.round(width * 0.56) - Math.round(fw / 2);
        const fy = GROUND_Y - 4 - Math.min(height - 6, fh - 4);
        const hp = def.fireHp ?? 116;
        this.fires.push({
          id: fireId,
          x: fx,
          y: fy,
          width: fw,
          height: fh,
          kind: 'STRUCTURE_FIRE',
          hp,
          maxHp: hp,
          extinguished: false,
          emberTimer: 1.0 + Math.random(),
          emberInterval: 1.25,
          smokeTimer: 0.1,
          hitFlash: 0,
          spreadTimer: this.getSpreadBaseDelay(),
          spreadCount: 0,
        });
      }

      return {
        id: def.id,
        x: def.x,
        y: GROUND_Y - 4,
        kind: def.kind,
        color: def.color,
        width,
        height,
        needsStabilization: def.needsStabilization,
        stabilized: !def.needsStabilization,
        stabilizeHits: maxStab,
        maxStabilizeHits: maxStab,
        hasTrappedVictim: def.hasTrappedVictim,
        victimRescued: !def.hasTrappedVictim,
        cutHits: maxCut,
        maxCutHits: maxCut,
        calloutText: def.calloutText ?? '¡Ayuda!',
        heatTimer: 0,
        maxHeatTimer: def.kind === 'PASSENGER_BUS' ? 18 : 14,
        exploded: false,
        hitFlash: 0,
        fireId,
      };
    });
  }

  private isVehicleBurning(v: CrashVehicle): boolean {
    if (v.fireId && this.fires.some((f) => f.id === v.fireId && !f.extinguished)) {
      return true;
    }
    return this.fires.some(
      (f) => !f.extinguished && f.x + f.width > v.x + 4 && f.x < v.x + v.width - 4
    );
  }

  private updateVehicleRescueEntities(dt: number): void {
    for (const v of this.crashVehicles) {
      if (v.hitFlash > 0) v.hitFlash = Math.max(0, v.hitFlash - dt);
      const burning = this.isVehicleBurning(v);
      const cx = v.x + v.width / 2;

      if (!burning) {
        v.heatTimer = Math.max(0, v.heatTimer - dt * 1.4);
        continue;
      }

      if (Math.abs(cx - this.px) < 420) {
        v.heatTimer += dt;
        if (v.heatTimer >= v.maxHeatTimer) {
          v.heatTimer = 0;
          v.exploded = true;
          this.triggerShake(6.5, 0.38);
          soundFX.playBreakObstacle();
          this.addFloatingText(cx, v.y - v.height - 20, '¡EXPLOSIÓN DE ESTANQUE!', '#ef4444', 1.1, 1.3);
          for (let i = 0; i < 20; i++) {
            this.spawnParticle(
              cx + (Math.random() - 0.5) * v.width * 0.6,
              v.y - v.height * 0.5,
              (Math.random() - 0.5) * 180,
              -70 - Math.random() * 90,
              i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f97316' : '#dc2626',
              i % 2 === 0 ? 'FLAME' : 'SPARK',
              4,
              0.55,
              140
            );
          }
          if (Math.abs(this.px - cx) < v.width * 0.55 + 48) {
            this.damagePlayer(2, '¡ONDA EXPANSIVA!');
          }
          // Spawn a nearby fuel spill fire if spread budget remains
          if (this.spreadFiresSpawned < this.maxSpreadFires) {
            const spillX = Math.max(120, Math.min(this.level.width - 120, Math.round(cx + (Math.random() < 0.5 ? -85 : 85))));
            const tooClose = this.fires.some((f) => !f.extinguished && Math.abs(f.x + f.width / 2 - spillX) < 52);
            if (!tooClose) {
              this.fires.push({
                id: `f_spread_${this.spreadSeq++}`,
                x: spillX - 24,
                y: 248,
                width: 48,
                height: 46,
                kind: 'GROUND_DEBRIS',
                hp: 86,
                maxHp: 86,
                extinguished: false,
                emberTimer: 1.0,
                emberInterval: 1.3,
                smokeTimer: 0.1,
                hitFlash: 0.12,
                spreadTimer: this.getSpreadBaseDelay() + 2,
                spreadCount: 1,
              });
              this.spreadFiresSpawned++;
            }
          }
        }
      }
    }
  }

  private getSpreadBaseDelay(): number {
    if (this.level.biome === 'FOREST' || this.level.biome === 'WUI') {
      return 7.5 + Math.random() * 4.5;
    }
    if (this.level.biome === 'PORT_HAZMAT' || this.level.biome === 'VEHICLE_RESCUE' || this.level.isInterior) {
      return 9.5 + Math.random() * 5.0;
    }
    return 10.5 + Math.random() * 5.0;
  }

  private updateFirePropagation(dt: number): void {
    if (this.level.mode === 'LADDER') return;
    if (this.spreadFiresSpawned >= this.maxSpreadFires) return;

    const newlySpawned: FireNode[] = [];
    for (const src of this.fires) {
      if (src.extinguished) continue;
      if (this.spreadFiresSpawned + newlySpawned.length >= this.maxSpreadFires) break;
      if (src.hp / src.maxHp < 0.42) continue;
      if ((src.spreadCount ?? 0) >= 2) continue;

      const srcCx = src.x + src.width / 2;
      if (Math.abs(srcCx - this.px) > 640) continue;

      src.spreadTimer = (src.spreadTimer ?? this.getSpreadBaseDelay()) - dt;
      if (src.spreadTimer > 0) continue;

      src.spreadTimer = this.getSpreadBaseDelay() + 2.5;
      const target = this.findSpreadTarget(src, newlySpawned);
      if (!target) continue;

      src.spreadCount = (src.spreadCount ?? 0) + 1;
      const newFire: FireNode = {
        id: `f_spread_${this.spreadSeq++}`,
        x: target.x,
        y: target.y,
        width: target.width,
        height: target.height,
        kind: target.kind,
        hp: target.hp,
        maxHp: target.hp,
        extinguished: false,
        emberTimer: 1.0 + Math.random(),
        emberInterval: target.emberInterval,
        smokeTimer: 0.1,
        hitFlash: 0.12,
        spreadTimer: this.getSpreadBaseDelay() + 1.5,
        spreadCount: 0,
        ...(target.chopHp !== undefined ? { chopHp: target.chopHp, maxChopHp: target.chopHp } : {}),
      };
      newlySpawned.push(newFire);

      const tx = newFire.x + newFire.width / 2;
      const ty = newFire.y + newFire.height / 2;
      for (let i = 0; i < 8; i++) {
        this.spawnParticle(
          tx + (Math.random() - 0.5) * 20,
          ty + (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 70,
          -35 - Math.random() * 45,
          SNES_EMBER_PALETTE[Math.floor(Math.random() * SNES_EMBER_PALETTE.length)],
          'SPARK',
          3,
          0.55,
          60
        );
      }
      if (Math.abs(tx - this.px) < 420) {
        this.addFloatingText(tx, newFire.y - 6, '¡FUEGO PROPAGADO!', '#fb923c', 0.95, 1.05);
      }
    }

    if (newlySpawned.length > 0) {
      this.fires.push(...newlySpawned);
      this.spreadFiresSpawned += newlySpawned.length;
    }
  }

  private findSpreadTarget(
    src: FireNode,
    pending: FireNode[]
  ): {
    x: number;
    y: number;
    width: number;
    height: number;
    kind: FireNode['kind'];
    hp: number;
    emberInterval: number;
    chopHp?: number;
  } | null {
    const srcCx = src.x + src.width / 2;
    const allFires = [...this.fires, ...pending];
    const hasNearbyFire = (cx: number, cy: number, minDx = 54, minDy = 44) =>
      allFires.some(
        (other) =>
          Math.abs(other.x + other.width / 2 - cx) < minDx &&
          Math.abs(other.y + other.height / 2 - cy) < minDy
      );
    const isNearPlayer = (cx: number, cy: number) =>
      Math.abs(cx - this.px) < 64 && Math.abs(cy - (this.py - 26)) < 56;

    type Candidate = {
      x: number;
      y: number;
      width: number;
      height: number;
      kind: FireNode['kind'];
      hp: number;
      emberInterval: number;
      chopHp?: number;
    };
    const candidates: Candidate[] = [];

    if (this.level.biome === 'VEHICLE_RESCUE') {
      for (const v of this.crashVehicles) {
        const vCx = v.x + v.width / 2;
        if (Math.abs(vCx - srcCx) > 360) continue;
        const fy = GROUND_Y - 4 - 44;
        const fCy = fy + 22;
        if (!hasNearbyFire(vCx, fCy, 56, 48) && !isNearPlayer(vCx, fCy)) {
          candidates.push({
            x: v.x + Math.round(v.width * 0.35),
            y: fy,
            width: 52,
            height: 46,
            kind: 'STRUCTURE_FIRE',
            hp: 108,
            emberInterval: 1.25,
          });
        }
      }
      for (const offset of [-125, 125, -165, 165]) {
        const cx = Math.round(srcCx + offset);
        if (cx < 150 || cx > this.level.width - 140) continue;
        const hitsHydrant = this.props.some((p) => p.kind === 'HYDRANT' && Math.abs(p.x - cx) < 46);
        if (hitsHydrant) continue;
        if (hasNearbyFire(cx, 271, 66, 42) || isNearPlayer(cx, 271)) continue;
        candidates.push({
          x: cx - 26,
          y: 248,
          width: 52,
          height: 46,
          kind: 'GROUND_DEBRIS',
          hp: 94,
          emberInterval: 1.3,
        });
      }
    } else if (this.level.biome === 'PORT_HAZMAT') {
      for (const ps of this.portStructures) {
        const psCx = ps.x + ps.width / 2;
        if (Math.abs(psCx - srcCx) > 360) continue;
        const spots: Array<{ x: number; y: number; width: number; height: number }> = [];
        if (ps.kind === 'CARGO_SHIP') {
          spots.push(
            { x: ps.x + 20, y: 160, width: 50, height: 54 },
            { x: ps.x + 88, y: 166, width: 62, height: 50 },
            { x: ps.x + 142, y: 214, width: 60, height: 46 }
          );
        } else if (ps.kind === 'GANTRY_CRANE') {
          spots.push(
            { x: ps.x + 8, y: 240, width: 44, height: 50 },
            { x: ps.x + Math.round(ps.width * 0.28), y: 136, width: 54, height: 50 }
          );
        } else {
          spots.push({ x: ps.x + 24, y: 238, width: 56, height: 54 });
          if (ps.tiers === 2) {
            spots.push({ x: ps.x + 24, y: 180, width: 56, height: 54 });
          }
        }
        for (const s of spots) {
          const cx = s.x + s.width / 2;
          const cy = s.y + s.height / 2;
          if (!hasNearbyFire(cx, cy, 52, 42) && !isNearPlayer(cx, cy)) {
            candidates.push({
              ...s,
              kind: 'STRUCTURE_FIRE',
              hp: 112,
              emberInterval: 1.25,
            });
          }
        }
      }
    } else if (this.level.isInterior) {
      const floorY = this.getSupportingFloorY(src.y + src.height);
      const fireY = floorY - 46;
      const fireCy = floorY - 23;
      const isBossDeck = floorY <= 40;
      const maxFloorX = isBossDeck ? 1110 : this.level.width - 140;

      for (const offset of [-130, 130, -92, 92]) {
        const cx = Math.round(srcCx + offset);
        if (cx < 120 || cx > maxFloorX) continue;
        const nearStair = (this.level.stairs ?? []).some(
          (st) =>
            (Math.abs(st.yTop - floorY) < 16 && Math.abs(cx - st.xTop) < 55) ||
            (Math.abs(st.yBottom - floorY) < 16 && Math.abs(cx - st.xBottom) < 55)
        );
        if (nearStair) continue;
        const hitsObs = this.obstacles.some(
          (o) =>
            !o.broken &&
            Math.abs(o.x + o.width / 2 - cx) < 54 &&
            Math.abs(o.y + o.height - floorY) < 40
        );
        if (hitsObs) continue;
        if (hasNearbyFire(cx, fireCy, 68, 40) || isNearPlayer(cx, fireCy)) continue;
        candidates.push({
          x: cx - 26,
          y: fireY,
          width: 52,
          height: 46,
          kind: 'GROUND_DEBRIS',
          hp: 102,
          emberInterval: 1.35,
        });
      }
    } else {
      const biome = this.level.biome ?? 'URBAN';

      // 1. Standing unfelled trees nearby
      for (const p of this.props) {
        if (p.felled) continue;
        if (p.kind !== 'TREE' && p.kind !== 'PINE_TREE' && p.kind !== 'EUCALYPTUS') continue;
        if (Math.abs(p.x - srcCx) > 350) continue;
        const isConifer = p.kind === 'PINE_TREE' || p.kind === 'EUCALYPTUS';
        const y = isConifer ? 164 : 176;
        const cy = y + 32;
        if (hasNearbyFire(p.x, cy, 46, 54) || isNearPlayer(p.x, cy)) continue;
        candidates.push({
          x: p.x - 24,
          y,
          width: 48,
          height: 64,
          kind: isConifer ? 'CROWN_FIRE' : 'TREE',
          hp: isConifer ? 134 : 104,
          emberInterval: isConifer ? 1.02 : 1.4,
          chopHp: isConifer ? 4 : 3,
        });
      }

      // 2. Nearby building facades / upper & lower windows
      for (const b of this.level.buildings) {
        if (b.x + b.width < srcCx - 350 || b.x > srcCx + 350) continue;
        const slots: Array<{ x: number; y: number; width: number; height: number; kind: FireNode['kind']; hp: number }> = [];
        if (b.floors === 2) {
          slots.push({ x: b.x + 38, y: 118, width: 48, height: 48, kind: 'WINDOW_2F', hp: 116 });
          if (b.width >= 195) {
            slots.push({ x: b.x + b.width - 88, y: 118, width: 48, height: 48, kind: 'WINDOW_2F', hp: 116 });
          }
        }
        slots.push({ x: b.x + Math.round(b.width * 0.45), y: 228, width: 54, height: 64, kind: 'WINDOW_1F', hp: 110 });

        for (const s of slots) {
          const cx = s.x + s.width / 2;
          const cy = s.y + s.height / 2;
          const hitsObs = this.obstacles.some(
            (o) => !o.broken && s.x < o.x + o.width + 8 && s.x + s.width > o.x - 8 && s.y + s.height > o.y
          );
          const hitsRescue = this.rescues.some(
            (r) => !r.rescued && Math.abs(cx - r.x) < 36 && Math.abs(cy - (r.y - 20)) < 36
          );
          const hitsGranny = this.grannies.some(
            (g) =>
              (g.state === 'PEEKING' || g.state === 'HIDDEN') &&
              Math.abs(cx - (g.x + g.width / 2)) < 36 &&
              Math.abs(cy - (g.y + g.height / 2)) < 36
          );
          if (hitsObs || hitsRescue || hitsGranny) continue;
          if (!hasNearbyFire(cx, cy, 56, 48) && !isNearPlayer(cx, cy)) {
            candidates.push({
              ...s,
              emberInterval: 1.25,
            });
          }
        }
      }

      // 3. Trail brush / street ground spread
      const groundKind: FireNode['kind'] = biome === 'WUI' || biome === 'FOREST' ? 'BUSH_FIRE' : 'GROUND_DEBRIS';
      for (const offset of [-115, 115, 155, -155]) {
        const cx = Math.round(srcCx + offset);
        if (cx < 170 || cx > this.level.width - 140) continue;
        const hitsObs = this.obstacles.some((o) => !o.broken && Math.abs(o.x + o.width / 2 - cx) < 52);
        const hitsHydrant = this.props.some(
          (p) => (p.kind === 'HYDRANT' || p.kind === 'WATER_TANK') && Math.abs(p.x - cx) < 46
        );
        if (hitsObs || hitsHydrant) continue;
        if (hasNearbyFire(cx, 271, 66, 42) || isNearPlayer(cx, 271)) continue;
        candidates.push({
          x: cx - 26,
          y: 248,
          width: 52,
          height: 46,
          kind: groundKind,
          hp: biome === 'WUI' || biome === 'FOREST' ? 118 : 98,
          emberInterval: 1.25,
        });
      }
    }

    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private populateGersaScene(): void {
    this.gersaHazards = [
      // Tangled Ghost Nets ("Redes Fantasma") protecting trapped targets & paths
      { id: 'gh_net1', kind: 'FISHING_NET', x: 646, y: 196, width: 88, height: 76, baseY: 196, hp: 2, maxHp: 2, cut: false, hitFlash: 0, dir: 1, phase: 0 },
      { id: 'gh_net2', kind: 'FISHING_NET', x: 1425, y: 185, width: 92, height: 78, baseY: 185, hp: 3, maxHp: 3, cut: false, hitFlash: 0, dir: 1, phase: 1 },
      { id: 'gh_net3', kind: 'FISHING_NET', x: 1808, y: 245, width: 84, height: 82, baseY: 245, hp: 2, maxHp: 2, cut: false, hitFlash: 0, dir: 1, phase: 2 },
      { id: 'gh_net4', kind: 'FISHING_NET', x: 2166, y: 205, width: 92, height: 80, baseY: 205, hp: 3, maxHp: 3, cut: false, hitFlash: 0, dir: 1, phase: 3 },
      // Bioluminescent Jellyfish patrolling water column
      { id: 'gh_jel1', kind: 'JELLYFISH', x: 455, y: 170, width: 22, height: 28, baseY: 175, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 0.4 },
      { id: 'gh_jel2', kind: 'JELLYFISH', x: 830, y: 145, width: 22, height: 28, baseY: 165, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 1.8 },
      { id: 'gh_jel3', kind: 'JELLYFISH', x: 1185, y: 180, width: 24, height: 28, baseY: 190, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 3.1 },
      { id: 'gh_jel4', kind: 'JELLYFISH', x: 1650, y: 165, width: 24, height: 28, baseY: 170, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 4.5 },
      { id: 'gh_jel5', kind: 'JELLYFISH', x: 2040, y: 185, width: 24, height: 28, baseY: 185, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 5.2 },
      // Submerged frayed pier electric cables
      { id: 'gh_elec1', kind: 'ELECTRIC_CABLE', x: 540, y: 195, width: 18, height: 32, baseY: 195, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 0.7 },
      { id: 'gh_elec2', kind: 'ELECTRIC_CABLE', x: 1350, y: 168, width: 18, height: 32, baseY: 168, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 2.3 },
      { id: 'gh_elec3', kind: 'ELECTRIC_CABLE', x: 1965, y: 190, width: 18, height: 32, baseY: 190, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: 1, phase: 3.9 },
      // Tidal harbor currents
      { id: 'gh_cur1', kind: 'STRONG_CURRENT', x: 920, y: 210, width: 130, height: 115, baseY: 210, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: -1, phase: 0 },
      { id: 'gh_cur2', kind: 'STRONG_CURRENT', x: 1700, y: 195, width: 120, height: 120, baseY: 195, hp: 1, maxHp: 1, cut: false, hitFlash: 0, dir: -1, phase: 1.5 },
    ];

    this.gersaTargets = [
      { id: 'gt1', kind: 'SUNKEN_PUPPY', x: 365, y: 318, label: 'Perrito en Jaula', discovered: false, lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Guau glub!', animPhase: 0.2 },
      { id: 'gt2', kind: 'DROWNED_VICTIM', x: 690, y: 245, label: 'Buzo Enredado', discovered: false, netId: 'gh_net1', lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Atrapado en red!', animPhase: 1.1 },
      { id: 'gt3', kind: 'SUNKEN_KITTEN', x: 1090, y: 326, label: 'Gatito en Boya', discovered: false, lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Miau glub!', animPhase: 2.0 },
      { id: 'gt4', kind: 'DROWNED_VICTIM', x: 1472, y: 236, label: 'Tripulante Lancha', discovered: false, netId: 'gh_net2', lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Auxilio!', animPhase: 2.8 },
      { id: 'gt5', kind: 'SUNKEN_PUPPY', x: 1850, y: 316, label: 'Cachorro Atrapado', discovered: false, netId: 'gh_net3', lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Ayuda guau!', animPhase: 3.7 },
      { id: 'gt6', kind: 'DROWNED_VICTIM', x: 2212, y: 258, label: 'Operario Sumergido', discovered: false, netId: 'gh_net4', lifting: false, liftProgress: 0, rescued: false, hitFlash: 0, calloutText: '¡Sin aire!', animPhase: 4.6 },
    ];
  }

  private updateGersaMode(dt: number, input: InputState): void {
    this.spraying = false;
    this.deconSpraying = false;
    soundFX.setHoseSpraying(false);

    if (this.gersaSonarCooldown > 0) {
      this.gersaSonarCooldown = Math.max(0, this.gersaSonarCooldown - dt);
    }

    // 1. 2D Underwater Swimming Physics & Buoyancy
    let dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dirY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const dirLen = Math.hypot(dirX, dirY);
    if (dirLen > 1) {
      dirX /= dirLen;
      dirY /= dirLen;
    }

    if (dirX !== 0 && this.attackTimer <= 0) {
      this.facing = dirX > 0 ? 1 : -1;
    }

    const desiredAngle =
      dirLen > 0
        ? Math.atan2(dirY, dirX !== 0 ? dirX : this.facing * 0.65)
        : this.facing > 0
          ? 0
          : Math.PI;
    let angleDiff = desiredAngle - this.gersaAimAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    this.gersaAimAngle += angleDiff * Math.min(1, dt * 10);

    // Check if inside ghost net or tidal current
    let inNet = false;
    for (const h of this.gersaHazards) {
      if (h.cut) continue;
      if (
        this.px > h.x - 10 &&
        this.px < h.x + h.width + 10 &&
        this.py > h.y - 10 &&
        this.py < h.y + h.height + 10
      ) {
        if (h.kind === 'FISHING_NET') {
          inNet = true;
        } else if (h.kind === 'STRONG_CURRENT') {
          this.pvx += h.dir * 320 * dt;
        }
      }
    }

    const swimAccel = inNet ? 185 : 590;
    this.pvx += dirX * swimAccel * dt;
    this.pvy += dirY * swimAccel * dt;

    // Gentle sink below waterline + water drag damping
    if (this.py > GERSA_WATERLINE_Y + 6) {
      this.pvy += 26 * dt;
    }
    const drag = Math.exp(-(inNet ? 8.5 : 3.9) * dt);
    this.pvx *= drag;
    this.pvy *= drag;

    // Swim kick propulsion burst ("IMPULSO" / Jump key)
    if (input.jumpJustPressed) {
      const kickDirX = dirLen > 0 ? dirX : this.facing;
      const kickDirY = dirLen > 0 ? dirY : 0;
      this.pvx += kickDirX * 165;
      this.pvy += kickDirY * 155;
      this.air = Math.max(0, this.air - 1.4);
      soundFX.playDiveKick();
      for (let i = 0; i < 7; i++) {
        this.spawnParticle(
          this.px - this.facing * 22 + (Math.random() - 0.5) * 8,
          this.py + (Math.random() - 0.5) * 8,
          -kickDirX * (35 + Math.random() * 45) + (Math.random() - 0.5) * 20,
          -20 - Math.random() * 35,
          i % 2 === 0 ? '#bae6fd' : '#ffffff',
          'SPLASH',
          Math.random() > 0.5 ? 3 : 2,
          0.55,
          -45
        );
      }
    }

    this.px = Math.max(32, Math.min(this.level.width - 32, this.px + this.pvx * dt));
    this.py = Math.max(GERSA_WATERLINE_Y - 2, Math.min(GERSA_SEABED_Y - 12, this.py + this.pvy * dt));
    const speedMag = Math.hypot(this.pvx, this.pvy);
    this.animTime += dt * (speedMag > 65 ? 1.5 : 1.0);

    // Periodic regulator exhaust bubbles rising to the surface
    this.gersaAirBubbleAcc += dt;
    if (this.py > GERSA_WATERLINE_Y + 12 && this.gersaAirBubbleAcc >= 0.28) {
      this.gersaAirBubbleAcc = 0;
      this.spawnParticle(
        this.px + this.facing * 12,
        this.py - 6,
        (Math.random() - 0.5) * 14,
        -42 - Math.random() * 24,
        '#e0f2fe',
        'SPLASH',
        Math.random() > 0.5 ? 3 : 2,
        1.1,
        -25
      );
    }

    // 2. Diving Cylinder Air Limit & Zodiac / Surface Recovery
    const atSurface = this.py <= GERSA_WATERLINE_Y + 14;
    if (atSurface) {
      const nearZodiac = Math.abs(this.px - 120) < 95 || Math.abs(this.px - 1260) < 95;
      const prevAir = this.air;
      const refillRate = nearZodiac ? 34 : 15;
      this.air = Math.min(this.maxAir, this.air + refillRate * dt);
      if (nearZodiac && prevAir < 92 && this.air >= 92) {
        this.addFloatingText(this.px, this.py - 26, '¡AIRE ZODIAC AL 100%!', '#7dd3fc', 0.95, 0.95);
        soundFX.playPickup(true);
      }
      this.lowAirDamageAcc = 0;
    } else {
      const depthRatio = Math.max(
        0,
        Math.min(1, (this.py - GERSA_WATERLINE_Y) / Math.max(1, GERSA_SEABED_Y - GERSA_WATERLINE_Y))
      );
      const drainRate = 1.9 + depthRatio * 0.75 + (input.jumpHeld ? 0.9 : 0);
      this.air = Math.max(0, this.air - drainRate * dt);
      soundFX.updateLowAirBeep(dt, (this.air / this.maxAir) * 100);
      if (this.air <= 0) {
        this.lowAirDamageAcc += dt;
        if (this.lowAirDamageAcc >= 2.0) {
          this.lowAirDamageAcc = 0;
          this.damagePlayer(1, '¡SIN AIRE GERSA!');
        }
      } else {
        this.lowAirDamageAcc = 0;
      }
    }

    // 3. GERSA Tool Actions (1/A Sonar+Linterna, 2/S Cortacables, 3/D Globo de Levante)
    const sonarHeld = this.activeTool === 'HOSE' && input.actionHeld && !this.hosePressureLockout && this.hosePressure > 0;
    if (sonarHeld) {
      this.hosePressure = Math.max(0, this.hosePressure - 15 * dt);
      if (this.hosePressure <= 0) {
        this.hosePressureLockout = true;
        this.addFloatingText(this.px, this.py - 28, '¡BATERÍA SONAR BAJA!', '#38bdf8');
      }
    } else {
      const rec = this.hosePressureLockout ? 24 : 40;
      this.hosePressure = Math.min(this.maxHosePressure, this.hosePressure + rec * dt);
      if (this.hosePressureLockout && this.hosePressure >= 38) {
        this.hosePressureLockout = false;
      }
    }

    // Emit expanding Sonar Ping wave
    if (
      this.activeTool === 'HOSE' &&
      (input.actionJustPressed || (sonarHeld && this.gersaSonarCooldown <= 0)) &&
      !this.hosePressureLockout
    ) {
      this.gersaSonarCooldown = 0.95;
      soundFX.playSonarPing();
      this.gersaSonarPings.push({
        x: this.px + this.facing * 18,
        y: this.py,
        radius: 16,
        maxRadius: 430,
        life: 0.95,
        maxLife: 0.95,
      });

      for (const t of this.gersaTargets) {
        if (t.rescued) continue;
        const d = Math.hypot(t.x - this.px, t.y - this.py);
        if (d <= 440 && !t.discovered) {
          t.discovered = true;
          this.score += 100;
          this.addFloatingText(t.x, t.y - 36, `¡SONAR: ${t.label.toUpperCase()}! +100`, '#38bdf8', 0.95, 1.15);
        }
      }
    }

    if (this.activeTool !== 'HOSE' && input.actionJustPressed && this.attackTimer <= 0) {
      this.attackDuration = 0.24;
      this.attackTimer = this.attackDuration;
      this.attackHitDone = false;
      if (this.activeTool === 'AXE') {
        soundFX.playAxeSwing();
      } else {
        soundFX.playHalliganSwing();
      }
    }

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const progress = 1 - this.attackTimer / this.attackDuration;
      if (!this.attackHitDone && progress >= 0.35) {
        this.attackHitDone = true;
        if (this.activeTool === 'AXE') {
          // Cut ghost fishing nets blocking diver or targets
          let cutAny = false;
          for (const h of this.gersaHazards) {
            if (h.cut || h.kind !== 'FISHING_NET') continue;
            const reachX = this.px + this.facing * 24;
            if (
              reachX >= h.x - 32 &&
              reachX <= h.x + h.width + 32 &&
              this.py >= h.y - 26 &&
              this.py <= h.y + h.height + 26
            ) {
              h.hp -= 1;
              h.hitFlash = 0.16;
              cutAny = true;
              soundFX.playMetalImpact();
              if (h.hp <= 0) {
                h.cut = true;
                soundFX.playBreakObstacle();
                this.score += 150;
                this.addFloatingText(h.x + h.width * 0.5, h.y, '¡RED CORTADA! +150', '#4ade80', 1.0, 1.1);
                for (let i = 0; i < 12; i++) {
                  this.spawnParticle(
                    h.x + Math.random() * h.width,
                    h.y + Math.random() * h.height,
                    (Math.random() - 0.5) * 90,
                    (Math.random() - 0.5) * 65,
                    '#4ade80',
                    'WOOD',
                    3,
                    0.55,
                    40
                  );
                }
              }
            }
          }
          if (!cutAny) {
            this.addFloatingText(this.px + this.facing * 24, this.py - 18, '¡ZAS!', '#cbd5e1', 0.85, 0.55);
          }
        } else if (this.activeTool === 'HALLIGAN') {
          // Inflate Lift Bag ("Globo de Levante") on nearest unblocked underwater target
          let handled = false;
          for (const t of this.gersaTargets) {
            if (t.rescued || t.lifting) continue;
            const d = Math.hypot(t.x - this.px, t.y - 12 - this.py);
            if (d <= 62) {
              handled = true;
              const blockedByNet = Boolean(
                t.netId && this.gersaHazards.some((h) => h.id === t.netId && !h.cut)
              );
              if (blockedByNet) {
                soundFX.playMetalImpact();
                this.addFloatingText(t.x, t.y - 44, '¡CORTA LA RED CON 2/S!', '#4ade80', 0.95, 1.1);
              } else {
                t.discovered = true;
                t.lifting = true;
                t.hitFlash = 0.2;
                soundFX.playLiftBagInflate();
                this.addFloatingText(t.x, t.y - 42, '¡GLOBO DE LEVANTE!', '#fb923c', 1.05, 1.15);
                for (let i = 0; i < 14; i++) {
                  this.spawnParticle(
                    t.x + (Math.random() - 0.5) * 18,
                    t.y - 16,
                    (Math.random() - 0.5) * 55,
                    -40 - Math.random() * 55,
                    i % 2 === 0 ? '#facc15' : '#e0f2fe',
                    'SPLASH',
                    3,
                    0.65,
                    -30
                  );
                }
              }
              break;
            }
          }
          if (!handled) {
            this.addFloatingText(this.px, this.py - 22, 'ACÉRCATE AL OBJETIVO', '#fde047', 0.85, 0.8);
          }
        }
      }
    }

    // 4. Flashlight cone discovery + Lifting targets rising to surface
    const lightReach = sonarHeld ? 290 : 215;
    const lightSpread = sonarHeld ? 0.52 : 0.38;
    for (const t of this.gersaTargets) {
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      if (t.rescued) continue;

      if (!t.discovered) {
        const dx = t.x - this.px;
        const dy = t.y - 12 - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist <= lightReach) {
          let ang = Math.atan2(dy, dx) - this.gersaAimAngle;
          while (ang > Math.PI) ang -= Math.PI * 2;
          while (ang < -Math.PI) ang += Math.PI * 2;
          if (Math.abs(ang) <= lightSpread || dist < 52) {
            t.discovered = true;
            this.score += 100;
            soundFX.playPickup(false);
            this.addFloatingText(t.x, t.y - 38, `¡LOCALIZADO! +100`, '#fde047', 0.95, 1.15);
          }
        }
      }

      if (t.lifting) {
        t.y -= 92 * dt;
        t.liftProgress = Math.min(1, t.liftProgress + dt * 0.45);
        if (Math.random() < dt * 16) {
          this.spawnParticle(t.x + (Math.random() - 0.5) * 14, t.y, 0, -45, '#e0f2fe', 'SPLASH', 2, 0.5, -20);
        }
        if (t.y <= GERSA_WATERLINE_Y + 12) {
          t.rescued = true;
          t.lifting = false;
          soundFX.playRescue(t.kind !== 'DROWNED_VICTIM');
          const { totalPts } = this.awardComboPoints(t.x, GERSA_WATERLINE_Y + 8, 350);
          this.addFloatingText(
            t.x,
            GERSA_WATERLINE_Y + 6,
            t.kind === 'DROWNED_VICTIM'
              ? `¡RESCATADO! +${totalPts}`
              : t.kind === 'SUNKEN_KITTEN'
                ? `¡GATITO A SALVO! +${totalPts}`
                : `¡PERRITO A SALVO! +${totalPts}`,
            '#4ade80',
            1.1,
            1.4
          );
          for (let i = 0; i < 14; i++) {
            this.spawnParticle(
              t.x + (Math.random() - 0.5) * 24,
              GERSA_WATERLINE_Y + 10,
              (Math.random() - 0.5) * 95,
              -50 - Math.random() * 50,
              i % 2 === 0 ? '#fde047' : '#38bdf8',
              'STAR',
              3,
              0.7,
              90
            );
          }
        }
      }
    }

    // 5. Hazards animation & collision (Jellyfish + Electric Cables)
    for (const h of this.gersaHazards) {
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.cut) continue;

      if (h.kind === 'JELLYFISH') {
        h.y = h.baseY + Math.sin(this.time * 1.8 + h.phase) * 34;
        if (
          this.invulnTimer <= 0 &&
          Math.abs(this.px - (h.x + h.width * 0.5)) < 20 &&
          Math.abs(this.py - (h.y + h.height * 0.5)) < 20
        ) {
          this.damagePlayer(1, '¡PICADURA DE MEDUSA!');
        }
      } else if (h.kind === 'ELECTRIC_CABLE') {
        const live = Math.sin(this.time * 4.5 + h.phase) > -0.25;
        if (
          live &&
          this.invulnTimer <= 0 &&
          Math.abs(this.px - (h.x + 8)) < 20 &&
          Math.abs(this.py - (h.y + 16)) < 22
        ) {
          this.damagePlayer(1, '¡DESCARGA ELÉCTRICA!');
        }
      }
    }

    // 6. Pickups underwater (Air bottles & health snacks)
    for (const it of this.items) {
      if (it.collected) continue;
      if (Math.hypot(this.px - it.x, this.py - it.y) < 28) {
        it.collected = true;
        if (it.kind === 'AIR_BOTTLE') {
          this.air = Math.min(this.maxAir, this.air + 48);
          this.score += 100;
          soundFX.playPickup(true);
          this.addFloatingText(it.x, it.y - 14, '¡BOTELLA AIRE +48%!', '#38bdf8', 0.95, 1.1);
        } else {
          const heal = it.kind === 'COCA_COLA' ? 2 : 3;
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.score += 100;
          soundFX.playPickup(false);
          this.addFloatingText(it.x, it.y - 14, '¡ENERGÍA +1!', '#4ade80', 0.95, 1.1);
        }
      }
    }

    // 7. Update Sonar Pings, Particles & Floating Texts
    for (let i = this.gersaSonarPings.length - 1; i >= 0; i--) {
      const p = this.gersaSonarPings[i];
      p.life -= dt;
      const progress = 1 - p.life / p.maxLife;
      p.radius = 16 + progress * (p.maxRadius - 16);
      if (p.life <= 0) this.gersaSonarPings.splice(i, 1);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y < GERSA_WATERLINE_Y) p.active = false;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Smooth camera tracking horizontally
    const targetCamX = Math.max(0, Math.min(this.level.width - V_WIDTH, this.px - V_WIDTH * 0.44));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 7.5);

    this.checkStageClear();

    if (this.time - this.lastHudEmit > 0.065) {
      this.emitHud(false);
    }
  }

  private renderGersaMode(ctx: CanvasRenderingContext2D, input: InputState): void {
    // 1. Harbor Backdrop + Pilings + Zodiac Stations + Seabed Kelp + Wrecks
    drawGersaUnderwaterBackdrop(ctx, this.cameraX, this.level.width, this.time);

    // 2. Underwater Hazards (Nets, Currents, Jellyfish, Electric Cables)
    for (const h of this.gersaHazards) {
      drawGersaHazard(ctx, h, this.cameraX, this.time);
    }

    // 3. Underwater Pickups (Air tanks / snacks)
    for (const it of this.items) {
      if (it.collected) continue;
      const sx = it.x - this.cameraX;
      if (sx < -30 || sx > V_WIDTH + 30) continue;
      drawPickupItem(ctx, it.kind, sx, it.y, it.bobPhase, this.time);
    }

    // 4. Submerged Victims & Objects (plus Lift Bags)
    for (const t of this.gersaTargets) {
      const netCut = !t.netId || this.gersaHazards.some((h) => h.id === t.netId && h.cut);
      drawGersaTarget(ctx, t, this.cameraX, this.time, netCut);
    }

    // 5. GERSA Diver Protagonist
    const divSx = this.px - this.cameraX;
    const divSy = this.py;
    const speedMag = Math.hypot(this.pvx, this.pvy);
    const attackProgress = this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0;
    const sonarBoost = this.activeTool === 'HOSE' && input.actionHeld && !this.hosePressureLockout && this.hosePressure > 0;

    drawGersaDiver(ctx, divSx, divSy, {
      facing: this.facing,
      aimAngle: this.gersaAimAngle,
      animTime: this.animTime,
      speedMag,
      tool: this.activeTool,
      actionActive: sonarBoost,
      attackProgress,
      invulnTimer: this.invulnTimer,
    });

    // 6. Underwater Bubbles & FX Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      const sx = Math.round(p.x - this.cameraX);
      const sy = Math.round(p.y);
      ctx.globalAlpha = Math.max(0.2, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - Math.floor(p.size / 2), sy - Math.floor(p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 7. Reduced Visibility Darkness Mask + Flashlight Cone + Sonar Pulse Rings
    const lightTipX = divSx + Math.cos(this.gersaAimAngle) * 18;
    const lightTipY = divSy + Math.sin(this.gersaAimAngle) * 10;
    drawGersaDarknessOverlay(ctx, {
      lightX: lightTipX,
      lightY: lightTipY,
      aimAngle: this.gersaAimAngle,
      sonarBoost,
      cameraX: this.cameraX,
      pings: this.gersaSonarPings,
      targets: this.gersaTargets,
      hazards: this.gersaHazards,
      items: this.items,
    });

    // 8. Floating Texts & Radio Speech
    if (this.radioDispatchTimer > 0) {
      drawSpeechBubble(ctx, divSx, Math.round(divSy - 34), 'Central, rescate GERSA completado');
    }

    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const sx = Math.round(ft.x - this.cameraX);
      const sy = Math.round(ft.y);
      const scale = ft.scale ?? 1;
      ctx.save();
      ctx.translate(sx, sy);
      if (scale !== 1) ctx.scale(scale, scale);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, 1, 1);
      ctx.fillText(ft.text, -1, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left';

    // 9. Sonar Bearing Indicator to nearest unrescued underwater target or Low-Air Surface Warning
    if (this.air <= 24) {
      this.drawGuidanceArrow(ctx, '↑ ¡SUBE A RESPIRAR AL ZODIAC!');
    } else {
      const remaining = this.gersaTargets.filter((t) => !t.rescued);
      if (remaining.length > 0) {
        const nearest = remaining.reduce((best, t) =>
          Math.hypot(t.x - this.px, t.y - this.py) < Math.hypot(best.x - this.px, best.y - this.py) ? t : best
        );
        const dx = nearest.x - this.px;
        if (Math.abs(dx) > 190) {
          this.drawGuidanceArrow(
            ctx,
            nearest.discovered
              ? dx > 0
                ? 'OBJETIVO LOCALIZADO →'
                : '← OBJETIVO LOCALIZADO'
              : dx > 0
                ? 'EXPLORAR FONDO → (USA SONAR 1/A)'
                : '← EXPLORAR FONDO (USA SONAR 1/A)'
          );
        }
      }
    }
  }

  private populateUsarScene(): void {
    this.usarRubblePiles = [
      { id: 'up1', x: 230, width: 72, height: 42, hasVictim: true, victimLabel: 'Vecino Atrapado', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'V-1', animPhase: 0.2 },
      { id: 'up2', x: 600, width: 64, height: 38, hasVictim: false, victimLabel: 'Escombros Vacíos', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'N-1', animPhase: 1.0 },
      { id: 'up3', x: 875, width: 74, height: 42, hasVictim: true, victimLabel: 'Niña Atrapada', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'V-2', animPhase: 1.9 },
      { id: 'up4', x: 1345, width: 74, height: 42, hasVictim: true, victimLabel: 'Conserje', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'V-3', animPhase: 2.7 },
      { id: 'up5', x: 1615, width: 64, height: 38, hasVictim: false, victimLabel: 'Escombros Vacíos', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'N-2', animPhase: 3.4 },
      { id: 'up6', x: 1930, width: 76, height: 42, hasVictim: true, victimLabel: 'Abuelita', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'V-4', animPhase: 4.1 },
      { id: 'up7', x: 2445, width: 78, height: 42, hasVictim: true, victimLabel: 'Obrero Sismo', scanned: false, scanProgress: 0, liftProgress: 0, rescued: false, hitFlash: 0, insaragTag: 'V-5', animPhase: 5.0 },
    ];

    this.usarShoringSpots = [
      { id: 'us1', x: 410, width: 96, slabBaseY: GROUND_Y - 94, slabDropOffset: 0, shored: false, shoreHits: 0, maxShoreHits: 2, insaragSector: 'S-1', hitFlash: 0 },
      { id: 'us2', x: 990, width: 98, slabBaseY: GROUND_Y - 94, slabDropOffset: 0, shored: false, shoreHits: 0, maxShoreHits: 2, insaragSector: 'S-2', hitFlash: 0 },
      { id: 'us3', x: 1475, width: 98, slabBaseY: GROUND_Y - 94, slabDropOffset: 0, shored: false, shoreHits: 0, maxShoreHits: 3, insaragSector: 'S-3', hitFlash: 0 },
      { id: 'us4', x: 2065, width: 98, slabBaseY: GROUND_Y - 94, slabDropOffset: 0, shored: false, shoreHits: 0, maxShoreHits: 3, insaragSector: 'S-4', hitFlash: 0 },
      { id: 'us5', x: 2305, width: 98, slabBaseY: GROUND_Y - 94, slabDropOffset: 0, shored: false, shoreHits: 0, maxShoreHits: 3, insaragSector: 'S-5', hitFlash: 0 },
    ];

    this.usarTunnels = [
      { id: 'ut1', x: 705, width: 130, ceilingY: GROUND_Y - 34 },
      { id: 'ut2', x: 1190, width: 130, ceilingY: GROUND_Y - 34 },
      { id: 'ut3', x: 1745, width: 135, ceilingY: GROUND_Y - 34 },
    ];

    this.usarDustClouds = [
      { id: 'ud1', x: 515, width: 155, cleared: false, opacity: 1 },
      { id: 'ud2', x: 1085, width: 165, cleared: false, opacity: 1 },
      { id: 'ud3', x: 1625, width: 165, cleared: false, opacity: 1 },
      { id: 'ud4', x: 2175, width: 170, cleared: false, opacity: 1 },
    ];

    this.usarBreachWalls = [
      { id: 'uw1', x: 560, y: GROUND_Y - 94, width: 28, height: 94, hp: 3, maxHp: 3, broken: false, hitFlash: 0, clearsDustId: 'ud1' },
      { id: 'uw2', x: 1140, y: GROUND_Y - 94, width: 28, height: 94, hp: 3, maxHp: 3, broken: false, hitFlash: 0, clearsDustId: 'ud2' },
      { id: 'uw3', x: 1695, y: GROUND_Y - 94, width: 28, height: 94, hp: 4, maxHp: 4, broken: false, hitFlash: 0, clearsDustId: 'ud3' },
      { id: 'uw4', x: 2245, y: GROUND_Y - 94, width: 28, height: 94, hp: 4, maxHp: 4, broken: false, hitFlash: 0, clearsDustId: 'ud4' },
    ];
  }

  private updateUsarMode(dt: number, input: InputState): void {
    this.spraying = false;
    this.deconSpraying = false;
    soundFX.setHoseSpraying(false);

    if (this.usarGeophoneCooldown > 0) this.usarGeophoneCooldown = Math.max(0, this.usarGeophoneCooldown - dt);
    if (this.usarQuakeHitCooldown > 0) this.usarQuakeHitCooldown = Math.max(0, this.usarQuakeHitCooldown - dt);

    // 1. Confined Tunnel Check & Crouch-Crawl Physics
    const insideTunnel = this.usarTunnels.some((t) => this.px > t.x - 4 && this.px < t.x + t.width + 4);
    const isCrouching = (input.down && this.grounded) || insideTunnel;

    let moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && this.attackTimer <= 0) {
      this.facing = moveDir > 0 ? 1 : -1;
    }

    const moveSpeed = isCrouching ? 112 : 178;
    this.pvx += (moveDir * moveSpeed - this.pvx) * Math.min(1, dt * 15);

    if (this.grounded) this.coyoteTimer = 0.09;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (input.jumpJustPressed) this.jumpBufferTimer = 0.1;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !isCrouching) {
      this.pvy = -310;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      soundFX.playJump();
    }

    let nextX = this.px + this.pvx * dt;
    nextX = Math.max(32, Math.min(this.level.width - 36, nextX));

    // Block upright entry into low-ceiling crawl tunnels
    if (!input.down && !insideTunnel) {
      for (const t of this.usarTunnels) {
        if (nextX + 12 > t.x && nextX - 12 < t.x + t.width) {
          if (this.px <= t.x) {
            nextX = t.x - 12;
          } else {
            nextX = t.x + t.width + 12;
          }
          if (Math.abs(this.pvx) > 15 && this.playerSpeechTimer <= 0) {
            this.playerSpeechText = '¡Agáchate (↓) para pasar el túnel!';
            this.playerSpeechTimer = 1.6;
          }
        }
      }
    }

    // Block crossing intact concrete breach walls
    for (const w of this.usarBreachWalls) {
      if (w.broken) continue;
      if (nextX + 14 > w.x && nextX - 14 < w.x + w.width) {
        if (this.px <= w.x + w.width * 0.5) nextX = w.x - 14;
        else nextX = w.x + w.width + 14;
      }
    }

    this.px = nextX;
    this.pvy += 880 * dt;
    this.py += this.pvy * dt;
    if (this.py >= GROUND_Y) {
      this.py = GROUND_Y;
      this.pvy = 0;
      this.grounded = true;
    }
    this.animTime += dt * (Math.abs(this.pvx) > 110 ? 1.25 : 1.0);

    // 2. Dust Clouds & Clean-Air Base Consumption
    let inDust = false;
    for (const c of this.usarDustClouds) {
      if (c.cleared) {
        c.opacity = Math.max(0, c.opacity - dt * 1.8);
      } else if (this.px >= c.x && this.px <= c.x + c.width) {
        inDust = true;
      }
    }

    const atAirBase = Math.abs(this.px - 68) < 62;
    if (atAirBase) {
      const prevAir = this.air;
      this.air = Math.min(this.maxAir, this.air + 32 * dt);
      if (prevAir < 95 && this.air >= 95) {
        this.addFloatingText(this.px, this.py - 56, '¡AIRE BASE AL 100%!', '#38bdf8', 0.95, 1.0);
        soundFX.playPickup(true);
      }
      this.lowAirDamageAcc = 0;
    } else {
      const drainRate = inDust ? 6.2 : 1.35;
      this.air = Math.max(0, this.air - drainRate * dt);
      soundFX.updateLowAirBeep(dt, (this.air / this.maxAir) * 100);
      if (inDust && Math.random() < dt * 10) {
        this.spawnParticle(
          this.px + (Math.random() - 0.5) * 28,
          this.py - 32 + (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 24,
          -14 - Math.random() * 14,
          '#d6d3d1',
          'SMOKE',
          3,
          0.6,
          -8
        );
      }
      if (this.air <= 0) {
        this.lowAirDamageAcc += dt;
        if (this.lowAirDamageAcc >= 2.0) {
          this.lowAirDamageAcc = 0;
          this.damagePlayer(1, inDust ? '¡ASFIXIA POR POLVO!' : '¡SIN AIRE!');
        }
      } else {
        this.lowAirDamageAcc = 0;
      }
    }

    // 3. Periodic Seismic Aftershock Cycle (CALM -> WARNING -> SHAKING)
    this.usarQuakeTimer -= dt;
    if (this.usarQuakeState === 'CALM' && this.usarQuakeTimer <= 0) {
      this.usarQuakeState = 'WARNING';
      this.usarQuakeTimer = 3.5;
      soundFX.playQuakeRumble(false);
      this.addFloatingText(this.px, this.py - 64, '¡ALERTA RÉPLICA! APUNTALA (2/S)', '#facc15', 1.2, 1.2);
    } else if (this.usarQuakeState === 'WARNING') {
      this.shakeTimer = Math.max(this.shakeTimer, 0.08);
      this.shakeIntensity = 1.6;
      if (this.usarQuakeTimer <= 0) {
        this.usarQuakeState = 'SHAKING';
        this.usarQuakeTimer = 2.2;
        soundFX.playQuakeRumble(true);
      }
    } else if (this.usarQuakeState === 'SHAKING') {
      this.shakeTimer = Math.max(this.shakeTimer, 0.12);
      this.shakeIntensity = 5.5;
      if (this.usarQuakeTimer <= 0) {
        this.usarQuakeState = 'CALM';
        this.usarQuakeTimer = 14.0;
      }
    }

    for (const s of this.usarShoringSpots) {
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (!s.shored && this.usarQuakeState === 'SHAKING') {
        s.slabDropOffset = Math.min(1, s.slabDropOffset + dt * 3.2);
        if (Math.random() < dt * 12) {
          this.spawnParticle(s.x + Math.random() * s.width, s.slabBaseY + 20, (Math.random() - 0.5) * 35, 30, '#a8a29e', 'WOOD', 3, 0.45, 220);
        }
        if (
          this.usarQuakeHitCooldown <= 0 &&
          this.px >= s.x - 8 &&
          this.px <= s.x + s.width + 8 &&
          s.slabDropOffset > 0.5
        ) {
          this.usarQuakeHitCooldown = 1.5;
          this.damagePlayer(2, '¡LOSA SIN APUNTALAR!');
        }
      } else {
        // Rebound hanging slab slightly after quake so player is never trapped or soft-locked
        s.slabDropOffset = Math.max(0, s.slabDropOffset - dt * 1.4);
      }
    }

    // 4. USAR K-9 Companion AI (scouts nearby live victim piles & barks!)
    if (this.usarK9.barkTimer > 0) this.usarK9.barkTimer = Math.max(0, this.usarK9.barkTimer - dt);
    if (this.usarK9BarkCooldown > 0) this.usarK9BarkCooldown = Math.max(0, this.usarK9BarkCooldown - dt);

    const nearbyLivePile = this.usarRubblePiles.find(
      (p) => p.hasVictim && !p.rescued && !p.scanned && Math.abs(p.x + p.width * 0.5 - this.px) < 280
    );
    const dogTargetX = nearbyLivePile
      ? nearbyLivePile.x + nearbyLivePile.width * 0.5
      : this.px - this.facing * 42;
    const dxDog = dogTargetX - this.usarK9.x;
    if (Math.abs(dxDog) > 10) {
      this.usarK9.facing = dxDog > 0 ? 1 : -1;
      const dogSpeed = nearbyLivePile ? 195 : 165;
      this.usarK9.x += Math.sign(dxDog) * Math.min(Math.abs(dxDog), dogSpeed * dt);
      this.usarK9.animTime += dt;
    } else if (nearbyLivePile && this.usarK9BarkCooldown <= 0) {
      this.usarK9BarkCooldown = 3.6;
      this.usarK9.barkTimer = 1.6;
      this.usarK9.calloutText = '¡GUAU! ¡VIDA AQUÍ!';
      soundFX.playDogBark();
    }

    // 5. USAR 3-Tool Operations:
    // 1/A (HOSE): Geófono / Cámara de Fibra Óptica
    // 2/S (AXE): Apuntalamiento / Puntales + Marcaje INSARAG
    // 3/D (HALLIGAN): Rotomartillo (muros) + Cojín Neumático (escombros escaneados)
    for (const p of this.usarRubblePiles) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    }
    for (const w of this.usarBreachWalls) {
      if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
    }

    if (this.activeTool === 'HOSE') {
      // Geophone / Fiber-Optic Camera Scan
      if ((input.actionJustPressed || input.actionHeld) && this.usarGeophoneCooldown <= 0) {
        this.usarGeophoneCooldown = 0.65;
        let foundAnyLife = false;
        let scannedAny = false;
        for (const p of this.usarRubblePiles) {
          const cx = p.x + p.width * 0.5;
          if (Math.abs(this.px - cx) <= 95) {
            scannedAny = true;
            if (!p.scanned) {
              p.scanned = true;
              p.scanProgress = 1;
              p.hitFlash = 0.25;
              if (p.hasVictim) {
                foundAnyLife = true;
                this.score += 120;
                this.addFloatingText(cx, GROUND_Y - 70, `¡VIDA DETECTADA: ${p.victimLabel.toUpperCase()}! +120`, '#4ade80', 1.0, 1.15);
              } else {
                this.addFloatingText(cx, GROUND_Y - 62, 'GEÓFONO: SIN SIGNOS DE VIDA', '#94a3b8', 0.95, 0.95);
              }
            } else if (p.hasVictim && !p.rescued) {
              foundAnyLife = true;
            }
          }
        }
        soundFX.playGeophonePing(foundAnyLife);
        this.usarAcousticPings.push({
          x: this.px + this.facing * 16,
          y: GROUND_Y - 16,
          radius: 12,
          maxRadius: 155,
          life: 0.75,
          maxLife: 0.75,
          detectedLife: foundAnyLife,
        });
        if (!scannedAny) {
          this.addFloatingText(this.px, this.py - 56, 'ACÉRCATE A ESCOMBROS (1/A)', '#38bdf8', 0.85, 0.85);
        }
      }
    } else if (input.actionJustPressed && this.attackTimer <= 0) {
      this.attackDuration = 0.24;
      this.attackTimer = this.attackDuration;
      this.attackHitDone = false;
      if (this.activeTool === 'AXE') {
        soundFX.playShoringHammer();
      } else {
        soundFX.playJackhammer();
      }
    }

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const progress = 1 - this.attackTimer / this.attackDuration;
      if (!this.attackHitDone && progress >= 0.35) {
        this.attackHitDone = true;
        if (this.activeTool === 'AXE') {
          // 2/S: Install Timber/Steel Shoring + Paint INSARAG Marking
          let shoredTarget = false;
          for (const s of this.usarShoringSpots) {
            if (s.shored) continue;
            if (this.px >= s.x - 30 && this.px <= s.x + s.width + 30) {
              shoredTarget = true;
              s.shoreHits += 1;
              s.hitFlash = 0.18;
              soundFX.playShoringHammer();
              if (s.shoreHits >= s.maxShoreHits) {
                s.shored = true;
                s.slabDropOffset = 0;
                const { totalPts } = this.awardComboPoints(s.x + s.width * 0.5, GROUND_Y - 70, 200);
                this.addFloatingText(s.x + s.width * 0.5, GROUND_Y - 82, `¡APUNTALADO + INSARAG! +${totalPts}`, '#fb923c', 1.05, 1.15);
                soundFX.playPickup(false);
              } else {
                this.addFloatingText(s.x + s.width * 0.5, GROUND_Y - 68, `PUNTAL ${s.shoreHits}/${s.maxShoreHits}`, '#fde047', 0.9, 0.9);
              }
              break;
            }
          }
          if (!shoredTarget) {
            this.addFloatingText(this.px, this.py - 56, 'COLÓCATE BAJO LOSA INESTABLE', '#fde047', 0.85, 0.85);
          }
        } else if (this.activeTool === 'HALLIGAN') {
          // 3/D: Context action — Breach Concrete Wall OR Inflate Pneumatic Lift Bag on scanned pile!
          let handled = false;
          for (const w of this.usarBreachWalls) {
            if (w.broken) continue;
            if (Math.abs(this.px - (w.x + w.width * 0.5)) <= 56) {
              handled = true;
              w.hp -= 1;
              w.hitFlash = 0.16;
              this.shakeTimer = 0.09;
              this.shakeIntensity = 2.4;
              for (let i = 0; i < 8; i++) {
                this.spawnParticle(w.x + w.width * 0.5, GROUND_Y - 40, (Math.random() - 0.5) * 90, -30 - Math.random() * 55, '#a8a29e', 'WOOD', 3, 0.45, 220);
              }
              if (w.hp <= 0) {
                w.broken = true;
                soundFX.playBreakObstacle();
                this.score += 180;
                if (w.clearsDustId) {
                  const dust = this.usarDustClouds.find((d) => d.id === w.clearsDustId);
                  if (dust) dust.cleared = true;
                }
                this.addFloatingText(w.x, GROUND_Y - 76, '¡MURO ABIERTO · RUTA DESPEJADA! +180', '#4ade80', 1.05, 1.2);
              }
              break;
            }
          }

          if (!handled) {
            for (const p of this.usarRubblePiles) {
              if (p.rescued) continue;
              const cx = p.x + p.width * 0.5;
              if (Math.abs(this.px - cx) <= 68) {
                handled = true;
                if (!p.scanned) {
                  soundFX.playMetalImpact();
                  this.addFloatingText(cx, GROUND_Y - 68, '¡ESCANEA CON GEÓFONO (1/A) ANTES!', '#38bdf8', 1.0, 1.1);
                } else if (!p.hasVictim) {
                  this.addFloatingText(cx, GROUND_Y - 58, 'SIN VÍCTIMAS AQUÍ', '#94a3b8', 0.9, 0.9);
                } else {
                  p.liftProgress = Math.min(1, p.liftProgress + 0.36);
                  p.hitFlash = 0.18;
                  soundFX.playLiftBagInflate();
                  if (p.liftProgress >= 1) {
                    p.rescued = true;
                    soundFX.playRescue(false);
                    const { totalPts } = this.awardComboPoints(cx, GROUND_Y - 56, 350);
                    this.addFloatingText(cx, GROUND_Y - 78, `¡${p.victimLabel.toUpperCase()} EXTRAÍDO! +${totalPts}`, '#4ade80', 1.1, 1.35);
                    for (let i = 0; i < 12; i++) {
                      this.spawnParticle(cx + (Math.random() - 0.5) * 24, GROUND_Y - 36, (Math.random() - 0.5) * 90, -50 - Math.random() * 45, i % 2 === 0 ? '#fde047' : '#fb923c', 'STAR', 3, 0.7, 90);
                    }
                  } else {
                    const pct = Math.round(p.liftProgress * 100);
                    this.addFloatingText(cx, GROUND_Y - 68, `COJÍN NEUMÁTICO ${pct}%`, '#fde047', 0.95, 1.0);
                  }
                }
                break;
              }
            }
          }

          if (!handled) {
            this.addFloatingText(this.px, this.py - 56, 'ACÉRCATE A MURO O ESCOMBRO', '#fb923c', 0.85, 0.8);
          }
        }
      }
    }

    // 6. Pickups (Air cylinders & energy rations)
    for (const it of this.items) {
      if (it.collected) continue;
      if (Math.hypot(this.px - it.x, this.py - 16 - it.y) < 30) {
        it.collected = true;
        if (it.kind === 'AIR_BOTTLE') {
          this.air = Math.min(this.maxAir, this.air + 52);
          this.score += 100;
          soundFX.playPickup(true);
          this.addFloatingText(it.x, it.y - 16, '¡BOTELLA AIRE +52%!', '#38bdf8', 0.95, 1.1);
        } else {
          const heal = it.kind === 'COCA_COLA' ? 2 : 3;
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.score += 100;
          soundFX.playPickup(false);
          this.addFloatingText(it.x, it.y - 16, '¡ENERGÍA +1!', '#4ade80', 0.95, 1.1);
        }
      }
    }

    // 7. Update Acoustic Pings, Particles & Floating Texts
    for (let i = this.usarAcousticPings.length - 1; i >= 0; i--) {
      const p = this.usarAcousticPings[i];
      p.life -= dt;
      const progress = 1 - p.life / p.maxLife;
      p.radius = 12 + progress * (p.maxRadius - 12);
      if (p.life <= 0) this.usarAcousticPings.splice(i, 1);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y > GROUND_Y + 4) p.active = false;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Smooth camera tracking horizontally
    const targetCamX = Math.max(0, Math.min(this.level.width - V_WIDTH, this.px - V_WIDTH * 0.42));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 7.5);

    this.checkStageClear();

    if (this.time - this.lastHudEmit > 0.065) {
      this.emitHud(false);
    }
  }

  private renderUsarMode(ctx: CanvasRenderingContext2D, input: InputState): void {
    // 1. Collapsed Building Pancake Backdrop + Low Crawl Tunnels + Clean-Air Base
    drawUsarBackdrop(ctx, this.cameraX, this.level.width, this.time, this.usarQuakeState, this.usarTunnels);

    // 2. Shoring Zones & INSARAG Wall Stencils
    for (const s of this.usarShoringSpots) {
      drawUsarShoringSpot(ctx, s, this.cameraX, this.time);
    }

    // 3. Concrete Breach Walls
    for (const w of this.usarBreachWalls) {
      drawUsarBreachWall(ctx, w, this.cameraX);
    }

    // 4. Rubble Mounds & Pneumatic Lift Bags
    for (const p of this.usarRubblePiles) {
      drawUsarRubblePile(ctx, p, this.cameraX, this.time);
    }

    // 5. Pickups
    for (const it of this.items) {
      if (it.collected) continue;
      const sx = it.x - this.cameraX;
      if (sx < -30 || sx > V_WIDTH + 30) continue;
      drawPickupItem(ctx, it.kind, sx, it.y, it.bobPhase, this.time);
    }

    // 6. K-9 USAR Search Dog
    drawUsarK9Dog(ctx, this.usarK9, this.cameraX, this.time);

    // 7. USAR Operator (Reflective Orange Coveralls + Blue Rescue Helmet + Kneepads + Headlamp)
    const insideTunnel = this.usarTunnels.some((t) => this.px > t.x - 4 && this.px < t.x + t.width + 4);
    const isCrouching = (input.down && this.grounded) || insideTunnel;
    const playerAnim = this.getPlayerAnim(isCrouching);
    const attackProgress = this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0;
    const opSx = this.px - this.cameraX;

    drawUsarOperator(ctx, opSx, this.py, {
      facing: this.facing,
      anim: playerAnim,
      animTime: this.animTime,
      tool: this.activeTool,
      actionActive: input.actionHeld,
      attackProgress,
      invulnTimer: this.invulnTimer,
    });

    // 8. Concrete Dust Clouds + Acoustic Geophone Rings + Particles
    for (const c of this.usarDustClouds) {
      drawUsarDustCloud(ctx, c, this.cameraX, this.time);
    }
    drawUsarAcousticPings(ctx, this.usarAcousticPings, this.cameraX);

    for (const p of this.particles) {
      if (!p.active) continue;
      const sx = Math.round(p.x - this.cameraX);
      const sy = Math.round(p.y);
      ctx.globalAlpha = Math.max(0.2, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - Math.floor(p.size / 2), sy - Math.floor(p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 9. Seismic Aftershock Alert & Floating Texts
    drawUsarAftershockWarning(ctx, this.usarQuakeState, this.usarQuakeTimer, this.time);

    if (this.playerSpeechTimer > 0 && this.playerSpeechText) {
      drawSpeechBubble(ctx, opSx, Math.round(this.py - 54), this.playerSpeechText);
    }
    if (this.radioDispatchTimer > 0) {
      drawSpeechBubble(ctx, opSx, Math.round(this.py - 56), 'Central, víctimas rescatadas INSARAG');
    }

    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const sx = Math.round(ft.x - this.cameraX);
      const sy = Math.round(ft.y);
      const scale = ft.scale ?? 1;
      ctx.save();
      ctx.translate(sx, sy);
      if (scale !== 1) ctx.scale(scale, scale);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, 1, 1);
      ctx.fillText(ft.text, -1, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left';

    // 10. Guidance arrow to nearest unrescued victim pile
    if (this.air <= 24) {
      this.drawGuidanceArrow(ctx, '← VUELVE A AIRE BASE O BUSCA BOTELLA');
    } else {
      const remaining = this.usarRubblePiles.filter((p) => p.hasVictim && !p.rescued);
      if (remaining.length > 0) {
        const nearest = remaining.reduce((best, p) =>
          Math.abs(p.x - this.px) < Math.abs(best.x - this.px) ? p : best
        );
        const dx = nearest.x + nearest.width * 0.5 - this.px;
        if (Math.abs(dx) > 210) {
          this.drawGuidanceArrow(
            ctx,
            dx > 0 ? 'VÍCTIMA ATRAPADA ADELANTE →' : '← VÍCTIMA ATRAPADA ATRÁS'
          );
        }
      }
    }
  }
}
