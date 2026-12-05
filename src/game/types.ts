export type GameScreen =
  | 'TITLE'
  | 'WORLD_MAP'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'WORLD_VICTORY';

export type ToolType = 'HOSE' | 'AXE' | 'HALLIGAN';

export type ItemKind = 'COCA_COLA' | 'COMPLETO' | 'TALLARINES' | 'AIR_BOTTLE';

export type FireKind = 'WINDOW_1F' | 'WINDOW_2F' | 'TREE' | 'GROUND_DEBRIS' | 'BOSS_VENT' | 'BUSH_FIRE' | 'CROWN_FIRE' | 'STRUCTURE_FIRE';

export type ObstacleKind =
  | 'LOCKED_DOOR'
  | 'BARRED_WINDOW'
  | 'WOOD_SUPPLY_DOOR'
  | 'WOOD_MOUND'
  | 'BURNING_BRANCHES';

export type BuildingStyle = 'PATRIMONIAL' | 'CALAMINA' | 'MODERNO' | 'KIOSKO' | 'WOOD_CABIN' | 'RESIDENTIAL_HOUSE';

export type LevelBiome = 'URBAN' | 'WUI' | 'FOREST' | 'PORT_HAZMAT' | 'VEHICLE_RESCUE' | 'PORT_GERSA' | 'USAR_COLLAPSE';

export interface PortStructure {
  id: string;
  x: number;
  kind: 'CONTAINER_STACK' | 'GANTRY_CRANE' | 'CARGO_SHIP';
  width: number;
  tiers?: 1 | 2;
  colors: string[];
  placard?: string;
  hazard: 'SAFE' | 'FIRE' | 'LIQUID_LEAK' | 'GAS_LEAK';
}

export interface HazmatLeak {
  id: string;
  x: number;
  y: number;
  kind: 'LIQUID_LEAK' | 'GAS_LEAK';
  placardCode: string;
  color: string;
  hitsRemaining: number;
  maxHits: number;
  sealed: boolean;
  hitFlash: number;
  vaporSuppressedTimer: number;
  direction: 1 | -1;
}

export interface PortWorker {
  id: string;
  x: number;
  y: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  state: 'CONTAMINATED' | 'LEAVING' | 'GONE';
  deconProgress: number;
  maxDecon: number;
  contaminationColor: string;
  hitFlash: number;
  animTime: number;
  calloutText: string;
  speechTimer: number;
}

export interface CrashVehicle {
  id: string;
  x: number;
  y: number;
  kind: 'SEDAN' | 'SUV_OVERTURNED' | 'VAN' | 'PASSENGER_BUS';
  color: string;
  width: number;
  height: number;
  needsStabilization: boolean;
  stabilized: boolean;
  stabilizeHits: number;
  maxStabilizeHits: number;
  hasTrappedVictim: boolean;
  victimRescued: boolean;
  cutHits: number;
  maxCutHits: number;
  calloutText: string;
  heatTimer: number;
  maxHeatTimer: number;
  exploded: boolean;
  hitFlash: number;
  fireId?: string;
}

export type DrivingTrafficKind = 'PARKED_CAR' | 'PRIVATE_CAR' | 'MICRO' | 'COLECTIVO' | 'DELIVERY_MOTO';

export interface TopDownTrackPoint {
  x: number;
  y: number;
  dist: number;
  angle: number;
  nx: number;
  ny: number;
  curvature: number;
}

export interface TopDownProp {
  x: number;
  y: number;
  kind: 'PINE_TREE' | 'HOUSE' | 'LOGS' | 'BUSH' | 'STAIRS';
  color: string;
  size: number;
  angle: number;
}

export interface TopDownTrafficVehicle {
  id: string;
  kind: DrivingTrafficKind;
  brand?: 'RAPPI' | 'UBER_EATS';
  trackDist: number;
  laneOffset: number; // world px lateral offset across 3 lanes (-38, 0, +38)
  targetLaneOffset: number;
  speed: number; // km/h equivalent
  color: string;
  yielded: boolean;
  passed: boolean;
  animPhase: number;
  laneChangeTimer?: number;
}

export type GersaTargetKind = 'DROWNED_VICTIM' | 'SUNKEN_KITTEN' | 'SUNKEN_PUPPY';

export interface GersaTarget {
  id: string;
  kind: GersaTargetKind;
  x: number;
  y: number;
  label: string;
  discovered: boolean;
  netId?: string;
  lifting: boolean;
  liftProgress: number; // 0..1
  rescued: boolean;
  hitFlash: number;
  calloutText: string;
  animPhase: number;
}

export interface GersaHazard {
  id: string;
  kind: 'FISHING_NET' | 'JELLYFISH' | 'ELECTRIC_CABLE' | 'STRONG_CURRENT';
  x: number;
  y: number;
  width: number;
  height: number;
  baseY: number;
  hp: number;
  maxHp: number;
  cut: boolean;
  hitFlash: number;
  dir: 1 | -1;
  phase: number;
}

export interface GersaSonarPing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface UsarRubblePile {
  id: string;
  x: number;
  width: number;
  height: number;
  hasVictim: boolean;
  victimLabel: string;
  scanned: boolean;
  scanProgress: number; // 0..1
  liftProgress: number; // 0..1
  rescued: boolean;
  hitFlash: number;
  insaragTag: string;
  animPhase: number;
}

export interface UsarShoringSpot {
  id: string;
  x: number;
  width: number;
  slabBaseY: number;
  slabDropOffset: number; // 0..1 when dropping during aftershock
  shored: boolean;
  shoreHits: number;
  maxShoreHits: number;
  insaragSector: string;
  hitFlash: number;
}

export interface UsarBreachWall {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlash: number;
  clearsDustId?: string;
}

export interface UsarTunnelZone {
  id: string;
  x: number;
  width: number;
  ceilingY: number; // low pancake slab height forcing crouch
}

export interface UsarDustCloud {
  id: string;
  x: number;
  width: number;
  cleared: boolean;
  opacity: number;
}

export interface UsarAcousticPing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  detectedLife: boolean;
}

export interface UsarK9Dog {
  x: number;
  y: number;
  facing: 1 | -1;
  animTime: number;
  barkTimer: number;
  targetPileId: string | null;
  calloutText: string;
}

export interface LadderBuildingDef {
  x: number;
  width: number;
  wallColor: string;
  trimColor: string;
  roofColor: string;
  cols: number;
  floors: number;
  hasSideBalconies?: boolean;
}

export interface LadderCell {
  id: string;
  buildingIdx: number;
  col: number;
  row: number; // 0 = roof dormer, 1..floors = top floor down to ground floor
  x: number;
  y: number;
  width: number;
  height: number;
  heat: number; // 0..100
  maxHeat: number;
  charred: boolean;
  spreadTimer: number;
  smokeTimer: number;
  hitFlash: number;
}

export interface BuildingDef {
  x: number;
  width: number;
  floors: 1 | 2;
  style: BuildingStyle;
  wallColor: string;
  trimColor: string;
  roofColor: string;
  signText?: string;
}

export interface PropDef {
  x: number;
  kind:
    | 'HYDRANT'
    | 'MICRO_STOP'
    | 'UTILITY_POLE'
    | 'TREE'
    | 'KIOSK'
    | 'TRASH_DEBRIS'
    | 'PINE_TREE'
    | 'EUCALYPTUS'
    | 'FOREST_SIGN'
    | 'WATER_TANK'
    | 'WOOD_FENCE'
    | 'ROCK_OUTCROP';
  label?: string;
  felled?: boolean;
  fallDir?: 1 | -1;
  hitFlash?: number;
}

export interface FireNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: FireKind;
  hp: number;
  maxHp: number;
  extinguished: boolean;
  emberTimer: number;
  emberInterval: number;
  smokeTimer: number;
  hitFlash: number;
  spreadTimer?: number;
  spreadCount?: number;
  chopHp?: number;
  maxChopHp?: number;
}

export interface ObstacleNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: ObstacleKind;
  requiredTool: 'AXE' | 'HALLIGAN';
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlash: number;
  /** Optional rescue attached behind this locked door/barred window */
  rescueId?: string;
}

export interface RescueTarget {
  id: string;
  kind: 'CIVILIAN' | 'KITTEN';
  animalVariant?: 'CAT' | 'FOX' | 'DOG';
  x: number;
  y: number;
  rescued: boolean;
  lockedByObstacleId?: string;
  /** Required fire id that must be extinguished before window civilian can be rescued */
  blockedByFireId?: string;
  calloutText: string;
  calloutTimer: number;
  animPhase: number;
  celebratingTimer: number;
}

export interface Agitator {
  id: string;
  x: number;
  y: number;
  vx: number;
  variant: 'GREEN_CAP' | 'RED_CAP';
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  state: 'PATROL' | 'CHASE' | 'WINDUP' | 'ATTACK' | 'SOAKED' | 'FLEEING';
  stateTimer: number;
  wetness: number;
  hitFlash: number;
  animTime: number;
  grabbingHose: boolean;
  tauntText: string;
  tauntTimer: number;
}

export interface WindowGranny {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  state: 'HIDDEN' | 'PEEKING' | 'RETREATING' | 'DONE';
  wetness: number;
  maxWetness: number;
  phrase: string;
  phraseTimer: number;
  cooldownTimer: number;
  retreatTimer: number;
  hitFlash: number;
  animPhase: number;
  ladderCellId?: string;
}

export interface PickupItem {
  id: string;
  kind: ItemKind;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
  lockedByObstacleId?: string;
}

export interface FallingEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxY: number;
  active: boolean;
}

export interface WaterDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  floorY: number;
  active: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  kind: 'SMOKE' | 'SPARK' | 'SPLASH' | 'WOOD' | 'FLAME' | 'STAR';
  active: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface BossState {
  active: boolean;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  attackTimer: number;
  telegraphTimer: number;
  hitFlash: number;
  defeated: boolean;
  shieldedByDebrisId?: string;
}

export interface StairDef {
  id: string;
  xBottom: number;
  yBottom: number;
  xTop: number;
  yTop: number;
  blockedByObstacleId?: string;
}

export interface LevelDef {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  isInterior: boolean;
  mode?: 'SIDE' | 'LADDER' | 'TOPDOWN_DRIVING' | 'UNDERWATER' | 'USAR';
  biome?: LevelBiome;
  width: number;
  spawnX: number;
  hydrantX: number;
  skyTop: string;
  skyBottom: string;
  buildings: BuildingDef[];
  ladderBuildings?: LadderBuildingDef[];
  initialLadderHotspots?: Array<{ buildingIdx: number; col: number; row: number; heat: number }>;
  props: PropDef[];
  stairs?: StairDef[];
  fires: Omit<FireNode, 'extinguished' | 'emberTimer' | 'smokeTimer' | 'hitFlash'>[];
  obstacles: Omit<ObstacleNode, 'broken' | 'hitFlash'>[];
  rescues: Omit<RescueTarget, 'rescued' | 'calloutTimer' | 'animPhase' | 'celebratingTimer'>[];
  agitators: Array<{
    id: string;
    x: number;
    y?: number;
    variant: 'GREEN_CAP' | 'RED_CAP';
    patrolMinX: number;
    patrolMaxX: number;
  }>;
  items: Array<{
    id: string;
    kind: ItemKind;
    x: number;
    y: number;
    lockedByObstacleId?: string;
  }>;
  boss?: {
    name: string;
    x: number;
    y?: number;
    hp: number;
  };
  crashVehicles?: Array<{
    id: string;
    x: number;
    kind: CrashVehicle['kind'];
    color: string;
    needsStabilization: boolean;
    stabilizeHits?: number;
    hasTrappedVictim: boolean;
    cutHits?: number;
    calloutText?: string;
    initiallyBurning?: boolean;
    fireHp?: number;
  }>;
}

export interface HudSnapshot {
  screen: GameScreen;
  levelIndex: number;
  levelCode: string;
  levelName: string;
  hp: number; // 0 to 10 (each heart = 2 units, allowing half-hearts)
  maxHp: number;
  air: number; // 0 to 100
  maxAir: number;
  hosePressure: number; // 0 to 100
  hosePressureLockout: boolean;
  activeTool: ToolType;
  kittensRescued: number;
  kittensTotal: number;
  civiliansRescued: number;
  civiliansTotal: number;
  fireRemainingPct: number; // 0 to 100
  score: number;
  timeRemaining: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimerPct: number;
  isHazmat: boolean;
  hazmatLeaksRemaining: number;
  hazmatLeaksTotal: number;
  hazmatWorkersRemaining: number;
  hazmatWorkersTotal: number;
  isVehicleRescue: boolean;
  rescueVehiclesRemaining: number;
  rescueVehiclesTotal: number;
  isDriving: boolean;
  isTopDownDriving: boolean;
  drivingSpeedKmh: number;
  drivingProgressPct: number;
  drivingDistanceRemainingM: number;
  drivingHornCooldownPct: number;
  isGersa: boolean;
  gersaTargetsRescued: number;
  gersaTargetsTotal: number;
  gersaDepthM: number;
  isUsar: boolean;
  usarVictimsRescued: number;
  usarVictimsTotal: number;
  usarShoredCount: number;
  usarShoredTotal: number;
  usarQuakeState: 'CALM' | 'WARNING' | 'SHAKING';
  usarQuakeCountdown: number;
  bossHpPct: number | null;
  bossName: string | null;
  statusBanner: string | null;
  stageStats: {
    civiliansRescued: number;
    civiliansTotal: number;
    kittensRescued: number;
    kittensTotal: number;
    timeBonus: number;
    totalScore: number;
    /** Puntos obtenidos solo en esta etapa (para el ranking por etapa) */
    stageScore: number;
    levelId: string;
  } | null;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  actionHeld: boolean;
  actionJustPressed: boolean;
  selectTool?: ToolType;
}
