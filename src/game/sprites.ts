import { Agitator, BossState, BuildingDef, CrashVehicle, GersaHazard, GersaSonarPing, GersaTarget, HazmatLeak, ItemKind, LadderBuildingDef, LadderCell, LevelBiome, ObstacleNode, PortStructure, PortWorker, PropDef, RescueTarget, StairDef, ToolType, TopDownProp, TopDownTrackPoint, TopDownTrafficVehicle, UsarAcousticPing, UsarBreachWall, UsarDustCloud, UsarK9Dog, UsarRubblePile, UsarShoringSpot, UsarTunnelZone, WindowGranny } from './types';

// High-detail 16-bit virtual canvas dimensions (16:9 SNES/Arcade Hi-Res)
export const V_WIDTH = 640;
export const V_HEIGHT = 360;
export const SIDEWALK_Y = 294;
export const GROUND_Y = 318; // Firefighter feet y on street/sidewalk

// Offscreen cache for static detailed building facades (blitted at 60fps with zero lag)
const buildingCache = new Map<string, HTMLCanvasElement>();

function pRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function outlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#0f1219'
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.fillStyle = outline;
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function getFirefighterBob(
  anim: 'IDLE' | 'WALK' | 'RUN' | 'CROUCH' | 'AXE' | 'HALLIGAN' | 'CELEBRATE' | 'HURT',
  animTime: number,
  spraying: boolean
): number {
  const isMoving = anim === 'WALK' || anim === 'RUN';
  if (isMoving) return Math.round(Math.abs(Math.cos(animTime * 12)) * -1.5);
  if (anim === 'IDLE' && !spraying) return Math.round(Math.sin(animTime * 2.8) * 0.6);
  if (anim === 'CELEBRATE') return Math.round(Math.abs(Math.sin(animTime * 9)) * -3);
  return 0;
}

/**
 * Computes exact pixel coordinates of the silver hose nozzle (pitón) tip
 * so the pressurized water beam & droplets emerge directly from the nozzle in all stances.
 */
export function getHoseNozzleTip(
  px: number,
  py: number,
  opts: {
    facing: 1 | -1;
    anim: 'IDLE' | 'WALK' | 'RUN' | 'CROUCH' | 'AXE' | 'HALLIGAN' | 'CELEBRATE' | 'HURT';
    animTime: number;
    aimUp: boolean;
    spraying: boolean;
  }
): { x: number; y: number; angle: number } {
  const isCrouch = opts.anim === 'CROUCH';
  const crouchY = isCrouch ? 10 : 0;
  const bob = getFirefighterBob(opts.anim, opts.animTime, opts.spraying);
  const leanX = opts.anim === 'RUN' ? 2 : opts.anim === 'HURT' ? -3 : opts.spraying ? -1 : 0;
  const pivotLocalX = 3 + leanX;
  const pivotLocalY = -33 + crouchY + bob;
  const aimAngle = opts.aimUp ? -0.66 : 0;
  const localTipX = 23;
  const localTipY = 0.5;
  const rx = localTipX * Math.cos(aimAngle) - localTipY * Math.sin(aimAngle);
  const ry = localTipX * Math.sin(aimAngle) + localTipY * Math.cos(aimAngle);
  return {
    x: Math.round(px) + opts.facing * (pivotLocalX + rx),
    y: Math.round(py) + pivotLocalY + ry,
    angle: aimAngle,
  };
}

export function getDeconNozzleTip(
  px: number,
  py: number,
  opts: {
    facing: 1 | -1;
    anim: 'IDLE' | 'WALK' | 'RUN' | 'CROUCH' | 'AXE' | 'HALLIGAN' | 'CELEBRATE' | 'HURT';
    animTime: number;
    spraying: boolean;
  }
): { x: number; y: number } {
  const isCrouch = opts.anim === 'CROUCH';
  const crouchY = isCrouch ? 10 : 0;
  const bob = getFirefighterBob(opts.anim, opts.animTime, opts.spraying);
  const leanX = opts.anim === 'RUN' ? 2 : opts.anim === 'HURT' ? -3 : 0;
  return {
    x: Math.round(px) + opts.facing * (28 + leanX),
    y: Math.round(py) - 34 + crouchY + bob,
  };
}

/**
 * Draw EDB Firefighter (~66px tall at 640x360) with rock-solid pixel anchoring:
 * - Zero horizontal jitter when spraying water, aiming up, or switching tools
 * - Black & yellow helmet with red front shield saying "EDB"
 * - Tan neck shroud (esclavina), dark grey ERA mask w/ reflective visor, yellow SCBA tank
 * - Black turnout gear w/ yellow reflective stripes, brown belt, red flashlight, steel-toe boots
 */
export function drawFirefighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: {
    facing: 1 | -1;
    anim: 'IDLE' | 'WALK' | 'RUN' | 'CROUCH' | 'AXE' | 'HALLIGAN' | 'CELEBRATE' | 'HURT';
    animTime: number;
    tool: ToolType;
    aimUp: boolean;
    spraying: boolean;
    attackProgress: number; // 0..1
    invulnTimer: number;
    suitVariant?: 'TURNOUT' | 'HAZMAT_LIME' | 'RESCUE_ORANGE';
    deconSpraying?: boolean;
  }
) {
  if (opts.invulnTimer > 0 && Math.floor(opts.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const isHazmat = opts.suitVariant === 'HAZMAT_LIME';
  const isRescue = opts.suitVariant === 'RESCUE_ORANGE';

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Soft asphalt contact shadow
  ctx.fillStyle = 'rgba(10, 12, 18, 0.42)';
  ctx.fillRect(-16, -2, 32, 5);

  ctx.scale(opts.facing, 1);

  const isCrouch = opts.anim === 'CROUCH';
  const isWalk = opts.anim === 'WALK';
  const isRun = opts.anim === 'RUN';
  const isCelebrate = opts.anim === 'CELEBRATE';
  const isHurt = opts.anim === 'HURT';
  const isMoving = isWalk || isRun;

  // Smooth leg stride with constant phase frequency so walk->run has zero snap
  const freq = 12;
  const strideAmp = isRun ? 6 : isWalk ? 4.5 : 0;
  const stride = isMoving ? Math.sin(opts.animTime * freq) * strideAmp : 0;
  const liftL = isMoving ? Math.max(0, -Math.cos(opts.animTime * freq)) * (isRun ? 3 : 2) : 0;
  const liftR = isMoving ? Math.max(0, Math.cos(opts.animTime * freq)) * (isRun ? 3 : 2) : 0;

  const bob = getFirefighterBob(opts.anim, opts.animTime, opts.spraying);
  const crouchY = isCrouch ? 10 : 0;
  const leanX = isRun ? 2 : isHurt ? -3 : opts.spraying ? -1 : 0;
  const nozzleRecoil = 0;

  const OUTLINE = '#090b10';
  const SUIT_DARK = isHazmat ? '#4d7c0f' : isRescue ? '#c2410c' : '#161a23';
  const SUIT_MID = isHazmat ? '#84cc16' : isRescue ? '#f97316' : '#252b38';
  const SUIT_HI = isHazmat ? '#bef264' : isRescue ? '#fb923c' : '#363f52';
  const LEG_DARK = isHazmat ? '#4d7c0f' : '#161a23';
  const LEG_MID = isHazmat ? '#84cc16' : '#252b38';
  const LEG_HI = isHazmat ? '#bef264' : '#363f52';
  const STRIPE_YEL = isHazmat ? '#ecfccb' : '#facc15';
  const STRIPE_HI = isHazmat ? '#ffffff' : '#fef08a';
  const STRIPE_SHADE = isHazmat ? '#65a30d' : '#ca8a04';
  const TANK_YEL = isHazmat ? '#65a30d' : '#eab308';
  const TANK_DARK = isHazmat ? '#3f6212' : '#a16207';
  const SHROUD = isRescue ? '#1e3a5f' : '#b88346';
  const SHROUD_HI = isRescue ? '#2563eb' : '#d49d5e';
  const SHROUD_DARK = isRescue ? '#0f172a' : '#7c5021';
  const MASK_GREY = '#4b5563';
  const MASK_DARK = '#2e3540';
  const VISOR = isHazmat ? '#0f172a' : '#64748b';
  const VISOR_SHINE = isHazmat ? '#38bdf8' : '#f8fafc';
  const GLOVE = isHazmat ? '#111827' : isRescue ? '#1e293b' : '#9a632e';
  const GLOVE_HI = isHazmat ? '#374151' : isRescue ? '#94a3b8' : '#c28144';
  const BELT = isHazmat ? '#3f6212' : '#784421';
  const BUCKLE = '#cbd5e1';

  // --- SCBA TANK / ENCAPSULATED LEVEL A BACKPACK HUMP ---
  const tankY = -44 + crouchY + bob;
  outlinedRect(ctx, -17 + leanX, tankY, 8, 22, TANK_YEL, OUTLINE);
  pRect(ctx, -16 + leanX, tankY + 2, 3, 18, isHazmat ? SUIT_HI : STRIPE_HI);
  pRect(ctx, -12 + leanX, tankY + 2, 3, 18, TANK_DARK);
  pRect(ctx, -17 + leanX, tankY + 13, 8, 2, '#1e293b');
  if (!isHazmat) {
    outlinedRect(ctx, -15 + leanX, tankY - 4, 4, 4, '#94a3b8', OUTLINE);
  }

  // --- LEGS & BOOTS ---
  const brace = opts.spraying ? 3 : 0;
  const leftLegX = -8 - brace + stride * 0.85;
  const rightLegX = 2 + brace - stride * 0.85;
  const legTopY = -20 + crouchY;
  const legH = isCrouch ? 11 : 15;

  // Back leg
  outlinedRect(ctx, leftLegX, legTopY - liftL * 0.4, 7, legH, LEG_DARK, OUTLINE);
  pRect(ctx, leftLegX + 1, legTopY + 3 - liftL * 0.4, 5, 4, isHazmat ? '#65a30d' : isRescue ? '#ea580c' : '#334155');
  pRect(ctx, leftLegX, legTopY + legH - 5 - liftL * 0.4, 7, 3, STRIPE_SHADE);
  outlinedRect(ctx, leftLegX - 1, -5 - liftL, 10, 5, '#111319', OUTLINE);
  pRect(ctx, leftLegX + 4, -4 - liftL, 5, 4, isHazmat ? '#facc15' : STRIPE_SHADE);

  // Front leg
  outlinedRect(ctx, rightLegX, legTopY - liftR * 0.4, 8, legH, LEG_MID, OUTLINE);
  pRect(ctx, rightLegX + 1, legTopY + 1 - liftR * 0.4, 2, legH - 6, LEG_HI);
  pRect(ctx, rightLegX + 2, legTopY + 3 - liftR * 0.4, 5, 4, isHazmat ? '#bef264' : isRescue ? '#f97316' : '#475569');
  pRect(ctx, rightLegX + 3, legTopY + 4 - liftR * 0.4, 3, 1, isHazmat ? '#ecfccb' : '#94a3b8');
  pRect(ctx, rightLegX, legTopY + legH - 5 - liftR * 0.4, 8, 3, STRIPE_YEL);
  pRect(ctx, rightLegX + 1, legTopY + legH - 5 - liftR * 0.4, 6, 1, STRIPE_HI);
  outlinedRect(ctx, rightLegX, -5 - liftR, 11, 5, '#141720', OUTLINE);
  pRect(ctx, rightLegX + 5, -4 - liftR, 6, 4, isHazmat ? '#facc15' : STRIPE_YEL);
  pRect(ctx, rightLegX + 6, -4 - liftR, 4, 1, STRIPE_HI);

  // --- TORSO ---
  const torsoY = -41 + crouchY + bob;
  const torsoH = isCrouch ? 18 : 23;
  outlinedRect(ctx, -10 + leanX, torsoY, 21, torsoH, SUIT_MID, OUTLINE);
  pRect(ctx, -10 + leanX, torsoY, 5, torsoH, SUIT_DARK);
  pRect(ctx, 7 + leanX, torsoY + 1, 3, torsoH - 2, SUIT_HI);
  if (isHazmat) {
    // Diagonal storm-flap zipper seam & HAZMAT chest placard patch
    pRect(ctx, -1 + leanX, torsoY + 2, 3, torsoH - 6, '#365314');
    pRect(ctx, -10 + leanX, torsoY + 6, 21, 3, '#bef264');
    pRect(ctx, -8 + leanX, torsoY + 12, 6, 5, '#facc15');
    pRect(ctx, -6 + leanX, torsoY + 14, 2, 2, '#0f172a');
  } else {
    pRect(ctx, -10 + leanX, torsoY + 6, 21, 4, STRIPE_YEL);
    pRect(ctx, -8 + leanX, torsoY + 6, 16, 1, STRIPE_HI);
    pRect(ctx, -10 + leanX, torsoY + torsoH - 8, 21, 3, STRIPE_SHADE);
    // Brown belt + metallic buckle
    pRect(ctx, -10 + leanX, torsoY + torsoH - 5, 21, 4, BELT);
    outlinedRect(ctx, 2 + leanX, torsoY + torsoH - 5, 6, 4, BUCKLE, OUTLINE);
    pRect(ctx, 4 + leanX, torsoY + torsoH - 4, 2, 2, '#475569');
    // Red chest flashlight
    outlinedRect(ctx, 5 + leanX, torsoY + 1, 4, 7, '#dc2626', OUTLINE);
    pRect(ctx, 5 + leanX, torsoY, 4, 2, '#f8fafc');
    // SCBA shoulder harness
    pRect(ctx, -6 + leanX, torsoY, 3, 9, '#52525b');
    pRect(ctx, 3 + leanX, torsoY, 3, 8, '#52525b');
  }

  // --- HEAD ---
  const headY = torsoY - 19;
  if (isHazmat) {
    // Lime-green vapor-tight Level A encapsulated hood + large dark panoramic visor
    outlinedRect(ctx, -11 + leanX, headY - 4, 23, 24, SUIT_MID, OUTLINE);
    pRect(ctx, -10 + leanX, headY - 3, 20, 4, SUIT_HI);
    pRect(ctx, -11 + leanX, headY + 14, 23, 6, SUIT_DARK);
    // Wide panoramic dark face shield
    outlinedRect(ctx, -2 + leanX, headY + 1, 15, 13, '#1e293b', OUTLINE);
    pRect(ctx, 0 + leanX, headY + 2, 12, 10, VISOR);
    pRect(ctx, 2 + leanX, headY + 3, 3, 7, VISOR_SHINE);
    pRect(ctx, 6 + leanX, headY + 3, 4, 2, '#f8fafc');
    // Black rubber hood seal & top exhaust valve
    pRect(ctx, -1 + leanX, headY + 14, 13, 2, '#111827');
    pRect(ctx, -8 + leanX, headY + 6, 4, 4, '#365314');
  } else if (isRescue) {
    // Technical Rescue neck protection & face with rescue goggles
    outlinedRect(ctx, -12 + leanX, headY + 9, 20, 11, SHROUD, OUTLINE);
    pRect(ctx, -10 + leanX, headY + 10, 6, 8, SHROUD_HI);
    pRect(ctx, -12 + leanX, headY + 15, 8, 5, SHROUD_DARK);

    // Face + chinstrap + rescue eye goggles
    outlinedRect(ctx, -5 + leanX, headY + 2, 16, 15, '#e2b086', OUTLINE);
    pRect(ctx, -5 + leanX, headY + 11, 15, 3, '#1e293b'); // chinstrap
    outlinedRect(ctx, 0 + leanX, headY + 3, 12, 7, '#0f172a', OUTLINE); // rescue goggles
    pRect(ctx, 2 + leanX, headY + 4, 9, 5, '#38bdf8');
    pRect(ctx, 3 + leanX, headY + 5, 3, 2, '#f8fafc');
    pRect(ctx, 4 + leanX, headY + 14, 4, 2, '#9a3412');

    // Blue Rescue Helmet (Casco de Rescate Azul) with yellow reflective stripes & crest
    outlinedRect(ctx, -11 + leanX, headY - 8, 23, 11, '#1d4ed8', OUTLINE);
    pRect(ctx, -9 + leanX, headY - 7, 19, 3, '#3b82f6');
    outlinedRect(ctx, -4 + leanX, headY - 11, 8, 4, '#1e40af', OUTLINE);
    pRect(ctx, -3 + leanX, headY - 10, 6, 1, '#93c5fd');
    pRect(ctx, -8 + leanX, headY - 5, 4, 3, '#facc15');
    pRect(ctx, 7 + leanX, headY - 5, 4, 3, '#facc15');
    pRect(ctx, -13 + leanX, headY + 1, 27, 3, '#0f172a');
    pRect(ctx, -11 + leanX, headY + 1, 23, 1, '#60a5fa');
    outlinedRect(ctx, 2 + leanX, headY - 7, 10, 8, '#facc15', OUTLINE);
    pRect(ctx, 3 + leanX, headY - 6, 8, 1, '#fef08a');
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 5px monospace';
    ctx.fillText('RES', 2.5 + leanX, headY - 1);
  } else {
    outlinedRect(ctx, -13 + leanX, headY + 8, 22, 12, SHROUD, OUTLINE);
    pRect(ctx, -11 + leanX, headY + 9, 6, 9, SHROUD_HI);
    pRect(ctx, -13 + leanX, headY + 15, 8, 5, SHROUD_DARK);

    // Full-face SCBA (ERA) mask
    outlinedRect(ctx, -6 + leanX, headY + 2, 17, 16, MASK_DARK, OUTLINE);
    pRect(ctx, -4 + leanX, headY + 3, 13, 8, VISOR);
    pRect(ctx, -2 + leanX, headY + 4, 3, 6, VISOR_SHINE);
    pRect(ctx, 1 + leanX, headY + 4, 3, 1, VISOR_SHINE);
    outlinedRect(ctx, 1 + leanX, headY + 11, 8, 7, MASK_GREY, OUTLINE);
    pRect(ctx, 3 + leanX, headY + 12, 4, 5, '#6b7280');
    pRect(ctx, 4 + leanX, headY + 14, 2, 2, '#374151');

    // Black & yellow structural helmet
    outlinedRect(ctx, -11 + leanX, headY - 8, 23, 11, '#141720', OUTLINE);
    pRect(ctx, -9 + leanX, headY - 7, 19, 3, '#272c3a');
    outlinedRect(ctx, -4 + leanX, headY - 11, 8, 4, STRIPE_YEL, OUTLINE);
    pRect(ctx, -3 + leanX, headY - 10, 6, 1, STRIPE_HI);
    pRect(ctx, -8 + leanX, headY - 5, 4, 3, STRIPE_YEL);
    pRect(ctx, 7 + leanX, headY - 5, 4, 3, STRIPE_YEL);
    pRect(ctx, -14 + leanX, headY + 1, 29, 3, OUTLINE);
    pRect(ctx, -12 + leanX, headY + 1, 25, 1, '#475569');
    outlinedRect(ctx, 2 + leanX, headY - 7, 10, 8, '#dc2626', OUTLINE);
    pRect(ctx, 3 + leanX, headY - 6, 8, 1, '#f87171');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 5px monospace';
    ctx.fillText('EDB', 2.5 + leanX, headY - 1);
  }

  // --- ARMS & ACTIVE TOOL ---
  const armY = torsoY + 4;

  if (isCelebrate) {
    outlinedRect(ctx, 7 + leanX, armY - 16, 6, 14, SUIT_MID, OUTLINE);
    pRect(ctx, 7 + leanX, armY - 10, 6, 3, STRIPE_YEL);
    outlinedRect(ctx, 7 + leanX, armY - 21, 5, 5, GLOVE, OUTLINE);
    pRect(ctx, 7 + leanX, armY - 25, 2, 4, GLOVE_HI);
    pRect(ctx, 10 + leanX, armY - 25, 2, 4, GLOVE_HI);
    outlinedRect(ctx, -14 + leanX, armY - 12, 6, 13, SUIT_DARK, OUTLINE);
    outlinedRect(ctx, -15 + leanX, armY - 17, 5, 5, GLOVE, OUTLINE);
    pRect(ctx, -15 + leanX, armY - 21, 2, 4, GLOVE_HI);
    pRect(ctx, -12 + leanX, armY - 21, 2, 4, GLOVE_HI);
  } else if (isHurt) {
    outlinedRect(ctx, 3 + leanX, armY - 4, 11, 6, SUIT_MID, OUTLINE);
    outlinedRect(ctx, 11 + leanX, armY - 7, 5, 5, GLOVE, OUTLINE);
  } else if (opts.tool === 'HOSE') {
    const aimAngle = opts.aimUp ? -0.66 : 0;
    ctx.save();
    ctx.translate(3 + leanX + nozzleRecoil, armY + 4);
    ctx.rotate(aimAngle);

    outlinedRect(ctx, -4, -3, 14, 7, SUIT_MID, OUTLINE);
    pRect(ctx, 2, -3, 4, 7, STRIPE_YEL);
    pRect(ctx, 2, -3, 4, 2, STRIPE_HI);
    outlinedRect(ctx, 9, -3, 6, 6, GLOVE, OUTLINE);
    pRect(ctx, 10, -2, 3, 2, GLOVE_HI);

    // Hose coupling & silver pitón (nozzle)
    pRect(ctx, -11, 1, 21, 4, '#94a3b8');
    pRect(ctx, -11, 1, 21, 1, '#e2e8f0');
    outlinedRect(ctx, 13, -2, 9, 5, '#64748b', OUTLINE);
    pRect(ctx, 19, -3, 4, 7, '#cbd5e1');

    if (opts.spraying) {
      pRect(ctx, 23, -3, 6, 7, '#bae6fd');
      pRect(ctx, 24, -1, 5, 3, '#ffffff');
    }
    ctx.restore();
  } else if (opts.tool === 'AXE') {
    if (isHazmat) {
      // HAZMAT Slot 2: Black rubber plug (left/forward) + Black rubber mallet (swinging!)
      outlinedRect(ctx, 11 + leanX, armY + 3, 7, 5, '#111827', OUTLINE);
      pRect(ctx, 17 + leanX, armY + 4, 4, 3, '#1f2937');
      const swing =
        opts.attackProgress > 0 ? -1.45 + Math.sin(opts.attackProgress * Math.PI) * 2.55 : -0.3;
      ctx.save();
      ctx.translate(2 + leanX, armY + 3);
      ctx.rotate(swing);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      // Black rubber mallet handle + heavy cylindrical black rubber head
      outlinedRect(ctx, 11, -18, 3, 22, '#1f2937', OUTLINE);
      outlinedRect(ctx, 7, -23, 11, 7, '#111827', OUTLINE);
      pRect(ctx, 9, -22, 7, 2, '#374151');
      ctx.restore();

      if (opts.attackProgress > 0.25 && opts.attackProgress < 0.85) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, armY + 2, 23, -0.85, 0.7);
        ctx.stroke();
      }
    } else if (isRescue) {
      // VEHICLE RESCUE Slot 2: Yellow stepped stabilization wedge + short mallet swing
      outlinedRect(ctx, 11 + leanX, armY + 3, 8, 5, '#facc15', OUTLINE);
      pRect(ctx, 12 + leanX, armY + 4, 4, 2, '#fef08a');
      const swing =
        opts.attackProgress > 0 ? -1.45 + Math.sin(opts.attackProgress * Math.PI) * 2.55 : -0.3;
      ctx.save();
      ctx.translate(2 + leanX, armY + 3);
      ctx.rotate(swing);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      outlinedRect(ctx, 11, -17, 3, 21, '#334155', OUTLINE);
      outlinedRect(ctx, 8, -22, 10, 6, '#facc15', OUTLINE);
      pRect(ctx, 9, -21, 8, 2, '#fef08a');
      ctx.restore();

      if (opts.attackProgress > 0.25 && opts.attackProgress < 0.85) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, armY + 2, 23, -0.85, 0.7);
        ctx.stroke();
      }
    } else {
      const swing =
        opts.attackProgress > 0 ? -1.55 + Math.sin(opts.attackProgress * Math.PI) * 2.65 : -0.35;
      ctx.save();
      ctx.translate(2 + leanX, armY + 3);
      ctx.rotate(swing);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      outlinedRect(ctx, 11, -19, 3, 24, '#92400e', OUTLINE);
      outlinedRect(ctx, 13, -21, 9, 7, '#dc2626', OUTLINE);
      pRect(ctx, 19, -21, 3, 7, '#e2e8f0');
      ctx.restore();

      if (opts.attackProgress > 0.25 && opts.attackProgress < 0.85) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, armY + 2, 24, -0.9, 0.7);
        ctx.stroke();
      }
    }
  } else {
    if (isHazmat) {
      // HAZMAT Slot 3: Pressurized Decontamination Spray Canister & Spray Lance/Applicator
      ctx.save();
      ctx.translate(2 + leanX, armY + 4);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      // Handheld pressurized decon sprayer canister + pump top + metallic lance
      outlinedRect(ctx, 7, -1, 8, 12, '#10b981', OUTLINE);
      pRect(ctx, 8, 1, 3, 9, '#6ee7b7');
      outlinedRect(ctx, 9, -4, 4, 3, '#facc15', OUTLINE);
      outlinedRect(ctx, 13, -3, 13, 2, '#cbd5e1', OUTLINE);
      outlinedRect(ctx, 24, -4, 4, 4, '#34d399', OUTLINE);
      if (opts.deconSpraying) {
        pRect(ctx, 28, -5, 5, 6, '#a7f3d0');
        pRect(ctx, 29, -3, 4, 2, '#ffffff');
      }
      ctx.restore();
    } else if (isRescue) {
      // VEHICLE RESCUE Slot 3: Hydraulic Spreader/Cutter ("Mandíbula de la Vida")
      const thrust = opts.attackProgress > 0 ? Math.sin(opts.attackProgress * Math.PI) * 7 : 0;
      const jawSpread = opts.attackProgress > 0 ? 4 + Math.sin(opts.attackProgress * Math.PI) * 5 : 3;
      ctx.save();
      ctx.translate(2 + leanX + thrust, armY + 4);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      // Red/yellow hydraulic power body + black handle loop
      outlinedRect(ctx, 4, -5, 16, 9, '#dc2626', OUTLINE);
      pRect(ctx, 6, -4, 10, 3, '#facc15');
      outlinedRect(ctx, 6, 3, 6, 4, '#1e293b', OUTLINE);
      // Twin articulated silver steel jaws
      outlinedRect(ctx, 19, -4 - jawSpread * 0.45, 11, 4, '#cbd5e1', OUTLINE);
      pRect(ctx, 27, -4 - jawSpread * 0.45, 4, 2, '#ffffff');
      outlinedRect(ctx, 19, 1 + jawSpread * 0.45, 11, 4, '#94a3b8', OUTLINE);
      pRect(ctx, 27, 2 + jawSpread * 0.45, 4, 2, '#e2e8f0');
      ctx.restore();

      if (opts.attackProgress > 0.2 && opts.attackProgress < 0.85) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(24, armY + 4, 14, -0.75, 0.75);
        ctx.stroke();
      }
    } else {
      const swing =
        opts.attackProgress > 0 ? -1.2 + Math.sin(opts.attackProgress * Math.PI) * 2.2 : -0.22;
      ctx.save();
      ctx.translate(2 + leanX, armY + 4);
      ctx.rotate(swing);
      outlinedRect(ctx, -3, -3, 13, 7, SUIT_MID, OUTLINE);
      pRect(ctx, 3, -3, 3, 7, STRIPE_YEL);
      outlinedRect(ctx, 9, -3, 6, 5, GLOVE, OUTLINE);
      outlinedRect(ctx, -6, -4, 32, 3, '#94a3b8', OUTLINE);
      pRect(ctx, -6, -4, 32, 1, '#e2e8f0');
      outlinedRect(ctx, 23, -10, 5, 11, '#cbd5e1', OUTLINE);
      pRect(ctx, 27, -8, 4, 3, '#f8fafc');
      pRect(ctx, -10, -5, 5, 2, '#cbd5e1');
      pRect(ctx, -10, -1, 5, 2, '#cbd5e1');
      ctx.restore();

      if (opts.attackProgress > 0.25 && opts.attackProgress < 0.85) {
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(12, armY + 3, 26, -0.7, 0.55);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

export function drawValparaisoBackground(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  skyTop: string,
  skyBottom: string,
  isInterior: boolean,
  levelWidth: number,
  cameraY = 0,
  stairs: StairDef[] = [],
  time = 0,
  biome: LevelBiome = 'URBAN'
) {
  if (isInterior) {
    // Rich Super Nintendo 16-bit 3-floor burning Valparaíso casona cross-section
    const skyGrad = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
    skyGrad.addColorStop(0, '#090d1a');
    skyGrad.addColorStop(0.55, '#1e1120');
    skyGrad.addColorStop(1, '#2d120c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

    // Distant night Valparaíso hillside lights visible outside casona windows / gable
    const starOff = -(cameraX * 0.15) % 240;
    for (let sx = starOff - 240; sx < V_WIDTH + 240; sx += 240) {
      pRect(ctx, sx + 40, 62, 2, 2, '#fef08a');
      pRect(ctx, sx + 120, 48, 2, 2, '#fde68a');
      pRect(ctx, sx + 185, 76, 2, 2, '#bae6fd');
      pRect(ctx, sx + 88, 128, 3, 2, '#fb923c');
    }

    const floors = [
      { y: 318, ceilY: 194, wallTop: '#3d1514', stripe: '#4c1b19', dado: '#5c3317', label: 'PISO 1 · HALL DE ENTRADA' },
      { y: 174, ceilY: 50, wallTop: '#452414', stripe: '#562d1a', dado: '#4a2511', label: 'PISO 2 · GALERÍA' },
      { y: 30, ceilY: -112, wallTop: '#2c1816', stripe: '#3b211d', dado: '#3f2212', label: 'PISO 3 · ÁTICO GENERAL' },
    ];

    const startWorldX = Math.max(20, Math.floor(cameraX / 160) * 160 - 160);
    const endWorldX = Math.min(levelWidth - 20, cameraX + V_WIDTH + 160);

    // Draw interior walls, wallpaper, wainscoting, windows, chandeliers, and timber columns for all 3 stories
    for (const fl of floors) {
      const sy = Math.round(fl.y - cameraY);
      const sCeil = Math.round(fl.ceilY - cameraY);
      if (sy < -40 || sCeil > V_HEIGHT + 40) continue;
      const roomH = fl.y - fl.ceilY;

      // Exterior brickwork framing outer walls of the casona
      const leftWallSx = Math.round(20 - cameraX);
      const rightWallSx = Math.round(levelWidth - 20 - cameraX);
      const wallSpanX = Math.max(0, leftWallSx);
      if (wallSpanX > 0) {
        pRect(ctx, 0, sCeil, wallSpanX, roomH, '#160908');
      }

      const bgStart = Math.max(20, startWorldX);
      const bgEnd = Math.min(levelWidth - 20, endWorldX);
      if (bgEnd > bgStart) {
        pRect(ctx, Math.round(bgStart - cameraX), sCeil, Math.round(bgEnd - bgStart), roomH, fl.wallTop);
      }

      for (let wx = startWorldX; wx < endWorldX; wx += 160) {
        if (wx < 20 || wx >= levelWidth - 20) continue;
        const sx = Math.round(wx - cameraX);
        const panelW = Math.min(160, levelWidth - 20 - wx);

        // Victorian vertical damask wallpaper stripes
        for (let st = 14; st < panelW - 8; st += 20) {
          pRect(ctx, sx + st, sCeil + 6, 4, roomH - 34, fl.stripe);
        }

        // Warm fire-glow & ceiling soot gradient
        pRect(ctx, sx, sCeil, panelW, 18, 'rgba(10, 6, 6, 0.55)');
        pRect(ctx, sx, sCeil + 18, panelW, 12, 'rgba(15, 8, 6, 0.28)');

        // Wooden dado wainscoting & chair rail along lower wall
        pRect(ctx, sx, sy - 32, panelW, 32, fl.dado);
        pRect(ctx, sx, sy - 34, panelW, 3, '#7c4722');
        pRect(ctx, sx, sy - 31, panelW, 1, '#241008');
        for (let px = sx + 12; px < sx + panelW - 10; px += 22) {
          outlinedRect(ctx, px, sy - 27, 14, 21, shadeHex(fl.dado, 0.85), '#1c0c06');
        }

        // Tall SNES window or ornate interior props grounded cleanly
        if ((Math.floor(wx / 160) + (fl.y === 174 ? 1 : 0)) % 2 === 0 && panelW >= 120) {
          // Arched tall window looking outside into the night harbor
          const winX = sx + 54;
          const winY = sy - 96;
          outlinedRect(ctx, winX - 3, winY - 3, 56, 56, '#78350f', '#0f0805');
          pRect(ctx, winX, winY, 50, 50, '#1e293b');
          pRect(ctx, winX + 6, winY + 26, 38, 22, '#9a3412');
          pRect(ctx, winX + 12, winY + 14, 26, 16, '#fb923c');
          pRect(ctx, winX + 24, winY, 2, 50, '#451a03');
          pRect(ctx, winX, winY + 24, 50, 2, '#451a03');
          // Torn crimson velvet curtains
          outlinedRect(ctx, winX - 7, winY - 2, 11, 56, '#991b1b', '#0f0805');
          outlinedRect(ctx, winX + 46, winY - 2, 11, 56, '#991b1b', '#0f0805');
        } else if (panelW >= 120) {
          // Crooked framed painting + wall shelf/candlestick
          outlinedRect(ctx, sx + 56, sy - 86, 36, 26, '#713f12', '#140805');
          pRect(ctx, sx + 60, sy - 82, 28, 18, '#0c4a6e');
          pRect(ctx, sx + 64, sy - 74, 10, 10, '#ca8a04');
          pRect(ctx, sx + 74, sy - 78, 10, 14, '#15803d');
          // Grounded wooden console table / radiator / fallen chairs
          outlinedRect(ctx, sx + 50, sy - 24, 48, 5, '#7c4722', '#120704');
          pRect(ctx, sx + 54, sy - 19, 4, 19, '#451a03');
          pRect(ctx, sx + 90, sy - 19, 4, 19, '#451a03');
        }

        // Hanging flickering brass chandelier on Piso 1 & Piso 2
        if (fl.y > 40 && Math.floor(wx / 160) % 2 === 1 && panelW >= 120) {
          const cx = sx + 82;
          pRect(ctx, cx - 1, sCeil + 18, 2, 14, '#78350f');
          outlinedRect(ctx, cx - 14, sCeil + 32, 28, 4, '#ca8a04', '#120704');
          pRect(ctx, cx - 12, sCeil + 28, 3, 4, '#fef08a');
          pRect(ctx, cx + 9, sCeil + 28, 3, 4, '#fef08a');
          if (Math.sin(time * 12 + wx) > -0.3) {
            pRect(ctx, cx - 12, sCeil + 25, 3, 3, '#f97316');
            pRect(ctx, cx + 9, sCeil + 25, 3, 3, '#facc15');
          }
        }

        // Structural timber load-bearing column
        outlinedRect(ctx, sx, sCeil + 16, 12, roomH - 16, '#5c3317', '#140805');
        pRect(ctx, sx + 2, sCeil + 16, 3, roomH - 16, '#7c4722');
        pRect(ctx, sx - 2, sCeil + 16, 16, 6, '#78350f');
      }

      // Floor plaque on left section of each floor
      const plaqueX = Math.round((fl.y === 174 ? 1050 : 120) - cameraX);
      if (plaqueX > -160 && plaqueX < V_WIDTH + 160) {
        outlinedRect(ctx, plaqueX, sCeil + 24, 152, 15, '#1c0d08', '#090504');
        pRect(ctx, plaqueX + 1, sCeil + 25, 150, 1, '#92400e');
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 7px monospace';
        ctx.fillText(fl.label, plaqueX + 8, sCeil + 34);
      }

      // Thick outer masonry walls sealing left & right ends of casona
      if (leftWallSx > -30) {
        outlinedRect(ctx, leftWallSx - 20, sCeil, 20, roomH, '#451a03', '#090504');
      }
      if (rightWallSx < V_WIDTH + 30) {
        outlinedRect(ctx, rightWallSx, sCeil, 24, roomH, '#451a03', '#090504');
      }
    }

    // Attic angled pitched roof trusses above Piso 3 (ceilY = -112)
    const roofCeilSy = Math.round(-112 - cameraY);
    if (roofCeilSy > -60 && roofCeilSy < V_HEIGHT) {
      pRect(ctx, 0, Math.max(0, roofCeilSy - 60), V_WIDTH, 60, '#140906');
      for (let wx = startWorldX; wx < endWorldX; wx += 140) {
        const sx = Math.round(wx - cameraX);
        outlinedRect(ctx, sx, roofCeilSy, 140, 16, '#451a03', '#0f0603');
        pRect(ctx, sx, roofCeilSy + 3, 140, 3, '#78350f');
        // Diagonal roof rafters
        ctx.strokeStyle = '#5c3317';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx + 10, roofCeilSy + 14);
        ctx.lineTo(sx + 70, roofCeilSy - 26);
        ctx.lineTo(sx + 130, roofCeilSy + 14);
        ctx.stroke();
      }
    }

    // Brick fireplace/boiler chimney framing Boss chamber at far right of Piso 3
    const bossBgX = Math.round(1265 - cameraX);
    const bossBgY = Math.round(30 - cameraY);
    if (bossBgX < V_WIDTH + 60 && bossBgX + 180 > -60 && bossBgY > -40 && bossBgY < V_HEIGHT + 160) {
      outlinedRect(ctx, bossBgX, bossBgY - 120, 160, 120, '#3f1512', '#0f0605');
      for (let by = bossBgY - 110; by < bossBgY; by += 14) {
        for (let bx = bossBgX + 6; bx < bossBgX + 148; bx += 22) {
          pRect(ctx, bx + ((by % 28) ? 8 : 0), by, 14, 8, '#7f1d1d');
        }
      }
    }

    // 20px Cross-Section Floor Slabs for Piso 2 (y=174..194) and Piso 3 (y=30..50), leaving stairwell openings!
    const drawCrossSectionSlab = (slabY: number, holes: Array<[number, number]>) => {
      const sy = Math.round(slabY - cameraY);
      if (sy + 24 < 0 || sy > V_HEIGHT) return;

      const sortedHoles = [...holes].sort((a, b) => a[0] - b[0]);
      const segments: Array<[number, number]> = [];
      let cursor = 16;
      for (const [hStart, hEnd] of sortedHoles) {
        if (hStart > cursor) segments.push([cursor, hStart]);
        cursor = Math.max(cursor, hEnd);
      }
      if (cursor < levelWidth - 16) segments.push([cursor, levelWidth - 16]);

      for (const [segStart, segEnd] of segments) {
        const sx = Math.round(segStart - cameraX);
        const sw = Math.round(segEnd - segStart);
        if (sx + sw < -20 || sx > V_WIDTH + 20) continue;

        outlinedRect(ctx, sx, sy, sw, 20, '#3b1c0e', '#0c0503');
        // Hardwood plank top walkable surface
        pRect(ctx, sx, sy, sw, 5, '#92400e');
        pRect(ctx, sx, sy, sw, 2, '#b45309');
        // Structural floor joist dividers
        for (let jx = Math.ceil(segStart / 48) * 48; jx < segEnd - 8; jx += 48) {
          const js = Math.round(jx - cameraX);
          pRect(ctx, js, sy + 5, 6, 13, '#5c3317');
          pRect(ctx, js + 2, sy + 7, 2, 9, '#1c0c06');
        }
        // Dark ceiling underside trim
        pRect(ctx, sx, sy + 17, sw, 3, '#1f0d07');
      }
    };

    const p2Holes: Array<[number, number]> = [];
    const p3Holes: Array<[number, number]> = [];
    for (const st of stairs) {
      const minX = Math.min(st.xBottom, st.xTop) - 6;
      const maxX = Math.max(st.xBottom, st.xTop) + 6;
      if (Math.abs(st.yTop - 174) < 15) p2Holes.push([minX, maxX]);
      if (Math.abs(st.yTop - 30) < 15) p3Holes.push([minX, maxX]);
    }
    drawCrossSectionSlab(174, p2Holes);
    drawCrossSectionSlab(30, p3Holes);

    // Ground floor (Piso 1) base slab (y = 318..360)
    const p1Sy = Math.round(318 - cameraY);
    if (p1Sy < V_HEIGHT) {
      pRect(ctx, 0, p1Sy, V_WIDTH, V_HEIGHT - p1Sy + 20, '#3b1c0e');
      pRect(ctx, 0, p1Sy, V_WIDTH, 5, '#92400e');
      pRect(ctx, 0, p1Sy, V_WIDTH, 2, '#b45309');
      const plankOff = -cameraX % 48;
      for (let x = plankOff - 48; x < V_WIDTH + 48; x += 48) {
        pRect(ctx, x, p1Sy + 6, 6, 36, '#5c3317');
        pRect(ctx, x + 2, p1Sy + 9, 2, 28, '#1c0c06');
      }
    }
    return;
  }

  // --- EXTERIOR SKY ---
  const skyGrad = ctx.createLinearGradient(0, 0, 0, SIDEWALK_Y);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(1, skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, V_WIDTH, SIDEWALK_Y);

  // PURE FOREST BIOME (100% Wildland Forest Fire — zero city buildings/sidewalks)
  if (biome === 'FOREST') {
    // Drifting dark wildfire smoke clouds across sky
    const smokeOff = -(cameraX * 0.06 + time * 14) % 300;
    for (let cx = smokeOff - 300; cx < V_WIDTH + 300; cx += 300) {
      pRect(ctx, cx + 10, 32, 92, 16, 'rgba(68, 64, 60, 0.45)');
      pRect(ctx, cx + 26, 22, 62, 14, 'rgba(87, 83, 78, 0.4)');
      pRect(ctx, cx + 145, 48, 108, 18, 'rgba(41, 37, 36, 0.5)');
      pRect(ctx, cx + 165, 38, 70, 12, 'rgba(120, 53, 15, 0.35)');
    }

    // Far Sierra / Quebrada mountain ridges with distant canyon fireline glow (parallax 0.10)
    const farOff = -(cameraX * 0.1) % 420;
    for (let hx = farOff - 420; hx < V_WIDTH + 420; hx += 420) {
      ctx.fillStyle = '#2c1814';
      ctx.beginPath();
      ctx.moveTo(hx, 210);
      ctx.lineTo(hx + 68, 86);
      ctx.lineTo(hx + 160, 114);
      ctx.lineTo(hx + 255, 68);
      ctx.lineTo(hx + 345, 104);
      ctx.lineTo(hx + 420, 142);
      ctx.lineTo(hx + 420, 235);
      ctx.lineTo(hx, 235);
      ctx.closePath();
      ctx.fill();

      // Flickering wildfire ridge glow on distant mountains
      const pulse = Math.floor(time * 8) % 2 === 0 ? 1 : 0;
      for (let gx = hx + 48; gx < hx + 390; gx += 34) {
        const gy = 104 + ((gx * 13) % 32);
        pRect(ctx, gx, gy, 16, 4 + pulse, '#ea580c');
        pRect(ctx, gx + 4, gy - 2, 7, 3, '#facc15');
      }
    }

    // Mid-distance silhouetted conifer forest slopes (parallax 0.20)
    const midOff = -(cameraX * 0.2) % 320;
    for (let hx = midOff - 320; hx < V_WIDTH + 320; hx += 320) {
      ctx.fillStyle = '#182b1d';
      ctx.beginPath();
      ctx.moveTo(hx, 238);
      ctx.lineTo(hx + 50, 134);
      ctx.lineTo(hx + 145, 148);
      ctx.lineTo(hx + 240, 122);
      ctx.lineTo(hx + 320, 156);
      ctx.lineTo(hx + 320, 294);
      ctx.lineTo(hx, 294);
      ctx.closePath();
      ctx.fill();

      // Distant silhouetted pine tops along the ridge
      for (let tx = hx + 6; tx < hx + 314; tx += 18) {
        const treeTopY = 112 + ((tx * 17) % 36);
        const col = tx % 36 === 6 ? '#112216' : '#1b3822';
        pRect(ctx, tx + 5, treeTopY, 4, 48, col);
        pRect(ctx, tx + 2, treeTopY + 8, 10, 10, col);
        pRect(ctx, tx, treeTopY + 18, 14, 14, col);
        pRect(ctx, tx - 2, treeTopY + 32, 18, 18, col);
        // Subtle orange under-lighting from active wildfire
        if (tx % 54 === 6) {
          pRect(ctx, tx + 1, treeTopY + 34, 12, 5, 'rgba(234, 88, 12, 0.35)');
        }
      }
    }

    // Near forest treeline wall right behind dirt trail (parallax 0.38)
    const nearOff = -(cameraX * 0.38) % 240;
    for (let hx = nearOff - 240; hx < V_WIDTH + 240; hx += 240) {
      pRect(ctx, hx, 206, 240, 90, '#122417');
      for (let i = 0; i < 8; i++) {
        const tx = hx + i * 30;
        const trunkH = 92 + (i % 3) * 18;
        pRect(ctx, tx + 10, SIDEWALK_Y - trunkH, 7, trunkH, i % 2 === 0 ? '#27170e' : '#332016');
        pRect(ctx, tx + 2, SIDEWALK_Y - trunkH - 12, 24, 34, i % 2 === 0 ? '#163821' : '#1b4328');
        pRect(ctx, tx - 2, SIDEWALK_Y - trunkH + 14, 32, 28, '#14331e');
      }
      // Low dry chaparral brush along the forest shoulder
      for (let bx = hx + 4; bx < hx + 236; bx += 20) {
        pRect(ctx, bx, SIDEWALK_Y - 14, 16, 14, bx % 40 === 4 ? '#365314' : '#713f12');
        pRect(ctx, bx + 3, SIDEWALK_Y - 18, 10, 6, bx % 40 === 4 ? '#4d7c0f' : '#a16207');
      }
    }

    // Warm golden wildfire haze band just above ground
    pRect(ctx, 0, SIDEWALK_Y - 22, V_WIDTH, 22, 'rgba(234, 88, 12, 0.16)');

    // Forest Trail Shoulder & Red-Clay Dirt Firebreak Road (NO city sidewalk or asphalt!)
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 18, '#5c3a21');
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 3, '#854d0e'); // dry pine-needle verge
    pRect(ctx, 0, SIDEWALK_Y + 15, V_WIDTH, 4, '#3f2311');
    pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, V_HEIGHT - (SIDEWALK_Y + 19), '#4a2c18');
    pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, 3, '#2d180b');

    // Tire ruts, gravel & dry grass tufts along forest trail
    const trailOff = -cameraX % 48;
    for (let tx = trailOff - 48; tx < V_WIDTH + 48; tx += 48) {
      pRect(ctx, tx + 4, SIDEWALK_Y - 3, 6, 4, '#a16207');
      pRect(ctx, tx + 24, SIDEWALK_Y - 2, 5, 3, '#4d7c0f');
      pRect(ctx, tx + 8, SIDEWALK_Y + 6, 12, 3, '#78350f');
      pRect(ctx, tx + 10, 326, 26, 3, '#3b2112');
      pRect(ctx, tx + 4, 344, 34, 3, '#3b2112');
      pRect(ctx, tx + 18, 333, 5, 3, '#78716c');
    }
    void levelWidth;
    return;
  }

  // WUI BIOME (Wildland-Urban Interface — Cerros Altos de Valparaíso / California Hills)
  if (biome === 'WUI') {
    const cloudOff = -(cameraX * 0.08 + time * 10) % 320;
    for (let cx = cloudOff - 320; cx < V_WIDTH + 320; cx += 320) {
      pRect(ctx, cx + 22, 36, 76, 16, 'rgba(148, 163, 184, 0.55)');
      pRect(ctx, cx + 34, 27, 52, 12, 'rgba(226, 232, 240, 0.55)');
      pRect(ctx, cx + 185, 52, 84, 15, 'rgba(120, 113, 108, 0.45)');
    }

    // Far Sierra/Cerro ridges with smoky wildfire rim (parallax 0.12)
    const farOff = -(cameraX * 0.12) % 440;
    for (let hx = farOff - 440; hx < V_WIDTH + 440; hx += 440) {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(hx, 195);
      ctx.lineTo(hx + 72, 84);
      ctx.lineTo(hx + 168, 104);
      ctx.lineTo(hx + 278, 62);
      ctx.lineTo(hx + 368, 94);
      ctx.lineTo(hx + 440, 132);
      ctx.lineTo(hx + 440, 220);
      ctx.lineTo(hx, 220);
      ctx.closePath();
      ctx.fill();

      for (let gx = hx + 30; gx < hx + 410; gx += 48) {
        pRect(ctx, gx, 110 + ((gx * 7) % 24), 14, 3, '#f97316');
      }
    }

    // Mid hillside blending green/dry canyon forest + colorful upper-cerro houses (parallax 0.22)
    const hillOff = -(cameraX * 0.22) % 380;
    const wuiWallPalette = ['#e11d48', '#facc15', '#0284c7', '#ea580c', '#16a34a', '#a16207'];
    for (let hx = hillOff - 380; hx < V_WIDTH + 380; hx += 380) {
      ctx.fillStyle = '#2c3a2b';
      ctx.beginPath();
      ctx.moveTo(hx, 225);
      ctx.lineTo(hx + 58, 108);
      ctx.lineTo(hx + 150, 124);
      ctx.lineTo(hx + 245, 82);
      ctx.lineTo(hx + 330, 118);
      ctx.lineTo(hx + 380, 150);
      ctx.lineTo(hx + 380, 260);
      ctx.lineTo(hx, 260);
      ctx.closePath();
      ctx.fill();

      // Pine & eucalyptus clusters mixed right beside hillside houses!
      for (let i = 0; i < 12; i++) {
        const mx = hx + 12 + i * 31;
        const baseY = i % 2 === 0 ? 156 : 134;
        if (i % 3 === 1) {
          // Distant house on the cerro
          const col = wuiWallPalette[i % wuiWallPalette.length];
          outlinedRect(ctx, mx, baseY, 22, 20, col, '#0f172a');
          pRect(ctx, mx - 1, baseY - 3, 24, 3, '#7f1d1d');
          pRect(ctx, mx + 4, baseY + 4, 4, 5, '#fef08a');
          pRect(ctx, mx + 13, baseY + 4, 4, 5, '#bae6fd');
        } else {
          // Tall hillside pine / eucalyptus beside the houses
          pRect(ctx, mx + 7, baseY - 12, 4, 38, '#3f2212');
          pRect(ctx, mx + 1, baseY - 16, 16, 16, '#14532d');
          pRect(ctx, mx - 2, baseY - 4, 22, 16, '#166534');
        }
      }

      // Dry hillside grass & rocky terrace retaining wall
      pRect(ctx, hx, 184, 380, 12, '#57534e');
      pRect(ctx, hx, 181, 380, 4, '#a16207');
    }

    // Worn mountain edge curb, dry golden brush shoulder & cracked hillside asphalt
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 18, '#78716c');
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 3, '#a16207'); // dry brush edge along curb
    pRect(ctx, 0, SIDEWALK_Y + 15, V_WIDTH, 4, '#57534e');
    pRect(ctx, 0, SIDEWALK_Y + 18, V_WIDTH, 1, '#0f172a');
    pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, V_HEIGHT - (SIDEWALK_Y + 19), '#3f3f46');
    pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, 3, '#27272a');

    const seamOff = -cameraX % 44;
    for (let sx = seamOff - 44; sx < V_WIDTH + 44; sx += 44) {
      pRect(ctx, sx + 6, SIDEWALK_Y - 2, 5, 3, '#ca8a04');
      pRect(ctx, sx, SIDEWALK_Y + 3, 1, 12, '#57534e');
    }
    const dashOff = -cameraX % 76;
    for (let dx = dashOff - 76; dx < V_WIDTH + 76; dx += 76) {
      pRect(ctx, dx + 12, 336, 36, 3, '#facc15');
    }
    void levelWidth;
    return;
  }

  // PORT OF VALPARAISO HAZMAT PIER APRON (Delantal del Muelle + Bahía + Cerros al fondo)
  if (biome === 'PORT_HAZMAT') {
    const cloudOff = -(cameraX * 0.06 + time * 9) % 320;
    for (let cx = cloudOff - 320; cx < V_WIDTH + 320; cx += 320) {
      drawDetailedCloud(ctx, cx + 28, 30, 1.1);
      drawDetailedCloud(ctx, cx + 190, 48, 0.85);
    }

    // Distant Valparaíso Bay Cerros across the water (parallax 0.10)
    const farOff = -(cameraX * 0.1) % 440;
    const hillCols = ['#fca5a5', '#fde68a', '#93c5fd', '#86efac', '#fdba74'];
    for (let hx = farOff - 440; hx < V_WIDTH + 440; hx += 440) {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(hx, 188);
      ctx.lineTo(hx + 72, 92);
      ctx.lineTo(hx + 175, 114);
      ctx.lineTo(hx + 275, 76);
      ctx.lineTo(hx + 375, 108);
      ctx.lineTo(hx + 440, 140);
      ctx.lineTo(hx + 440, 198);
      ctx.lineTo(hx, 198);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 14; i++) {
        const mx = hx + 20 + i * 28;
        const my = 112 + ((i * 23) % 36);
        pRect(ctx, mx, my, 10, 8, hillCols[i % hillCols.length]);
        pRect(ctx, mx + 2, my + 2, 2, 2, '#fef9c3');
      }
    }

    // Valparaíso Harbor Pacific Ocean (y = 194..274) with animated pixel waves
    pRect(ctx, 0, 194, V_WIDTH, 82, '#0369a1');
    pRect(ctx, 0, 194, V_WIDTH, 16, '#0284c7');
    pRect(ctx, 0, 244, V_WIDTH, 32, '#0c4a6e');
    const waveOff = -(cameraX * 0.25 + time * 16) % 90;
    for (let wx = waveOff - 90; wx < V_WIDTH + 90; wx += 90) {
      pRect(ctx, wx + 10, 206, 22, 2, '#7dd3fc');
      pRect(ctx, wx + 46, 222, 26, 2, '#38bdf8');
      pRect(ctx, wx + 22, 238, 18, 2, '#7dd3fc');
      pRect(ctx, wx + 58, 256, 20, 2, '#0284c7');
    }

    // Concrete Seawall & Pier Apron Curb (y = 272..294)
    pRect(ctx, 0, 272, V_WIDTH, 22, '#64748b');
    pRect(ctx, 0, 272, V_WIDTH, 4, '#94a3b8');
    // Black & yellow port hazard edge stripe along the quay edge
    const edgeOff = -cameraX % 32;
    for (let ex = edgeOff - 32; ex < V_WIDTH + 32; ex += 32) {
      pRect(ctx, ex, 274, 16, 4, '#facc15');
      pRect(ctx, ex + 16, 274, 16, 4, '#0f172a');
    }
    pRect(ctx, 0, SIDEWALK_Y - 2, V_WIDTH, 3, '#334155');

    // Heavy Pier Apron Deck & Gantry Crane Steel Rail Tracks (y = 294..360)
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, V_HEIGHT - SIDEWALK_Y, '#475569');
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 3, '#94a3b8');
    pRect(ctx, 0, SIDEWALK_Y + 18, V_WIDTH, 2, '#1e293b');
    pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, V_HEIGHT - (SIDEWALK_Y + 19), '#334155');

    // Crane Rail Tracks running along the apron
    pRect(ctx, 0, 304, V_WIDTH, 3, '#1e293b');
    pRect(ctx, 0, 305, V_WIDTH, 1, '#cbd5e1');
    pRect(ctx, 0, 344, V_WIDTH, 3, '#1e293b');
    pRect(ctx, 0, 345, V_WIDTH, 1, '#cbd5e1');

    // Cast-iron Mooring Bollards (bitas de amarre) & yellow apron lane dashes
    const bollardOff = -cameraX % 220;
    for (let bx = bollardOff - 220; bx < V_WIDTH + 220; bx += 220) {
      outlinedRect(ctx, bx + 26, 267, 10, 10, '#334155', '#0f172a');
      pRect(ctx, bx + 24, 265, 14, 3, '#facc15');
    }
    const dashOff = -cameraX % 76;
    for (let dx = dashOff - 76; dx < V_WIDTH + 76; dx += 76) {
      pRect(ctx, dx + 14, 326, 34, 3, '#facc15');
    }
    void levelWidth;
    return;
  }

  // AV. ESPAÑA COASTAL HIGHWAY VEHICLE RESCUE BIOME
  if (biome === 'VEHICLE_RESCUE') {
    const cloudOff = -(cameraX * 0.06 + time * 8) % 320;
    for (let cx = cloudOff - 320; cx < V_WIDTH + 320; cx += 320) {
      drawDetailedCloud(ctx, cx + 32, 32, 1.05);
      drawDetailedCloud(ctx, cx + 195, 50, 0.85);
    }

    // Distant coastal Valparaíso -> Viña del Mar headland & bay cliffs (parallax 0.10)
    const farOff = -(cameraX * 0.1) % 440;
    for (let hx = farOff - 440; hx < V_WIDTH + 440; hx += 440) {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(hx, 188);
      ctx.lineTo(hx + 70, 96);
      ctx.lineTo(hx + 185, 118);
      ctx.lineTo(hx + 290, 82);
      ctx.lineTo(hx + 390, 116);
      ctx.lineTo(hx + 440, 146);
      ctx.lineTo(hx + 440, 198);
      ctx.lineTo(hx, 198);
      ctx.closePath();
      ctx.fill();
    }

    // Coastal Pacific Ocean strip along Av. España (y = 186..258)
    pRect(ctx, 0, 186, V_WIDTH, 74, '#0369a1');
    pRect(ctx, 0, 186, V_WIDTH, 16, '#0284c7');
    pRect(ctx, 0, 232, V_WIDTH, 28, '#0c4a6e');
    const waveOff = -(cameraX * 0.24 + time * 15) % 90;
    for (let wx = waveOff - 90; wx < V_WIDTH + 90; wx += 90) {
      pRect(ctx, wx + 8, 198, 22, 2, '#7dd3fc');
      pRect(ctx, wx + 46, 214, 26, 2, '#38bdf8');
      pRect(ctx, wx + 22, 232, 18, 2, '#7dd3fc');
    }

    // Highway steel guardrail & green overhead gantry highway sign
    pRect(ctx, 0, 256, V_WIDTH, 24, '#57534e');
    pRect(ctx, 0, 254, V_WIDTH, 4, '#cbd5e1');
    pRect(ctx, 0, 262, V_WIDTH, 4, '#94a3b8');
    const gantryOff = -(cameraX * 0.85) % 680;
    for (let gx = gantryOff - 680; gx < V_WIDTH + 680; gx += 680) {
      outlinedRect(ctx, gx + 180, 162, 6, 94, '#64748b', '#0f172a');
      outlinedRect(ctx, gx + 314, 162, 6, 94, '#64748b', '#0f172a');
      outlinedRect(ctx, gx + 174, 150, 152, 26, '#15803d', '#0f172a');
      pRect(ctx, gx + 177, 153, 146, 20, '#166534');
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AV. ESPAÑA · RESCATE', gx + 250, 166);
      ctx.textAlign = 'left';
    }

    // Concrete New Jersey median barrier + dry grass shoulder strip (y = 276..294)
    pRect(ctx, 0, 276, V_WIDTH, 18, '#94a3b8');
    pRect(ctx, 0, 276, V_WIDTH, 4, '#cbd5e1');
    pRect(ctx, 0, 289, V_WIDTH, 5, '#475569');
    const barrierOff = -cameraX % 64;
    for (let bx = barrierOff - 64; bx < V_WIDTH + 64; bx += 64) {
      pRect(ctx, bx, 278, 1, 14, '#475569');
      pRect(ctx, bx + 24, 280, 12, 4, '#facc15');
      pRect(ctx, bx + 28, 280, 4, 4, '#0f172a');
    }

    // Wide multi-lane highway asphalt (y = 294..360)
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, V_HEIGHT - SIDEWALK_Y, '#334155');
    pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 3, '#facc15'); // yellow left highway shoulder line
    pRect(ctx, 0, SIDEWALK_Y + 3, V_WIDTH, V_HEIGHT - (SIDEWALK_Y + 3), '#27272a');
    const laneOff = -cameraX % 76;
    for (let dx = laneOff - 76; dx < V_WIDTH + 76; dx += 76) {
      pRect(ctx, dx + 14, 326, 36, 3, '#f8fafc');
    }

    // Scattered highway orange traffic cones along shoulder
    const coneOff = -cameraX % 210;
    for (let cx = coneOff - 210; cx < V_WIDTH + 210; cx += 210) {
      outlinedRect(ctx, cx + 64, SIDEWALK_Y + 2, 8, 3, '#ea580c', '#0f172a');
      pRect(ctx, cx + 66, SIDEWALK_Y - 5, 4, 7, '#f97316');
      pRect(ctx, cx + 66, SIDEWALK_Y - 2, 4, 2, '#ffffff');
    }
    void levelWidth;
    return;
  }

  // --- STANDARD URBAN VALPARAÍSO SKY, CLOUDS & COLORFUL CERROS ---
  const cloudOff = -(cameraX * 0.08) % 320;
  for (let cx = cloudOff - 320; cx < V_WIDTH + 320; cx += 320) {
    drawDetailedCloud(ctx, cx + 28, 36, 1.15);
    drawDetailedCloud(ctx, cx + 190, 56, 0.9);
  }

  // Far amphitheater Valparaíso hills with soft distant pastel houses (parallax 0.12)
  const farHillOff = -(cameraX * 0.12) % 440;
  const farColors = ['#fca5a5', '#fde68a', '#93c5fd', '#86efac', '#fdba74', '#d8b4fe'];
  for (let hx = farHillOff - 440; hx < V_WIDTH + 440; hx += 440) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(hx, 185);
    ctx.lineTo(hx + 70, 82);
    ctx.lineTo(hx + 165, 102);
    ctx.lineTo(hx + 275, 58);
    ctx.lineTo(hx + 365, 92);
    ctx.lineTo(hx + 440, 128);
    ctx.lineTo(hx + 440, 210);
    ctx.lineTo(hx, 210);
    ctx.closePath();
    ctx.fill();

    // Distant hillside pastel silhouettes
    for (let i = 0; i < 16; i++) {
      const mx = hx + 18 + i * 26;
      const ridgeY = i < 4 ? 95 : i < 10 ? 74 : 92;
      const my = ridgeY + ((i * 29) % 42);
      pRect(ctx, mx, my, 12, 10, farColors[i % farColors.length]);
      pRect(ctx, mx - 1, my - 2, 14, 2, '#475569');
      pRect(ctx, mx + 3, my + 3, 2, 3, '#fef9c3');
      pRect(ctx, mx + 7, my + 3, 2, 3, '#bae6fd');
    }
  }

  // Closer vibrant Valparaíso Cerros packed with colorful calamina houses, stairs & Ascensor (parallax 0.22)
  const hillOff = -(cameraX * 0.22) % 380;
  const hillPalette = [
    '#e11d48',
    '#facc15',
    '#0284c7',
    '#16a34a',
    '#ea580c',
    '#8b5cf6',
    '#06b6d4',
    '#f43f5e',
    '#eab308',
    '#10b981',
  ];
  const roofPalette = ['#334155', '#7f1d1d', '#1e3a8a', '#3f6212', '#78350f'];

  for (let hx = hillOff - 380; hx < V_WIDTH + 380; hx += 380) {
    // Rich hillside silhouette
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(hx, 210);
    ctx.lineTo(hx + 52, 106);
    ctx.lineTo(hx + 140, 122);
    ctx.lineTo(hx + 235, 76);
    ctx.lineTo(hx + 325, 114);
    ctx.lineTo(hx + 380, 145);
    ctx.lineTo(hx + 380, 232);
    ctx.lineTo(hx, 232);
    ctx.closePath();
    ctx.fill();

    // Stone hillside retaining wall & upper terrace walkway
    pRect(ctx, hx, 166, 380, 4, '#94a3b8');
    pRect(ctx, hx, 170, 380, 12, '#475569');
    for (let wx = hx + 8; wx < hx + 372; wx += 18) {
      pRect(ctx, wx, 173, 1, 7, '#1e293b');
    }

    // Upper tier hillside houses (y = 84..136, visible over 1-story rooftops!)
    for (let i = 0; i < 15; i++) {
      const mx = hx + 16 + i * 24;
      const w = 18 + (i % 3) * 3;
      const h = 18 + ((i * 7) % 8);
      const baseLine = i > 7 && i < 13 ? 116 : 138;
      const my = baseLine - ((i * 19) % 24);
      const col = hillPalette[(i * 3) % hillPalette.length];
      const shade = shadeHex(col, 0.72);
      const roof = roofPalette[i % roofPalette.length];

      outlinedRect(ctx, mx, my, w, h, col, '#0f172a');
      pRect(ctx, mx + w - 4, my, 4, h, shade);
      // Pitched Valparaíso zinc roof
      pRect(ctx, mx - 1, my - 3, w + 2, 3, roof);
      pRect(ctx, mx + 2, my - 5, w - 4, 2, roof);
      // Bright windows
      pRect(ctx, mx + 3, my + 4, 4, 5, i % 3 === 0 ? '#fef08a' : '#bae6fd');
      pRect(ctx, mx + 9, my + 4, 4, 5, i % 2 === 0 ? '#fef08a' : '#e0f2fe');
      if (w >= 20) {
        pRect(ctx, mx + 4, my + 11, 5, 6, '#1e293b');
      }
      // Hill trees/cypress between houses
      if (i % 4 === 1) {
        pRect(ctx, mx - 5, my + 4, 6, 13, '#15803d');
        pRect(ctx, mx - 4, my + 2, 4, 5, '#22c55e');
      }
    }

    // Lower tier colorful cerro houses right above the terrace (y = 132..166)
    for (let i = 0; i < 14; i++) {
      const mx = hx + 8 + i * 27;
      const w = 21;
      const h = 22;
      const my = 144 - ((i * 11) % 14);
      const col = hillPalette[(i + 4) % hillPalette.length];
      const shade = shadeHex(col, 0.74);

      outlinedRect(ctx, mx, my, w, h, col, '#0f172a');
      pRect(ctx, mx + w - 5, my, 5, h, shade);
      pRect(ctx, mx - 1, my - 4, w + 2, 4, roofPalette[(i + 2) % roofPalette.length]);
      pRect(ctx, mx + 3, my + 4, 4, 5, '#fef08a');
      pRect(ctx, mx + 10, my + 4, 4, 5, '#bae6fd');
      pRect(ctx, mx + 3, my + 12, 4, 5, '#e0f2fe');
    }

    // Iconic diagonal Valparaíso Funicular (Ascensor) rail & yellow/red car
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx + 205, 166);
    ctx.lineTo(hx + 258, 78);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx + 205, 166);
    ctx.lineTo(hx + 258, 78);
    ctx.stroke();
    // Upper ascensor station house
    outlinedRect(ctx, hx + 248, 66, 20, 15, '#fef3c7', '#0f172a');
    pRect(ctx, hx + 246, 62, 24, 4, '#991b1b');
    // Yellow/red funicular car on the track
    outlinedRect(ctx, hx + 225, 108, 16, 13, '#facc15', '#0f172a');
    pRect(ctx, hx + 225, 115, 16, 6, '#dc2626');
    pRect(ctx, hx + 227, 110, 4, 4, '#bae6fd');
    pRect(ctx, hx + 233, 110, 4, 4, '#bae6fd');
  }

  // Sidewalk flagstones, 3D beveled curb & asphalt street
  pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 18, '#94a3b8');
  pRect(ctx, 0, SIDEWALK_Y, V_WIDTH, 2, '#cbd5e1');
  pRect(ctx, 0, SIDEWALK_Y + 15, V_WIDTH, 4, '#64748b');
  pRect(ctx, 0, SIDEWALK_Y + 18, V_WIDTH, 1, '#0f172a');
  pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, V_HEIGHT - (SIDEWALK_Y + 19), '#334155');
  pRect(ctx, 0, SIDEWALK_Y + 19, V_WIDTH, 3, '#1e293b');

  const seamOff = -cameraX % 40;
  for (let sx = seamOff - 40; sx < V_WIDTH + 40; sx += 40) {
    pRect(ctx, sx, SIDEWALK_Y + 2, 1, 13, '#64748b');
    pRect(ctx, sx + 1, SIDEWALK_Y + 2, 1, 13, '#cbd5e1');
  }

  const dashOff = -cameraX % 76;
  for (let dx = dashOff - 76; dx < V_WIDTH + 76; dx += 76) {
    pRect(ctx, dx + 12, 336, 38, 4, '#e2e8f0');
    pRect(ctx, dx + 12, 339, 38, 1, '#94a3b8');
  }
  void levelWidth;
}

function drawDetailedCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const w = Math.round(68 * scale);
  const h = Math.round(18 * scale);
  pRect(ctx, x, y + 6, w, h, '#cbd5e1');
  pRect(ctx, x + 6, y + 2, w - 12, h - 2, '#f1f5f9');
  pRect(ctx, x + 16, y - 4, w - 32, h, '#ffffff');
  pRect(ctx, x + 26, y - 9, w - 50, h - 4, '#ffffff');
}

function getBuildingSprite(b: BuildingDef): HTMLCanvasElement {
  const key = `${b.width}-${b.floors}-${b.style}-${b.wallColor}-${b.trimColor}-${b.roofColor}-${b.signText ?? ''}`;
  const cached = buildingCache.get(key);
  if (cached) return cached;

  const h = b.floors === 2 ? 206 : 122;
  const padTop = 26;
  const canvas = document.createElement('canvas');
  canvas.width = b.width + 8;
  canvas.height = h + padTop + 4;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const ox = 4;
  const topY = padTop;
  const darkWall = shadeHex(b.wallColor, 0.72);
  const lightWall = shadeHex(b.wallColor, 1.14);

  // Main facade with crisp 2px outline
  outlinedRect(ctx, ox, topY, b.width, h, b.wallColor, '#0f1219');
  pRect(ctx, ox + 2, topY + 2, 5, h - 4, lightWall);
  pRect(ctx, ox + b.width - 7, topY + 2, 5, h - 4, darkWall);

  // Subtle stucco weathering near sidewalk
  pRect(ctx, ox + 2, topY + h - 18, b.width - 4, 16, darkWall);
  for (let wx = ox + 14; wx < ox + b.width - 14; wx += 23) {
    pRect(ctx, wx, topY + h - 26, 6, 8, darkWall);
    pRect(ctx, wx + 4, topY + 42, 4, 2, darkWall);
  }

  if (b.style === 'CALAMINA') {
    for (let rx = ox + 5; rx < ox + b.width - 4; rx += 6) {
      pRect(ctx, rx, topY + 4, 2, h - 8, 'rgba(15, 18, 25, 0.18)');
      pRect(ctx, rx + 2, topY + 4, 1, h - 8, 'rgba(255, 255, 255, 0.1)');
    }
    for (let ry = topY + 34; ry < topY + h - 10; ry += 36) {
      pRect(ctx, ox + 2, ry, b.width - 4, 2, 'rgba(15, 18, 25, 0.22)');
    }
  } else if (b.style === 'WOOD_CABIN') {
    // Horizontal timber clapboard planks & stone foundation plinth
    for (let py = topY + 10; py < topY + h - 12; py += 9) {
      pRect(ctx, ox + 2, py, b.width - 4, 2, 'rgba(15, 12, 8, 0.26)');
      pRect(ctx, ox + 2, py + 2, b.width - 4, 1, 'rgba(255, 240, 200, 0.1)');
    }
    pRect(ctx, ox + 2, topY + h - 14, b.width - 4, 14, '#57534e');
  } else if (b.style === 'RESIDENTIAL_HOUSE') {
    // Residential horizontal clapboard siding + brick foundation skirting
    for (let py = topY + 10; py < topY + h - 12; py += 8) {
      pRect(ctx, ox + 2, py, b.width - 4, 1, 'rgba(15, 23, 42, 0.18)');
      pRect(ctx, ox + 2, py + 1, b.width - 4, 1, 'rgba(255, 255, 255, 0.12)');
    }
    pRect(ctx, ox + 2, topY + h - 14, b.width - 4, 14, '#7f1d1d');
    for (let bx = ox + 4; bx < ox + b.width - 6; bx += 10) {
      pRect(ctx, bx, topY + h - 12, 4, 3, '#991b1b');
    }
  }

  // Roof & ornate cornice / pitched house roof
  if (b.style === 'PATRIMONIAL') {
    outlinedRect(ctx, ox - 2, topY - 12, b.width + 4, 14, b.roofColor, '#0f1219');
    for (let tx = ox + 2; tx < ox + b.width - 2; tx += 8) {
      pRect(ctx, tx, topY - 10, 2, 10, 'rgba(0,0,0,0.22)');
    }
    outlinedRect(ctx, ox - 3, topY, b.width + 6, 8, b.trimColor, '#0f1219');
    pRect(ctx, ox - 1, topY + 5, b.width + 2, 2, darkWall);
    const pedW = Math.min(72, b.width - 24);
    const pedX = ox + Math.round((b.width - pedW) / 2);
    outlinedRect(ctx, pedX, topY - 19, pedW, 12, b.trimColor, '#0f1219');
    outlinedRect(ctx, ox + Math.round(b.width / 2) - 5, topY - 16, 10, 7, '#1e293b', '#0f1219');
    pRect(ctx, ox + Math.round(b.width / 2) - 3, topY - 14, 6, 3, '#475569');
  } else if (b.style === 'WOOD_CABIN' || b.style === 'RESIDENTIAL_HOUSE') {
    // Classic pitched residential house roof (two-tier stepped shingles + chimney)
    const chimneyCol = b.style === 'WOOD_CABIN' ? '#57534e' : '#991b1b';
    outlinedRect(ctx, ox + b.width - 30, topY - 25, 16, 20, chimneyCol, '#0f1219');
    pRect(ctx, ox + b.width - 32, topY - 26, 20, 4, '#334155');
    outlinedRect(ctx, ox - 6, topY - 9, b.width + 12, 11, b.roofColor, '#0f1219');
    outlinedRect(ctx, ox + 8, topY - 17, b.width - 16, 10, b.roofColor, '#0f1219');
    outlinedRect(ctx, ox + 24, topY - 24, Math.max(20, b.width - 48), 8, b.roofColor, '#0f1219');
    for (let tx = ox + 12; tx < ox + b.width - 14; tx += 12) {
      pRect(ctx, tx, topY - 15, 3, 14, 'rgba(0,0,0,0.22)');
    }
    pRect(ctx, ox - 4, topY, b.width + 8, 5, b.trimColor);
  } else if (b.style === 'MODERNO') {
    outlinedRect(ctx, ox - 1, topY - 8, b.width + 2, 9, b.roofColor, '#0f1219');
    const glassRows = b.floors === 2 ? [topY + 22, topY + 80] : [topY + 14];
    const glassH = b.floors === 2 ? 38 : 30;
    for (const wy of glassRows) {
      outlinedRect(ctx, ox + 10, wy, b.width - 20, glassH, '#38bdf8', '#0f1219');
      pRect(ctx, ox + 12, wy + 2, b.width - 24, 9, '#bae6fd');
      for (let gx = ox + 28; gx < ox + b.width - 14; gx += 24) {
        pRect(ctx, gx, wy, 3, glassH, '#1e293b');
        pRect(ctx, gx + 5, wy + 5, 6, glassH - 12, 'rgba(255,255,255,0.22)');
      }
    }
  } else {
    outlinedRect(ctx, ox - 3, topY - 9, b.width + 6, 10, b.roofColor, '#0f1219');
    outlinedRect(ctx, ox - 2, topY, b.width + 4, 6, b.trimColor, '#0f1219');
  }

  const isResidential = b.style === 'WOOD_CABIN' || b.style === 'RESIDENTIAL_HOUSE';

  // Second floor windows (residential curtained windows vs Valparaíso balconies)
  if (b.floors === 2 && b.style !== 'MODERNO') {
    const count = Math.max(2, Math.floor(b.width / 60));
    const step = b.width / count;
    for (let i = 0; i < count; i++) {
      const wx = Math.round(ox + step * i + step / 2 - 15);
      const wy = topY + 26;
      outlinedRect(ctx, wx - 2, wy - 3, 34, 46, b.trimColor, '#0f1219');
      outlinedRect(ctx, wx, wy, 30, 41, '#1e293b', '#0f1219');
      pRect(ctx, wx + 2, wy + 2, 11, 17, '#334155');
      pRect(ctx, wx + 17, wy + 2, 11, 17, '#334155');
      pRect(ctx, wx + 2, wy + 22, 11, 17, '#1e293b');
      pRect(ctx, wx + 17, wy + 22, 11, 17, '#1e293b');
      pRect(ctx, wx + 14, wy, 2, 41, b.trimColor);
      pRect(ctx, wx, wy + 19, 30, 3, b.trimColor);

      if (isResidential) {
        // Side shutters + bedroom window sill & flower box
        pRect(ctx, wx - 6, wy, 4, 40, b.roofColor);
        pRect(ctx, wx + 32, wy, 4, 40, b.roofColor);
        pRect(ctx, wx + 2, wy + 2, 4, 15, '#fef3c7');
        pRect(ctx, wx + 24, wy + 2, 4, 15, '#fef3c7');
        outlinedRect(ctx, wx - 2, wy + 39, 34, 6, '#78350f', '#0f1219');
        pRect(ctx, wx + 2, wy + 36, 4, 3, '#16a34a');
        pRect(ctx, wx + 12, wy + 36, 5, 3, '#ef4444');
        pRect(ctx, wx + 22, wy + 36, 5, 3, '#facc15');
      } else {
        pRect(ctx, wx + 4, wy + 4, 2, 11, '#94a3b8');
        pRect(ctx, wx + 19, wy + 4, 2, 11, '#94a3b8');
        pRect(ctx, wx - 5, wy + 34, 40, 2, '#0f1219');
        pRect(ctx, wx - 5, wy + 44, 40, 3, '#0f1219');
        for (let rx = wx - 4; rx <= wx + 33; rx += 5) {
          pRect(ctx, rx, wy + 35, 2, 10, '#0f1219');
        }
      }
    }
  }

  // Horizontal decorative molding separating 1st & 2nd floor
  if (b.floors === 2) {
    pRect(ctx, ox, topY + 96, b.width, 4, darkWall);
    pRect(ctx, ox, topY + 95, b.width, 2, b.trimColor);
  }

  // Ground floor: Residential Living Room Window + Front Porch vs Commercial Storefront
  const shopY = topY + h - 68;
  if (isResidential) {
    // Cozy living-room picture window with curtains & flower box
    const winW = Math.min(56, Math.max(36, Math.floor(b.width * 0.3)));
    const winX = ox + 16;
    const winY = shopY + 8;
    outlinedRect(ctx, winX - 2, winY - 2, winW + 4, 42, b.trimColor, '#0f1219');
    outlinedRect(ctx, winX, winY, winW, 38, '#1e293b', '#0f1219');
    pRect(ctx, winX + 3, winY + 3, Math.floor((winW - 8) / 2), 32, '#475569');
    pRect(ctx, winX + Math.floor(winW / 2) + 2, winY + 3, Math.floor((winW - 8) / 2), 32, '#334155');
    // Warm indoor curtain strips
    pRect(ctx, winX + 2, winY + 2, 6, 34, '#fde68a');
    pRect(ctx, winX + winW - 8, winY + 2, 6, 34, '#fde68a');
    pRect(ctx, winX + Math.floor(winW / 2) - 1, winY, 2, 38, b.trimColor);
    // Planter box under window
    outlinedRect(ctx, winX - 3, winY + 38, winW + 6, 7, '#78350f', '#0f1219');
    pRect(ctx, winX + 2, winY + 34, 6, 4, '#15803d');
    pRect(ctx, winX + 14, winY + 34, 6, 4, '#ef4444');
    pRect(ctx, winX + 26, winY + 34, 6, 4, '#facc15');

    // Residential Front Porch & Wooden Entry Door (plus secondary window if wide home)
    const doorX = ox + b.width - 52;
    outlinedRect(ctx, doorX - 8, shopY - 4, 48, 8, b.roofColor, '#0f1219');
    outlinedRect(ctx, doorX, shopY + 6, 32, 62, '#78350f', '#0f1219');
    pRect(ctx, doorX + 5, shopY + 11, 22, 18, '#fef3c7');
    pRect(ctx, doorX + 15, shopY + 11, 2, 18, '#78350f');
    pRect(ctx, doorX + 5, shopY + 35, 22, 24, '#5c2c16');
    pRect(ctx, doorX + 24, shopY + 41, 3, 3, '#facc15');
    // Warm porch lantern
    outlinedRect(ctx, doorX - 8, shopY + 14, 5, 7, '#facc15', '#0f1219');
    // Porch step
    outlinedRect(ctx, doorX - 4, topY + h - 6, 40, 6, '#94a3b8', '#0f1219');

    // Extra side window if wide house
    if (b.width >= 210) {
      const midX = Math.round(ox + b.width * 0.48);
      outlinedRect(ctx, midX, winY, 32, 38, b.trimColor, '#0f1219');
      pRect(ctx, midX + 3, winY + 3, 26, 32, '#334155');
      pRect(ctx, midX + 15, winY + 3, 2, 32, b.trimColor);
      pRect(ctx, midX + 3, winY + 18, 26, 2, b.trimColor);
    }
  } else {
    const shopW = Math.min(72, b.width - 26);
    outlinedRect(ctx, ox + 12, shopY, shopW, 68, '#1e293b', '#0f1219');
    pRect(ctx, ox + 14, shopY + 2, shopW - 4, 22, '#64748b');
    for (let sy = shopY + 5; sy < shopY + 23; sy += 4) {
      pRect(ctx, ox + 14, sy, shopW - 4, 1, '#334155');
    }
    pRect(ctx, ox + 16, shopY + 34, shopW - 8, 3, '#94a3b8');
    pRect(ctx, ox + 18, shopY + 28, 7, 6, '#dc2626');
    pRect(ctx, ox + 28, shopY + 28, 7, 6, '#facc15');
    pRect(ctx, ox + 38, shopY + 29, 8, 5, '#38bdf8');
    pRect(ctx, ox + 16, shopY + 50, shopW - 8, 3, '#78350f');

    if (b.width >= 165) {
      outlinedRect(ctx, ox + b.width - 48, shopY + 4, 32, 64, '#365314', '#0f1219');
      pRect(ctx, ox + b.width - 44, shopY + 8, 24, 22, '#475569');
      pRect(ctx, ox + b.width - 44, shopY + 34, 24, 26, '#3f6212');
      pRect(ctx, ox + b.width - 24, shopY + 38, 3, 3, '#facc15');
    }
  }

  // Commercial Sign ("LOCAL COMERCIAL", "CARNICERÍA", etc.)
  if (b.signText && !isResidential) {
    const signW = Math.min(b.width - 24, 102);
    const signX = ox + 12;
    const signY = shopY - 26;
    outlinedRect(ctx, signX, signY, signW, 20, '#e2e8f0', '#0f1219');
    pRect(ctx, signX + 2, signY + 2, signW - 4, 16, '#fefce8');
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.signText, signX + signW / 2, signY + 13);
    ctx.textAlign = 'left';
  }

  buildingCache.set(key, canvas);
  return canvas;
}

export function drawBuilding(ctx: CanvasRenderingContext2D, b: BuildingDef, cameraX: number) {
  const sx = Math.round(b.x - cameraX);
  if (sx + b.width < -30 || sx > V_WIDTH + 30) return;

  const sprite = getBuildingSprite(b);
  const drawY = SIDEWALK_Y - sprite.height + 4;
  ctx.drawImage(sprite, sx - 4, drawY);
}

export function drawProp(ctx: CanvasRenderingContext2D, prop: PropDef, cameraX: number) {
  const sx = Math.round(prop.x - cameraX);
  if (sx < -80 || sx > V_WIDTH + 80) return;

  if (prop.kind === 'HYDRANT') {
    const y = SIDEWALK_Y + 9;
    outlinedRect(ctx, sx - 7, y - 28, 14, 28, '#dc2626', '#0f1219');
    pRect(ctx, sx - 5, y - 26, 4, 24, '#ef4444');
    pRect(ctx, sx + 2, y - 26, 4, 24, '#991b1b');
    outlinedRect(ctx, sx - 9, y - 22, 18, 5, '#b91c1c', '#0f1219');
    outlinedRect(ctx, sx - 5, y - 34, 10, 6, '#ef4444', '#0f1219');
    pRect(ctx, sx - 2, y - 37, 4, 3, '#cbd5e1');
    outlinedRect(ctx, sx - 10, y - 18, 4, 6, '#cbd5e1', '#0f1219');
    outlinedRect(ctx, sx + 6, y - 18, 4, 6, '#cbd5e1', '#0f1219');
    outlinedRect(ctx, sx - 9, y - 4, 18, 4, '#7f1d1d', '#0f1219');
  } else if (prop.kind === 'MICRO_STOP') {
    const y = SIDEWALK_Y + 6;
    outlinedRect(ctx, sx + 12, y - 54, 46, 54, 'rgba(148, 163, 184, 0.35)', '#1e293b');
    pRect(ctx, sx + 10, y - 56, 50, 5, '#475569');
    pRect(ctx, sx + 16, y - 16, 38, 4, '#78350f');
    outlinedRect(ctx, sx - 2, y - 78, 4, 78, '#64748b', '#0f1219');
    outlinedRect(ctx, sx - 16, y - 86, 32, 36, '#1d4ed8', '#0f1219');
    pRect(ctx, sx - 12, y - 82, 24, 15, '#f8fafc');
    pRect(ctx, sx - 9, y - 79, 18, 7, '#38bdf8');
    pRect(ctx, sx - 9, y - 70, 4, 3, '#0f172a');
    pRect(ctx, sx + 5, y - 70, 4, 3, '#0f172a');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MICRO', sx, y - 55);
    ctx.textAlign = 'left';
  } else if (prop.kind === 'UTILITY_POLE') {
    const y = SIDEWALK_Y + 6;
    const isWood = Math.floor(prop.x) % 3 === 0;
    const poleCol = isWood ? '#78350f' : '#64748b';
    const poleHi = isWood ? '#92400e' : '#94a3b8';
    // Slim crisp pole starting at y = 52 (neatly below top HUD bar!)
    outlinedRect(ctx, sx - 4, 54, 8, y - 54, poleCol, '#0f1219');
    pRect(ctx, sx - 2, 56, 2, y - 58, poleHi);
    // Crossbars at exact wire heights (y = 74 and y = 94)
    outlinedRect(ctx, sx - 16, 73, 32, 4, '#475569', '#0f1219');
    outlinedRect(ctx, sx - 12, 93, 24, 3, '#475569', '#0f1219');
    // Street lamp arm
    outlinedRect(ctx, sx - 7, 50, 14, 4, '#cbd5e1', '#0f1219');
    pRect(ctx, sx - 4, 54, 8, 2, '#fef08a');
    // Clean Valparaíso coiled cable bundle around pole (no cut-off green stubs!)
    ctx.strokeStyle = '#0f1219';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, 84, 9, 0, Math.PI * 2);
    ctx.arc(sx - 1, 86, 6, 0, Math.PI * 2);
    ctx.stroke();
    // Paper poster taped on pole
    outlinedRect(ctx, sx - 3, y - 72, 6, 16, '#fef3c7', '#0f1219');
  } else if (prop.kind === 'TREE' || prop.kind === 'PINE_TREE' || prop.kind === 'EUCALYPTUS') {
    const y = SIDEWALK_Y + 6;
    if (prop.felled) {
      const dir = prop.fallDir ?? 1;
      const bark = prop.kind === 'EUCALYPTUS' ? '#78716c' : prop.kind === 'PINE_TREE' ? '#5c3317' : '#78350f';
      const barkHi = prop.kind === 'EUCALYPTUS' ? '#a8a29e' : '#92400e';
      const leafDark = prop.kind === 'EUCALYPTUS' ? '#365314' : '#14532d';
      const leafMid = prop.kind === 'EUCALYPTUS' ? '#4d7c0f' : '#15803d';

      // Chopped tree stump with freshly exposed wood core
      outlinedRect(ctx, sx - 7, y - 16, 14, 16, bark, '#0f1219');
      pRect(ctx, sx - 5, y - 15, 10, 4, '#fde68a');
      pRect(ctx, sx - 3, y - 14, 6, 2, '#d97706');

      // Fallen horizontal trunk & charred foliage resting along pier/trail
      const logStartX = dir > 0 ? sx + 12 : sx - 64;
      outlinedRect(ctx, logStartX, y - 12, 52, 11, bark, '#0f1219');
      pRect(ctx, logStartX + 2, y - 10, 48, 3, barkHi);
      const crownX = dir > 0 ? logStartX + 42 : logStartX - 24;
      outlinedRect(ctx, crownX, y - 22, 34, 20, leafDark, '#0f1219');
      pRect(ctx, crownX + 4, y - 19, 24, 12, leafMid);
      pRect(ctx, crownX + 8, y - 15, 10, 6, '#1e293b');
      return;
    }

    const shake = (prop.hitFlash ?? 0) > 0 ? Math.round(Math.sin((prop.hitFlash ?? 0) * 90) * 2) : 0;
    const tx = sx + shake;

    if (prop.kind === 'TREE') {
      outlinedRect(ctx, tx - 7, y - 62, 14, 62, '#78350f', '#0f1219');
      pRect(ctx, tx - 4, y - 60, 4, 58, '#92400e');
      pRect(ctx, tx - 10, y - 5, 20, 5, '#451a03');
      outlinedRect(ctx, tx - 30, y - 114, 60, 54, '#15803d', '#0f1219');
      outlinedRect(ctx, tx - 22, y - 126, 44, 24, '#16a34a', '#0f1219');
      pRect(ctx, tx - 25, y - 110, 50, 36, '#16a34a');
      pRect(ctx, tx - 18, y - 120, 26, 20, '#22c55e');
      pRect(ctx, tx + 4, y - 96, 18, 16, '#22c55e');
      pRect(ctx, tx - 24, y - 78, 18, 12, '#14532d');
    } else if (prop.kind === 'PINE_TREE') {
      // Tall 16-bit SNES California / Valparaíso Monterey Pine
      outlinedRect(ctx, tx - 6, y - 78, 12, 78, '#5c3317', '#0f1219');
      pRect(ctx, tx - 3, y - 75, 4, 72, '#78350f');
      pRect(ctx, tx - 10, y - 4, 20, 4, '#3b1c0e');
      outlinedRect(ctx, tx - 32, y - 88, 64, 24, '#14532d', '#0f1219');
      pRect(ctx, tx - 28, y - 86, 56, 12, '#15803d');
      outlinedRect(ctx, tx - 26, y - 108, 52, 24, '#15803d', '#0f1219');
      pRect(ctx, tx - 22, y - 106, 44, 12, '#16a34a');
      outlinedRect(ctx, tx - 18, y - 126, 36, 22, '#16a34a', '#0f1219');
      pRect(ctx, tx - 14, y - 124, 26, 10, '#22c55e');
      outlinedRect(ctx, tx - 9, y - 142, 18, 18, '#16a34a', '#0f1219');
      pRect(ctx, tx - 5, y - 140, 8, 10, '#22c55e');
    } else {
      // Tall Valparaíso / California hillside Eucalyptus with peeling pale bark & olive canopy
      outlinedRect(ctx, tx - 5, y - 92, 10, 92, '#78716c', '#0f1219');
      pRect(ctx, tx - 3, y - 88, 4, 84, '#a8a29e');
      pRect(ctx, tx + 1, y - 62, 3, 22, '#57534e');
      pRect(ctx, tx - 4, y - 34, 4, 16, '#d6d3d1');
      outlinedRect(ctx, tx - 28, y - 128, 56, 40, '#365314', '#0f1219');
      outlinedRect(ctx, tx - 20, y - 144, 42, 24, '#3f6212', '#0f1219');
      pRect(ctx, tx - 22, y - 124, 44, 24, '#4d7c0f');
      pRect(ctx, tx - 12, y - 140, 26, 14, '#65a30d');
      pRect(ctx, tx - 32, y - 108, 18, 14, '#3f6212');
      pRect(ctx, tx + 12, y - 110, 18, 14, '#4d7c0f');
    }

    if ((prop.hitFlash ?? 0) > 0) {
      pRect(ctx, tx - 6, y - 28, 12, 4, '#fef08a');
    }
  } else if (prop.kind === 'KIOSK') {
    const y = SIDEWALK_Y + 4;
    outlinedRect(ctx, sx - 30, y - 74, 60, 74, '#15803d', '#0f1219');
    outlinedRect(ctx, sx - 34, y - 82, 68, 10, '#166534', '#0f1219');
    outlinedRect(ctx, sx - 23, y - 64, 46, 34, '#f8fafc', '#0f1219');
    for (let mx = sx - 20; mx < sx + 18; mx += 11) {
      pRect(ctx, mx, y - 60, 9, 12, '#ef4444');
      pRect(ctx, mx, y - 45, 9, 11, '#38bdf8');
    }
    pRect(ctx, sx - 26, y - 24, 52, 20, '#14532d');
  } else if (prop.kind === 'TRASH_DEBRIS') {
    const y = GROUND_Y + 4;
    // Green trash can + rubble inspired by sprite_calle
    outlinedRect(ctx, sx - 28, y - 22, 16, 20, '#15803d', '#0f1219');
    outlinedRect(ctx, sx - 30, y - 25, 20, 4, '#166534', '#0f1219');
    pRect(ctx, sx - 24, y - 18, 2, 13, '#14532d');
    pRect(ctx, sx - 18, y - 18, 2, 13, '#14532d');
    outlinedRect(ctx, sx - 8, y - 13, 18, 13, '#1e293b', '#0f1219');
    outlinedRect(ctx, sx + 4, y - 10, 24, 8, '#78350f', '#0f1219');
    pRect(ctx, sx + 6, y - 8, 20, 3, '#92400e');
  } else if (prop.kind === 'WATER_TANK') {
    // Rural fire brigade red/steel water tank & standpipe at trailhead
    const y = SIDEWALK_Y + 8;
    outlinedRect(ctx, sx - 18, y - 14, 6, 14, '#475569', '#0f1219');
    outlinedRect(ctx, sx + 12, y - 14, 6, 14, '#475569', '#0f1219');
    outlinedRect(ctx, sx - 22, y - 52, 44, 38, '#b91c1c', '#0f1219');
    pRect(ctx, sx - 18, y - 50, 14, 34, '#dc2626');
    pRect(ctx, sx - 22, y - 40, 44, 3, '#cbd5e1');
    pRect(ctx, sx - 22, y - 26, 44, 3, '#cbd5e1');
    outlinedRect(ctx, sx - 24, y - 56, 48, 5, '#64748b', '#0f1219');
    outlinedRect(ctx, sx + 18, y - 22, 8, 6, '#facc15', '#0f1219');
  } else if (prop.kind === 'FOREST_SIGN') {
    // Timber Reserve / Firebreak trail sign
    const y = SIDEWALK_Y + 6;
    outlinedRect(ctx, sx - 3, y - 44, 6, 44, '#5c3317', '#0f1219');
    outlinedRect(ctx, sx - 34, y - 62, 68, 22, '#78350f', '#0f1219');
    pRect(ctx, sx - 31, y - 59, 62, 16, '#92400e');
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(prop.label ?? 'RESERVA FORESTAL', sx, y - 49);
    ctx.textAlign = 'left';
  } else if (prop.kind === 'WOOD_FENCE') {
    const y = SIDEWALK_Y + 4;
    for (let px = sx - 36; px <= sx + 36; px += 24) {
      outlinedRect(ctx, px - 2, y - 24, 5, 24, '#78350f', '#0f1219');
    }
    outlinedRect(ctx, sx - 40, y - 20, 80, 4, '#92400e', '#0f1219');
    outlinedRect(ctx, sx - 40, y - 10, 80, 4, '#78350f', '#0f1219');
  } else if (prop.kind === 'ROCK_OUTCROP') {
    const y = SIDEWALK_Y + 6;
    outlinedRect(ctx, sx - 22, y - 18, 44, 18, '#57534e', '#0f1219');
    outlinedRect(ctx, sx - 14, y - 27, 26, 12, '#78716c', '#0f1219');
    pRect(ctx, sx - 12, y - 25, 16, 4, '#a8a29e');
  }
}

export function drawOverheadWires(ctx: CanvasRenderingContext2D, props: PropDef[], cameraX: number) {
  const poles = props.filter((p) => p.kind === 'UTILITY_POLE');
  if (poles.length < 2) return;
  ctx.strokeStyle = '#0f1219';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < poles.length - 1; i++) {
    const x1 = poles[i].x - cameraX;
    const x2 = poles[i + 1].x - cameraX;
    if (x2 < -50 || x1 > V_WIDTH + 50) continue;
    // Connects neatly between pole crossbars at y=75 and y=94
    for (const wy of [75, 84, 94]) {
      ctx.beginPath();
      ctx.moveTo(x1, wy);
      ctx.quadraticCurveTo((x1 + x2) / 2, wy + 16, x2, wy);
      ctx.stroke();
    }
  }
}

export function drawScorchedMark(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  // Subtle soot & heat-charred smudges on the actual underlying structure (no fake window!)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fillRect(Math.round(x + 4), Math.round(y + 4), Math.round(w - 8), Math.round(h - 6));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
  ctx.fillRect(Math.round(x + 6), Math.round(y - 3), Math.round(w - 12), 5);
  ctx.fillRect(Math.round(x + Math.floor(w * 0.2)), Math.round(y + Math.floor(h * 0.35)), Math.round(w * 0.6), 4);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.38)';
  ctx.fillRect(Math.round(x + 8), Math.round(y + h - 8), Math.round(w - 16), 5);
}

const SNES_FIRE_OUTER = ['#991b1b', '#b91c1c', '#dc2626', '#c2410c'];
const SNES_FIRE_MID = ['#ea580c', '#f97316', '#fb923c', '#ef4444'];
const SNES_FIRE_CORE = ['#f59e0b', '#facc15', '#fde047', '#eab308'];
const SNES_FIRE_HOT = ['#fef08a', '#fef9c3', '#ffffff', '#fde047'];

function snesHash(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function drawFireEffect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  intensity: number,
  time: number,
  kind?: string
) {
  if (intensity <= 0) return;

  if (kind === 'BUSH_FIRE') {
    // Charred dry chaparral scrub twigs beneath wildfire flames
    const by = y + h;
    outlinedRect(ctx, x + 2, by - 14, w - 4, 14, '#362312', '#0f1219');
    pRect(ctx, x + 6, by - 20, 8, 8, '#5c3317');
    pRect(ctx, x + w - 16, by - 18, 10, 6, '#4d7c0f');
  }

  // Quantized 16-bit animation tick (~18fps retro flame crackle)
  const frame = Math.floor(time * 18);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const baseBottom = ry + Math.round(h);

  // Subtle ambient SNES heat aura behind flame base
  const glowFlicker = snesHash(frame + x * 0.13) > 0.5 ? 0.24 : 0.16;
  ctx.fillStyle = `rgba(249, 115, 22, ${glowFlicker * Math.min(1, intensity)})`;
  ctx.fillRect(rx - 3, Math.round(baseBottom - h * 0.65), Math.round(w) + 6, Math.round(h * 0.72));

  // Stepped 16-bit pixel flame columns across fire width (4px grid)
  const colStep = 6;
  const cols = Math.max(4, Math.floor(w / colStep));

  for (let i = 0; i < cols; i++) {
    const cx = Math.round(rx + ((i + 0.5) * w) / cols);
    const seed = frame * 7.3 + i * 3.17 + x * 0.09;
    const randH = snesHash(seed);
    const randShift = snesHash(seed + 19.7);
    const randColor = Math.floor(snesHash(seed + 41.3) * 4) % 4;

    const sway = Math.round((randShift - 0.5) * 4);
    const fh = Math.max(10, Math.round(h * (0.42 + 0.52 * intensity) + (randH - 0.4) * 14));

    const outerColor = SNES_FIRE_OUTER[(randColor + i) % 4];
    const midColor = SNES_FIRE_MID[(randColor + frame) % 4];
    const coreColor = SNES_FIRE_CORE[(randColor + i + 1) % 4];
    const hotColor = SNES_FIRE_HOT[(frame + i) % 4];

    // Tier 1 (Bottom wide crimson/scarlet base, quantized 2px steps)
    pRect(ctx, cx - 6, baseBottom - Math.round(fh * 0.42), 12, Math.round(fh * 0.42), outerColor);
    // Tier 2 (Mid stepped silhouette)
    pRect(ctx, cx - 4 + Math.round(sway * 0.5), baseBottom - Math.round(fh * 0.74), 8, Math.round(fh * 0.44), outerColor);
    // Tier 3 (Upper narrow flame tip)
    pRect(ctx, cx - 2 + sway, baseBottom - fh, 4, Math.round(fh * 0.34), midColor);

    // Mid-flame bright orange body
    pRect(ctx, cx - 4, baseBottom - Math.round(fh * 0.55), 8, Math.round(fh * 0.53), midColor);
    pRect(ctx, cx - 2 + Math.round(sway * 0.5), baseBottom - Math.round(fh * 0.8), 4, Math.round(fh * 0.35), midColor);

    // Golden-yellow stepped core
    pRect(ctx, cx - 3, baseBottom - Math.round(fh * 0.38), 6, Math.round(fh * 0.36), coreColor);
    pRect(ctx, cx - 1 + Math.round(sway * 0.4), baseBottom - Math.round(fh * 0.56), 3, Math.round(fh * 0.24), coreColor);

    // White-hot incandescent base pixel core
    pRect(ctx, cx - 2, baseBottom - 6, 4, 5, hotColor);

    // Detached rising 16-bit flame licks & floating spark pixels above tips
    if (randH > 0.62) {
      const lickY = baseBottom - fh - 4 - Math.round(randShift * 6);
      pRect(ctx, cx + sway - 1, lickY, 3, 3, randColor % 2 === 0 ? '#facc15' : '#fb923c');
    }
    if (randShift > 0.74) {
      const sparkY = baseBottom - fh - 8 - Math.round(randH * 9);
      pRect(ctx, cx - sway, sparkY, 2, 2, frame % 2 === 0 ? '#fef9c3' : '#f97316');
    }
  }
}

export function drawInteriorStairs(
  ctx: CanvasRenderingContext2D,
  stairs: StairDef[],
  brokenObstacleIds: Set<string>,
  cameraX: number,
  cameraY: number,
  time: number
) {
  for (const st of stairs) {
    const xb = st.xBottom - cameraX;
    const yb = st.yBottom - cameraY;
    const xt = st.xTop - cameraX;
    const yt = st.yTop - cameraY;

    if (Math.max(xb, xt) < -40 || Math.min(xb, xt) > V_WIDTH + 40) continue;
    if (Math.max(yb, yt) < -40 || Math.min(yb, yt) > V_HEIGHT + 40) continue;

    // Angled mahogany handrail behind treads
    ctx.strokeStyle = '#0f0704';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(xb, yb - 24);
    ctx.lineTo(xt, yt - 24);
    ctx.stroke();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xb, yb - 24);
    ctx.lineTo(xt, yt - 24);
    ctx.stroke();

    // 14 stepped wooden treads + crimson runner + turned balusters
    const steps = 14;
    const dir = xt > xb ? 1 : -1;
    const stepW = Math.ceil(Math.abs(xt - xb) / steps) + 3;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const sx = xb + (xt - xb) * t;
      const sy = yb + (yt - yb) * t;
      const rx = dir > 0 ? sx - 1 : sx - stepW + 1;
      // Baluster post every 2 steps
      if (i % 2 === 0) {
        pRect(ctx, sx - 1, sy - 24, 3, 24, '#78350f');
      }
      // Wooden stair step tread & riser
      outlinedRect(ctx, rx, sy - 6, stepW, 7, '#78350f', '#0f0704');
      pRect(ctx, rx + 1, sy - 6, stepW - 2, 2, '#b45309');
      // Crimson carpet center runner
      pRect(ctx, rx + 2, sy - 7, stepW - 4, 2, '#b91c1c');
    }

    // Bottom newel post
    outlinedRect(ctx, xb - 4, yb - 28, 8, 28, '#5c3317', '#0f0704');
    outlinedRect(ctx, xb - 5, yb - 32, 10, 5, '#b45309', '#0f0704');

    // Clear flashing SNES directional badge at stair entrance
    const unlocked = !st.blockedByObstacleId || brokenObstacleIds.has(st.blockedByObstacleId);
    if (unlocked) {
      const pulse = Math.floor(time * 3) % 2 === 0 ? 0 : -2;
      drawSpeechBubble(ctx, Math.round(xb), Math.round(yb - 52 + pulse), '▲ SUBIR');
    }
  }
}

export function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: ObstacleNode,
  cameraX: number,
  time = 0,
  isInterior = false,
  cameraY = 0,
  biome: LevelBiome = 'URBAN'
) {
  const baseSx = Math.round(obs.x - cameraX);
  const sy = Math.round(obs.y - cameraY);
  if (baseSx + obs.width < -40 || baseSx > V_WIDTH + 40) return;
  if (sy + obs.height < -40 || sy > V_HEIGHT + 40) return;

  if (obs.broken) {
    // Show forced-open dark doorway/crate silhouette for broken doors/gates, or scattered charred twigs for BURNING_BRANCHES
    if (obs.kind === 'LOCKED_DOOR' || obs.kind === 'WOOD_SUPPLY_DOOR') {
      outlinedRect(ctx, baseSx, sy, obs.width, obs.height, '#0b0e14', '#0f1219');
      pRect(ctx, baseSx + 2, sy + 2, 4, obs.height - 2, '#3f2212');
      pRect(ctx, baseSx + obs.width - 6, sy + 2, 4, obs.height - 2, '#3f2212');
      pRect(ctx, baseSx + 6, sy + 4, obs.width - 12, obs.height - 4, '#111622');
      pRect(ctx, baseSx + 5, sy + Math.round(obs.height * 0.35), 4, 3, '#92400e');
      pRect(ctx, baseSx + obs.width - 9, sy + Math.round(obs.height * 0.65), 4, 3, '#78350f');
    } else if (obs.kind === 'BURNING_BRANCHES') {
      pRect(ctx, baseSx + 2, sy + obs.height - 6, obs.width - 4, 5, '#292524');
      pRect(ctx, baseSx + 8, sy + obs.height - 9, 12, 4, '#451a03');
      pRect(ctx, baseSx + obs.width - 18, sy + obs.height - 8, 10, 4, '#5c3317');
    }
    return;
  }

  const flash = obs.hitFlash > 0;
  const banging = Boolean(obs.rescueId) && Math.sin(time * 4.2 + obs.x * 0.05) > 0.25;
  const shakeX = banging ? Math.round(Math.sin(time * 56) * 2) : 0;
  const sx = baseSx + shakeX;

  if (obs.kind === 'LOCKED_DOOR') {
    if (biome === 'FOREST') {
      // Padlocked Forest Rescue Shelter / Ranger Tool Cage on dirt trail
      outlinedRect(ctx, sx, sy, obs.width, obs.height, flash ? '#ffffff' : '#365314', '#0f1219');
      if (!flash) {
        pRect(ctx, sx - 2, sy - 4, obs.width + 4, 6, '#5c3317');
        for (let bx = sx + 6; bx < sx + obs.width - 4; bx += 7) {
          pRect(ctx, bx, sy + 6, 2, obs.height - 10, '#94a3b8');
        }
        pRect(ctx, sx + 2, sy + Math.round(obs.height / 2) - 2, obs.width - 4, 3, '#475569');
        outlinedRect(ctx, sx + obs.width / 2 - 6, sy + 20, 12, 12, '#facc15', '#0f1219');
        pRect(ctx, sx + obs.width / 2 - 4, sy + 15, 8, 5, '#cbd5e1');
      }
    } else {
      const doorBase = isInterior ? '#5c2c16' : '#78350f';
      const doorPanel = isInterior ? '#7c3c1d' : '#92400e';
      outlinedRect(ctx, sx, sy, obs.width, obs.height, flash ? '#ffffff' : doorBase, '#0f1219');
      if (!flash) {
        pRect(ctx, sx + 4, sy + 6, obs.width - 8, 22, doorPanel);
        pRect(ctx, sx + 4, sy + 33, obs.width - 8, 24, doorPanel);
        pRect(ctx, sx + obs.width / 2 - 1, sy + 2, 2, obs.height - 4, '#451a03');
        if (obs.hp < obs.maxHp) {
          pRect(ctx, sx + 8, sy + 14, 7, 7, '#0f1219');
          pRect(ctx, sx + obs.width - 16, sy + 24, 6, 8, '#0f1219');
        }
        // Brass padlock (candado)
        outlinedRect(ctx, sx + obs.width / 2 - 6, sy + 28, 12, 12, '#facc15', '#0f1219');
        pRect(ctx, sx + obs.width / 2 - 4, sy + 23, 8, 5, '#cbd5e1');
        pRect(ctx, sx + obs.width / 2 - 1, sy + 32, 2, 5, '#0f1219');
      }
    }
  } else if (obs.kind === 'BARRED_WINDOW') {
    outlinedRect(ctx, sx, sy, obs.width, obs.height, flash ? '#ffffff' : '#1e293b', '#0f1219');
    if (!flash) {
      for (let bx = sx + 5; bx < sx + obs.width - 3; bx += 8) {
        pRect(ctx, bx, sy, 2, obs.height, '#94a3b8');
      }
      pRect(ctx, sx, sy + obs.height / 2, obs.width, 3, '#64748b');
      outlinedRect(ctx, sx + obs.width / 2 - 5, sy + obs.height / 2 - 5, 10, 10, '#facc15', '#0f1219');
    }
  } else if (obs.kind === 'WOOD_SUPPLY_DOOR') {
    if (biome === 'FOREST') {
      // Forest Brigada Wooden Supply Chest on ground
      outlinedRect(ctx, sx, sy, obs.width, obs.height, flash ? '#ffffff' : '#78350f', '#0f1219');
      if (!flash) {
        pRect(ctx, sx + 2, sy + 3, obs.width - 4, obs.height - 6, '#92400e');
        outlinedRect(ctx, sx - 2, sy + 6, obs.width + 4, 6, '#b45309', '#0f1219');
        outlinedRect(ctx, sx + obs.width / 2 - 6, sy + Math.round(obs.height / 2) - 4, 12, 11, '#dc2626', '#0f1219');
        pRect(ctx, sx + obs.width / 2 - 1, sy + Math.round(obs.height / 2) - 2, 2, 7, '#f8fafc');
        pRect(ctx, sx + obs.width / 2 - 3, sy + Math.round(obs.height / 2) + 1, 6, 2, '#f8fafc');
      }
    } else {
      outlinedRect(ctx, sx, sy, obs.width, obs.height, flash ? '#ffffff' : '#5c3317', '#0f1219');
      if (!flash) {
        pRect(ctx, sx + 3, sy + 4, obs.width - 6, obs.height - 6, '#78350f');
        outlinedRect(ctx, sx - 2, sy + 12, obs.width + 4, 9, '#b45309', '#0f1219');
        outlinedRect(ctx, sx - 2, sy + 34, obs.width + 4, 9, '#92400e', '#0f1219');
        pRect(ctx, sx + 2, sy + 15, 2, 2, '#cbd5e1');
        pRect(ctx, sx + obs.width - 4, sy + 15, 2, 2, '#cbd5e1');
        pRect(ctx, sx + 2, sy + 37, 2, 2, '#cbd5e1');
        pRect(ctx, sx + obs.width - 4, sy + 37, 2, 2, '#cbd5e1');
        outlinedRect(ctx, sx + obs.width / 2 - 5, sy + 22, 10, 10, '#dc2626', '#0f1219');
        pRect(ctx, sx + obs.width / 2 - 1, sy + 24, 2, 6, '#f8fafc');
        pRect(ctx, sx + obs.width / 2 - 3, sy + 26, 6, 2, '#f8fafc');
      }
    }
  } else if (obs.kind === 'BURNING_BRANCHES') {
    // Tangled pile of charred & burning forest branches trapping an animal underneath (chop with AXE!)
    const oy = sy;
    const ow = obs.width;
    const oh = obs.height;
    outlinedRect(ctx, sx - 3, oy + oh - 14, ow + 6, 14, flash ? '#ffffff' : '#3f2212', '#0f1219');
    outlinedRect(ctx, sx + 2, oy + oh - 26, ow - 4, 14, flash ? '#ffffff' : '#5c3317', '#0f1219');
    outlinedRect(ctx, sx + 8, oy + oh - 36, ow - 16, 12, flash ? '#ffffff' : '#78350f', '#0f1219');
    if (!flash) {
      // Jagged jutting pine branches & charred foliage
      pRect(ctx, sx - 7, oy + oh - 18, 9, 4, '#5c3317');
      pRect(ctx, sx + ow - 2, oy + oh - 20, 9, 4, '#451a03');
      pRect(ctx, sx + 6, oy + oh - 39, 10, 5, '#365314');
      pRect(ctx, sx + ow - 18, oy + oh - 38, 9, 5, '#4d7c0f');
      pRect(ctx, sx + 5, oy + oh - 10, ow - 10, 3, '#1c1917');
      // Flickering SNES flames & hot glowing embers across the branch debris
      const flick = Math.floor(time * 16);
      for (let fx = 0; fx < 4; fx++) {
        const px = sx + 6 + fx * 11 + ((flick + fx) % 3);
        const fh = 9 + ((flick + fx * 2) % 7);
        pRect(ctx, px, oy + oh - 24 - fh, 6, fh, '#ea580c');
        pRect(ctx, px + 1, oy + oh - 22 - Math.round(fh * 0.7), 4, Math.round(fh * 0.65), '#f97316');
        pRect(ctx, px + 2, oy + oh - 20 - Math.round(fh * 0.4), 2, Math.round(fh * 0.35), '#fef08a');
      }
    }
  } else {
    // WOOD_MOUND: Fallen logs / timber pile blocking road or forest trail (chop with Axe!)
    const oy = sy;
    const ow = obs.width;
    const oh = obs.height;
    outlinedRect(ctx, sx - 4, oy + oh - 16, ow + 8, 16, flash ? '#ffffff' : '#5c3317', '#0f1219');
    outlinedRect(ctx, sx + 2, oy + oh - 30, ow - 4, 16, flash ? '#ffffff' : '#78350f', '#0f1219');
    outlinedRect(ctx, sx + 7, oy + oh - 43, ow - 14, 14, flash ? '#ffffff' : '#92400e', '#0f1219');
    if (!flash) {
      pRect(ctx, sx - 7, oy + oh - 12, 6, 6, '#a16207');
      pRect(ctx, sx + ow + 1, oy + oh - 11, 6, 5, '#451a03');
      pRect(ctx, sx + 6, oy + oh - 26, ow - 12, 3, '#451a03');
      pRect(ctx, sx + 10, oy + oh - 38, ow - 20, 3, '#713f12');
      if (biome === 'FOREST' || biome === 'WUI') {
        // Scorched branches & dry leaves on fallen tree trunk
        pRect(ctx, sx + 4, oy + oh - 34, 8, 4, '#365314');
        pRect(ctx, sx + ow - 15, oy + oh - 20, 9, 5, '#4d7c0f');
      } else {
        outlinedRect(ctx, sx + ow - 14, oy + oh - 50, 7, 14, '#854d0e', '#0f1219');
      }
    }
  }

  // Animated pounding shockwaves around door/branch debris edges when victim is trapped inside
  if (banging) {
    pRect(ctx, baseSx - 6, sy + 18, 4, 2, '#fef08a');
    pRect(ctx, baseSx - 7, sy + 25, 5, 2, '#fef08a');
    pRect(ctx, baseSx + obs.width + 2, sy + 18, 4, 2, '#fef08a');
    pRect(ctx, baseSx + obs.width + 2, sy + 25, 5, 2, '#fef08a');
  }

  if (obs.hp < obs.maxHp) {
    const pct = Math.max(0, obs.hp / obs.maxHp);
    pRect(ctx, baseSx, sy - 9, obs.width, 5, '#0f1219');
    pRect(ctx, baseSx + 1, sy - 8, (obs.width - 2) * pct, 3, '#facc15');
  }
}

export function drawRescueTarget(
  ctx: CanvasRenderingContext2D,
  r: RescueTarget,
  cameraX: number,
  time: number,
  isLocked: boolean,
  isBlockedByFire: boolean,
  cameraY = 0
) {
  if (r.rescued && r.celebratingTimer <= 0) return;
  const sx = Math.round(r.x - cameraX);
  const ry = Math.round(r.y - cameraY);
  if (sx < -50 || sx > V_WIDTH + 50) return;
  if (ry < -40 || ry > V_HEIGHT + 70) return;

  // Trapped behind locked door or under burning branch debris: show pulsing cries!
  if (isLocked && !r.rescued) {
    const pulseY = Math.sin(time * 6 + r.animPhase) * 2;
    const bubbleY = r.kind === 'KITTEN' ? Math.round(ry - 62 + pulseY) : Math.round(ry - 76 + pulseY);
    drawSpeechBubble(ctx, sx, bubbleY, r.calloutText);
    return;
  }

  if (r.kind === 'KITTEN') {
    const bounce = r.rescued ? Math.abs(Math.sin(time * 12)) * -5 : Math.sin(time * 5 + r.animPhase) > 0.6 ? -3 : 0;
    const ky = Math.round(ry + bounce);
    const variant = r.animalVariant ?? 'CAT';
    if (variant === 'FOX') {
      // Chilean Culpeo Fox (Zorro Culpeo)
      outlinedRect(ctx, sx - 9, ky - 15, 17, 13, '#c2410c', '#0f1219');
      pRect(ctx, sx - 9, ky - 20, 4, 5, '#9a3412');
      pRect(ctx, sx + 4, ky - 20, 4, 5, '#9a3412');
      pRect(ctx, sx - 15, ky - 13, 6, 4, '#ea580c');
      pRect(ctx, sx - 17, ky - 14, 3, 3, '#f8fafc');
      pRect(ctx, sx - 3, ky - 8, 9, 5, '#fef3c7');
      pRect(ctx, sx - 4, ky - 12, 2, 3, '#0f1219');
      pRect(ctx, sx + 3, ky - 12, 2, 3, '#0f1219');
      pRect(ctx, sx, ky - 9, 2, 2, '#0f1219');
    } else if (variant === 'DOG') {
      // Woodland Stray Puppy
      outlinedRect(ctx, sx - 9, ky - 16, 17, 14, '#a16207', '#0f1219');
      pRect(ctx, sx - 10, ky - 14, 4, 7, '#451a03');
      pRect(ctx, sx + 6, ky - 14, 4, 7, '#451a03');
      pRect(ctx, sx - 13, ky - 11, 4, 3, '#78350f');
      pRect(ctx, sx - 3, ky - 8, 8, 5, '#fde68a');
      pRect(ctx, sx - 4, ky - 12, 2, 3, '#0f1219');
      pRect(ctx, sx + 3, ky - 12, 2, 3, '#0f1219');
      pRect(ctx, sx, ky - 9, 2, 2, '#0f1219');
    } else {
      // Orange Tabby Kitten
      outlinedRect(ctx, sx - 8, ky - 15, 15, 13, '#f97316', '#0f1219');
      pRect(ctx, sx - 8, ky - 19, 4, 4, '#f97316');
      pRect(ctx, sx + 3, ky - 19, 4, 4, '#f97316');
      pRect(ctx, sx - 12, ky - 12, 4, 3, '#ea580c');
      pRect(ctx, sx - 13, ky - 18, 3, 6, '#f97316');
      pRect(ctx, sx - 3, ky - 8, 8, 5, '#ffedd5');
      pRect(ctx, sx - 4, ky - 12, 2, 3, '#0f1219');
      pRect(ctx, sx + 3, ky - 12, 2, 3, '#0f1219');
    }
    if (!r.rescued && Math.sin(time * 2.4 + r.animPhase) > 0.15) {
      drawSpeechBubble(ctx, sx, ky - 36, r.calloutText || '¡Miau!');
    }
    return;
  }

  const wave = Math.sin(time * 9 + r.animPhase) > 0;
  const cy = Math.round(ry);
  outlinedRect(ctx, sx - 9, cy - 22, 18, 22, '#78716c', '#0f1219');
  pRect(ctx, sx - 3, cy - 21, 6, 20, '#57534e');
  outlinedRect(ctx, sx - 7, cy - 35, 14, 13, '#fdba74', '#0f1219');
  pRect(ctx, sx - 7, cy - 37, 14, 5, '#1c1917');
  pRect(ctx, sx - 4, cy - 30, 2, 2, '#0f1219');
  pRect(ctx, sx + 2, cy - 30, 2, 2, '#0f1219');
  pRect(ctx, sx - 2, cy - 25, 4, 3, r.rescued ? '#16a34a' : '#7f1d1d');

  if (r.rescued) {
    outlinedRect(ctx, sx - 13, cy - 24, 4, 9, '#78716c', '#0f1219');
    outlinedRect(ctx, sx + 9, cy - 24, 4, 9, '#78716c', '#0f1219');
    drawSpeechBubble(ctx, sx, cy - 56, '¡Gracias!');
  } else {
    const armUp = wave ? -12 : -4;
    outlinedRect(ctx, sx - 14, cy - 20 + armUp, 4, 12, '#78716c', '#0f1219');
    outlinedRect(ctx, sx + 10, cy - 20 + armUp, 4, 12, '#78716c', '#0f1219');
    if (isBlockedByFire || Math.sin(time * 2.2 + r.animPhase) > -0.2) {
      drawSpeechBubble(ctx, sx, cy - 58, r.calloutText);
    }
  }
}

export function drawSpeechBubble(ctx: CanvasRenderingContext2D, cx: number, y: number, text: string) {
  ctx.font = 'bold 9px monospace';
  const w = Math.max(52, ctx.measureText(text).width + 14);
  const bx = Math.max(4, Math.min(V_WIDTH - w - 4, Math.round(cx - w / 2)));
  const by = Math.max(4, Math.round(y));
  const tailX = Math.max(bx + 6, Math.min(bx + w - 8, Math.round(cx)));
  outlinedRect(ctx, bx, by, w, 17, '#f8fafc', '#0f1219');
  pRect(ctx, tailX - 2, by + 17, 5, 4, '#0f1219');
  pRect(ctx, tailX - 1, by + 16, 3, 4, '#f8fafc');
  ctx.fillStyle = '#0f1219';
  ctx.textAlign = 'center';
  ctx.fillText(text, bx + w / 2, by + 11.5);
  ctx.textAlign = 'left';
}

export function drawWindowGranny(
  ctx: CanvasRenderingContext2D,
  g: WindowGranny,
  cameraX: number,
  time: number,
  cameraY = 0
) {
  if (g.state === 'HIDDEN' || g.state === 'DONE') return;

  const sx = Math.round(g.x - cameraX);
  const sy = Math.round(g.y - cameraY);
  if (sx + g.width < -60 || sx > V_WIDTH + 60) return;
  if (sy + g.height < -60 || sy > V_HEIGHT + 60) return;

  const cx = Math.round(sx + g.width / 2);
  const bottomY = sy + g.height;

  // Open window interior backdrop & pushed-open wooden shutters
  outlinedRect(ctx, sx, sy, g.width, g.height, '#0f172a', '#0f1219');
  pRect(ctx, sx + 2, sy + 2, 4, g.height - 4, '#334155');
  pRect(ctx, sx + g.width - 6, sy + 2, 4, g.height - 4, '#334155');

  const retreatDrop =
    g.state === 'RETREATING' ? Math.round((1 - Math.max(0, g.retreatTimer) / 0.45) * 26) : 0;
  const bounce =
    g.state === 'PEEKING' ? Math.round(Math.sin(time * 9 + g.animPhase) * 1.2) : 0;
  const gy = bottomY - 4 + retreatDrop + bounce;

  ctx.save();
  ctx.beginPath();
  ctx.rect(sx - 6, sy - 10, g.width + 12, g.height + 8);
  ctx.clip();

  const flash = g.hitFlash > 0;
  const dressCol = flash ? '#ffffff' : '#7e22ce';
  const dressHi = flash ? '#ffffff' : '#a855f7';

  // Elderly woman's cardigan torso + lace collar leaning on sill
  outlinedRect(ctx, cx - 10, gy - 16, 20, 17, dressCol, '#0f1219');
  if (!flash) {
    pRect(ctx, cx - 7, gy - 15, 5, 14, dressHi);
    pRect(ctx, cx - 4, gy - 16, 8, 4, '#fef3c7'); // shawl collar
    pRect(ctx, cx - 1, gy - 12, 2, 12, '#581c87'); // cardigan buttons seam
  }

  // Head + white hair bun + round spectacles + angry shouting mouth
  outlinedRect(ctx, cx - 7, gy - 30, 14, 14, flash ? '#ffffff' : '#fdba74', '#0f1219');
  if (!flash) {
    // Silver-white hair & top bun
    outlinedRect(ctx, cx - 4, gy - 36, 8, 5, '#e2e8f0', '#0f1219');
    pRect(ctx, cx - 3, gy - 35, 5, 2, '#f8fafc');
    pRect(ctx, cx - 8, gy - 31, 16, 5, '#cbd5e1');
    pRect(ctx, cx - 8, gy - 28, 3, 6, '#94a3b8');
    pRect(ctx, cx + 5, gy - 28, 3, 6, '#94a3b8');

    // Glasses (anteojos) & angry eyebrows
    pRect(ctx, cx - 5, gy - 25, 4, 4, '#0f1219');
    pRect(ctx, cx + 1, gy - 25, 4, 4, '#0f1219');
    pRect(ctx, cx - 4, gy - 24, 2, 2, '#f8fafc');
    pRect(ctx, cx + 2, gy - 24, 2, 2, '#f8fafc');
    pRect(ctx, cx - 1, gy - 24, 2, 1, '#0f1219');
    pRect(ctx, cx - 5, gy - 26, 4, 1, '#475569');
    pRect(ctx, cx + 1, gy - 26, 4, 1, '#475569');

    // Open yelling mouth
    const yellOpen = g.state === 'PEEKING' && Math.sin(time * 16 + g.animPhase) > -0.3;
    pRect(ctx, cx - 2, gy - 19, 4, yellOpen ? 3 : 2, '#7f1d1d');
  }

  // Shaking fist / waving hand scolding firefighters below
  if (g.state === 'PEEKING') {
    const wave = Math.round(Math.sin(time * 14 + g.animPhase) * 4);
    outlinedRect(ctx, cx + 8, gy - 21 + wave, 5, 10, dressCol, '#0f1219');
    outlinedRect(ctx, cx + 8, gy - 25 + wave, 5, 4, flash ? '#ffffff' : '#fdba74', '#0f1219');
    outlinedRect(ctx, cx - 12, gy - 16 - Math.round(wave * 0.5), 4, 9, dressCol, '#0f1219');
  }

  // Wetness drips on her when sprayed
  if (g.wetness > 0.1) {
    pRect(ctx, cx - 6, gy - 26, 2, 4, '#38bdf8');
    pRect(ctx, cx + 4, gy - 14, 2, 4, '#bae6fd');
  }

  ctx.restore();

  // Window sill foreground bar so she looks properly framed inside the window
  outlinedRect(ctx, sx - 2, bottomY - 3, g.width + 4, 4, '#cbd5e1', '#0f1219');

  // Wetness meter bar while being hosed down toward retreating threshold
  if (g.state === 'PEEKING' && g.wetness > 0) {
    const pct = Math.min(1, g.wetness / Math.max(0.1, g.maxWetness));
    pRect(ctx, sx, sy - 8, g.width, 5, '#0f1219');
    pRect(ctx, sx + 1, sy - 7, Math.round((g.width - 2) * pct), 3, '#38bdf8');
  }

  if (g.state === 'PEEKING') {
    drawSpeechBubble(ctx, cx, sy - 26, g.phrase);
  }
}

export function drawAgitator(ctx: CanvasRenderingContext2D, ag: Agitator, cameraX: number, cameraY = 0) {
  const sx = Math.round(ag.x - cameraX);
  const sy = Math.round(ag.y - cameraY);
  if (sx < -48 || sx > V_WIDTH + 48) return;
  if (sy < -40 || sy > V_HEIGHT + 70) return;

  ctx.save();
  ctx.translate(sx, sy);

  ctx.fillStyle = 'rgba(10, 12, 18, 0.35)';
  ctx.fillRect(-13, -2, 26, 4);

  ctx.scale(ag.facing, 1);

  const stride = ag.state === 'SOAKED' ? 0 : Math.sin(ag.animTime * 11) * 4.5;
  const jacket = ag.hitFlash > 0 ? '#ffffff' : ag.variant === 'GREEN_CAP' ? '#78716c' : '#b91c1c';
  const cap = ag.variant === 'GREEN_CAP' ? '#3f6212' : '#7f1d1d';

  outlinedRect(ctx, -8 + stride, -19, 7, 15, '#1d4ed8', '#0f1219');
  outlinedRect(ctx, 2 - stride, -19, 7, 15, '#1e40af', '#0f1219');
  outlinedRect(ctx, -9 + stride, -5, 8, 5, '#451a03', '#0f1219');
  outlinedRect(ctx, 2 - stride, -5, 8, 5, '#451a03', '#0f1219');

  outlinedRect(ctx, -9, -40, 19, 21, jacket, '#0f1219');
  pRect(ctx, -4, -39, 8, 19, '#cbd5e1');

  outlinedRect(ctx, -7, -55, 14, 14, '#fdba74', '#0f1219');
  if (ag.state === 'SOAKED' || ag.state === 'FLEEING') {
    pRect(ctx, -3, -49, 3, 2, '#0f1219');
    pRect(ctx, 2, -49, 3, 2, '#0f1219');
    pRect(ctx, 0, -45, 4, 3, '#0284c7');
  } else {
    pRect(ctx, 1, -49, 3, 3, '#0f1219');
    pRect(ctx, 0, -52, 6, 2, '#0f1219');
    pRect(ctx, 1, -45, 5, 3, '#7f1d1d');
  }

  outlinedRect(ctx, -8, -59, 16, 6, cap, '#0f1219');
  pRect(ctx, 4, -56, 8, 3, cap);

  if (ag.state === 'WINDUP') {
    outlinedRect(ctx, -13, -38, 8, 6, jacket, '#0f1219');
    outlinedRect(ctx, -16, -38, 4, 5, '#fdba74', '#0f1219');
  } else if (ag.state === 'ATTACK') {
    outlinedRect(ctx, 5, -38, 16, 6, jacket, '#0f1219');
    outlinedRect(ctx, 19, -38, 5, 5, '#fdba74', '#0f1219');
  } else if (ag.state === 'SOAKED') {
    outlinedRect(ctx, 1, -49, 8, 9, jacket, '#0f1219');
    outlinedRect(ctx, 4, -52, 5, 5, '#fdba74', '#0f1219');
  } else {
    outlinedRect(ctx, 3, -36, 10, 6, jacket, '#0f1219');
    outlinedRect(ctx, 11, -36, 5, 5, '#fdba74', '#0f1219');
  }

  if (ag.wetness > 0.25) {
    pRect(ctx, -8, -44, 3, 4, '#38bdf8');
    pRect(ctx, 6, -30, 3, 4, '#7dd3fc');
  }

  ctx.restore();

  if (ag.tauntTimer > 0.45 && ag.tauntText && ag.state !== 'SOAKED' && ag.state !== 'FLEEING') {
    drawSpeechBubble(ctx, sx, sy - 84, ag.tauntText);
  }
}

export function drawPickupItem(
  ctx: CanvasRenderingContext2D,
  kind: ItemKind,
  x: number,
  y: number,
  bobPhase: number,
  time: number
) {
  const bob = Math.sin(time * 4 + bobPhase) * 3;
  const sx = Math.round(x);
  const sy = Math.round(y + bob);

  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(sx - 9, Math.round(y) + 1, 18, 4);

  if (kind === 'COCA_COLA') {
    outlinedRect(ctx, sx - 7, sy - 22, 14, 19, '#dc2626', '#0f1219');
    pRect(ctx, sx - 7, sy - 24, 14, 3, '#cbd5e1');
    pRect(ctx, sx - 7, sy - 4, 14, 2, '#94a3b8');
    pRect(ctx, sx - 6, sy - 15, 12, 4, '#ffffff');
    pRect(ctx, sx - 3, sy - 20, 3, 14, '#f87171');
  } else if (kind === 'COMPLETO') {
    outlinedRect(ctx, sx - 13, sy - 15, 26, 12, '#f59e0b', '#0f1219');
    pRect(ctx, sx - 12, sy - 12, 24, 5, '#b91c1c');
    pRect(ctx, sx - 11, sy - 15, 22, 4, '#ef4444');
    pRect(ctx, sx - 11, sy - 18, 22, 4, '#22c55e');
    pRect(ctx, sx - 8, sy - 19, 4, 3, '#fef9c3');
    pRect(ctx, sx - 1, sy - 19, 4, 3, '#fef9c3');
    pRect(ctx, sx + 6, sy - 19, 4, 3, '#fef9c3');
  } else if (kind === 'TALLARINES') {
    outlinedRect(ctx, sx - 15, sy - 10, 30, 8, '#f8fafc', '#0f1219');
    pRect(ctx, sx - 11, sy - 17, 22, 8, '#facc15');
    pRect(ctx, sx - 7, sy - 19, 14, 5, '#dc2626');
    pRect(ctx, sx - 3, sy - 20, 6, 3, '#fef08a');
  } else {
    outlinedRect(ctx, sx - 7, sy - 27, 14, 24, '#eab308', '#0f1219');
    pRect(ctx, sx - 5, sy - 25, 4, 20, '#fef08a');
    outlinedRect(ctx, sx - 3, sy - 32, 6, 5, '#94a3b8', '#0f1219');
    pRect(ctx, sx - 6, sy - 13, 12, 3, '#0f1219');
  }
}

export function drawBossInferno(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  cameraX: number,
  time: number,
  cameraY = 0
) {
  if (!boss.active || boss.defeated) return;
  const sx = Math.round(boss.x - cameraX);
  const sy = Math.round(boss.y - cameraY);
  if (sy > V_HEIGHT + 40 || sy + boss.height < -60) return;

  const pulse = Math.sin(time * 8) * 4;
  const flash = boss.hitFlash > 0;

  ctx.fillStyle = boss.telegraphTimer > 0 ? '#fef08a' : '#ea580c';
  ctx.fillRect(sx - 8 - pulse, sy - 12, boss.width + 16 + pulse * 2, boss.height + 12);

  outlinedRect(ctx, sx, sy, boss.width, boss.height, flash ? '#ffffff' : '#27272a', '#0f1219');

  if (!flash) {
    for (let i = 0; i < 3; i++) {
      const vy = sy + 20 + i * 28;
      outlinedRect(ctx, sx + 12, vy, boss.width - 24, 18, '#7f1d1d', '#0f1219');
      pRect(ctx, sx + 16, vy + 3, boss.width - 32, 12, '#f97316');
      pRect(ctx, sx + 20, vy + 6, boss.width - 40, 6, '#facc15');
    }
    pRect(ctx, sx + 16, sy + 6, 13, 8, '#fef08a');
    pRect(ctx, sx + boss.width - 29, sy + 6, 13, 8, '#fef08a');
  }

  drawFireEffect(ctx, sx - 6, sy - 38, boss.width + 12, 42, 1, time * 1.3);
}

/**
 * Full-scale SNES 16-bit background fleeing civilians along the Valparaíso sidewalk
 * with crisp outlines and shaded attire so they match world proportions naturally.
 */
export function drawBackgroundRunner(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  facing: 1 | -1,
  phase: number,
  scale: number,
  panicking: boolean,
  shirtColor: string
) {
  if (screenX < -36 || screenX > V_WIDTH + 36) return;

  ctx.save();
  ctx.translate(Math.round(screenX), Math.round(screenY));

  ctx.fillStyle = 'rgba(10, 12, 18, 0.25)';
  ctx.fillRect(-10, -2, 20, 4);

  ctx.scale(facing * scale, scale);

  const freq = panicking ? 14 : 8;
  const stride = Math.sin(phase * freq) * 5;
  const bob = Math.round(Math.abs(Math.cos(phase * freq)) * -2);
  const darkShirt = shadeHex(shirtColor, 0.72);

  // Outlined trousers & shoes (~48px tall SNES character proportions)
  outlinedRect(ctx, -6 + stride, -18, 6, 15, '#1e293b', '#0f1219');
  outlinedRect(ctx, 1 - stride, -18, 6, 15, '#334155', '#0f1219');
  outlinedRect(ctx, -7 + stride, -4, 7, 4, '#271710', '#0f1219');
  outlinedRect(ctx, 1 - stride, -4, 7, 4, '#271710', '#0f1219');

  // Outlined shaded jacket/shirt torso
  outlinedRect(ctx, -7, -36 + bob, 14, 19, shirtColor, '#0f1219');
  pRect(ctx, -7, -36 + bob, 4, 19, darkShirt);

  // Outlined head + hair + eye
  outlinedRect(ctx, -5, -48 + bob, 11, 12, '#e2b086', '#0f1219');
  pRect(ctx, -5, -50 + bob, 11, 4, '#1c1917');
  pRect(ctx, 2, -43 + bob, 2, 2, '#0f1219');

  // Expressive arms: flailing overhead in panic when running away from active fires
  if (panicking) {
    const wave = Math.sin(phase * 17) * 3;
    outlinedRect(ctx, 5, -45 + bob + wave, 4, 12, shirtColor, '#0f1219');
    outlinedRect(ctx, -9, -43 + bob - wave, 4, 11, darkShirt, '#0f1219');
  } else {
    outlinedRect(ctx, 3 - stride * 0.5, -34 + bob, 4, 12, shirtColor, '#0f1219');
  }

  ctx.restore();
}

export function drawLadderBackdrop(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  skyTop: string,
  skyBottom: string,
  time: number
) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 275);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(1, skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, V_WIDTH, 285);

  // Soft drifting 16-bit clouds
  const cloudDrift = (time * 8) % 240;
  for (let i = 0; i < 6; i++) {
    const cx = Math.round(((i * 155 - cameraX * 0.14 - cloudDrift + 960) % (V_WIDTH + 160)) - 80);
    const cy = 22 + (i % 3) * 20;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(cx, cy + 4, 72, 12);
    ctx.fillRect(cx + 10, cy, 48, 8);
    ctx.fillRect(cx + 22, cy - 4, 24, 6);
  }

  // Distant Valparaíso hillside & church spire silhouette (homage to Dräger skyline)
  const parX = -cameraX * 0.25;
  ctx.fillStyle = '#7b8db8';
  ctx.beginPath();
  ctx.moveTo(0, 278);
  for (let gx = -40; gx <= V_WIDTH + 120; gx += 48) {
    const worldSample = gx - parX;
    const h = 155 + Math.sin(worldSample * 0.013) * 26 + Math.cos(worldSample * 0.031) * 14;
    ctx.lineTo(gx, Math.round(h));
  }
  ctx.lineTo(V_WIDTH, 278);
  ctx.closePath();
  ctx.fill();

  // Distant harbor tower / church spire silhouette
  const spireX = Math.round(420 - cameraX * 0.28);
  ctx.fillStyle = '#6c7ea9';
  ctx.fillRect(spireX - 10, 124, 20, 148);
  ctx.beginPath();
  ctx.moveTo(spireX - 11, 124);
  ctx.lineTo(spireX, 74);
  ctx.lineTo(spireX + 11, 124);
  ctx.closePath();
  ctx.fill();

  // Retaining curb wall behind sidewalk
  pRect(ctx, 0, 272, V_WIDTH, 18, '#94a3b8');
  pRect(ctx, 0, 270, V_WIDTH, 3, '#cbd5e1');
  pRect(ctx, 0, 287, V_WIDTH, 3, '#475569');
  // Sidewalk slab
  pRect(ctx, 0, 290, V_WIDTH, 16, '#cbd5e1');
  pRect(ctx, 0, 290, V_WIDTH, 2, '#e2e8f0');
  pRect(ctx, 0, 304, V_WIDTH, 3, '#64748b');

  // Asphalt avenue
  pRect(ctx, 0, 307, V_WIDTH, V_HEIGHT - 307, '#4b5563');
  pRect(ctx, 0, 307, V_WIDTH, 2, '#374151');
  // Road dashed markings & storm drains scrolling smoothly
  const offset = Math.round(cameraX) % 64;
  for (let rx = -offset; rx < V_WIDTH + 64; rx += 64) {
    pRect(ctx, rx, 305, 14, 3, '#1f2937');
    pRect(ctx, rx + 24, 326, 28, 3, '#9ca3af');
  }
}

export function drawLadderBuildingFacade(
  ctx: CanvasRenderingContext2D,
  bldg: LadderBuildingDef,
  bldgIndex: number,
  cells: LadderCell[],
  cameraX: number,
  time: number
) {
  const sx = Math.round(bldg.x - cameraX);
  if (sx + bldg.width < -24 || sx > V_WIDTH + 24) return;

  const roofTopY = 36;
  const eaveY = 82;
  const baseY = 272;
  const facadeH = baseY - eaveY;
  const darkWall = shadeHex(bldg.wallColor, 0.8);
  const lightWall = shadeHex(bldg.wallColor, 1.08);
  const darkRoof = shadeHex(bldg.roofColor, 0.72);

  // Side balconies (just like Dräger building edge balconies)
  if (bldg.hasSideBalconies) {
    for (let fl = 0; fl < 3; fl++) {
      const by = 104 + fl * 46;
      outlinedRect(ctx, sx + bldg.width - 2, by, 18, 16, '#cbd5e1', '#0f1219');
      pRect(ctx, sx + bldg.width, by + 2, 14, 4, '#f1f5f9');
      pRect(ctx, sx + bldg.width + 2, by + 8, 10, 6, '#64748b');
    }
  }

  // Main multi-story building body
  outlinedRect(ctx, sx, eaveY, bldg.width, facadeH, bldg.wallColor, '#0f1219');

  // Horizontal story moldings & subtle architectural paneling
  const floorStep = facadeH / bldg.floors;
  for (let f = 1; f < bldg.floors; f++) {
    const fy = Math.round(eaveY + f * floorStep);
    pRect(ctx, sx + 1, fy - 1, bldg.width - 2, 3, darkWall);
    pRect(ctx, sx + 1, fy + 2, bldg.width - 2, 1, lightWall);
  }

  // Side drainpipes / pilasters
  pRect(ctx, sx + 6, eaveY, 4, facadeH, '#cbd5e1');
  pRect(ctx, sx + bldg.width - 10, eaveY, 4, facadeH, '#cbd5e1');

  // Pitched red terracotta tile roof
  ctx.fillStyle = '#0f1219';
  ctx.beginPath();
  ctx.moveTo(sx - 5, eaveY + 1);
  ctx.lineTo(sx + 13, roofTopY - 1);
  ctx.lineTo(sx + bldg.width - 13, roofTopY - 1);
  ctx.lineTo(sx + bldg.width + 5, eaveY + 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bldg.roofColor;
  ctx.beginPath();
  ctx.moveTo(sx - 3, eaveY);
  ctx.lineTo(sx + 14, roofTopY);
  ctx.lineTo(sx + bldg.width - 14, roofTopY);
  ctx.lineTo(sx + bldg.width + 3, eaveY);
  ctx.closePath();
  ctx.fill();

  // Horizontal roof tile rows
  for (let ty = roofTopY + 6; ty < eaveY - 2; ty += 7) {
    const t = (ty - roofTopY) / (eaveY - roofTopY);
    const pad = Math.round(14 * (1 - t));
    pRect(ctx, sx + pad, ty, bldg.width - pad * 2, 2, darkRoof);
  }
  pRect(ctx, sx - 4, eaveY - 2, bldg.width + 8, 4, bldg.trimColor);

  // Roof chimneys
  outlinedRect(ctx, sx + 48, roofTopY - 14, 10, 15, '#475569', '#0f1219');
  outlinedRect(ctx, sx + bldg.width - 62, roofTopY - 14, 10, 15, '#475569', '#0f1219');
  pRect(ctx, sx + 46, roofTopY - 16, 14, 3, '#334155');
  pRect(ctx, sx + bldg.width - 64, roofTopY - 16, 14, 3, '#334155');

  // Ground-floor main entry doors aligned beneath columns 1 & 3
  const colMargin = 24;
  const colStep = (bldg.width - colMargin * 2) / bldg.cols;
  const doorPositions = [
    sx + Math.round(colMargin + 1.5 * colStep),
    sx + Math.round(colMargin + 3.5 * colStep),
  ];
  for (const dx of doorPositions) {
    outlinedRect(ctx, dx - 11, baseY - 36, 22, 36, '#5c3317', '#0f1219');
    pRect(ctx, dx - 9, baseY - 34, 8, 14, '#784421');
    pRect(ctx, dx + 1, baseY - 34, 8, 14, '#784421');
    pRect(ctx, dx - 1, baseY - 34, 2, 34, '#3e210e');
  }

  // Draw all window & dormer grid cells belonging to this building
  for (const c of cells) {
    if (c.buildingIdx !== bldgIndex) continue;
    const cx = Math.round(c.x - cameraX);
    const cy = Math.round(c.y);
    if (cx + c.width < -16 || cx > V_WIDTH + 16) continue;

    const isDormer = c.row === 0;
    const flash = c.hitFlash > 0;

    if (isDormer) {
      outlinedRect(ctx, cx - 2, cy - 3, c.width + 4, c.height + 4, bldg.trimColor, '#0f1219');
      pRect(ctx, cx - 3, cy - 5, c.width + 6, 4, '#334155');
    } else {
      outlinedRect(ctx, cx - 2, cy - 2, c.width + 4, c.height + 4, bldg.trimColor, '#0f1219');
      pRect(ctx, cx - 3, cy + c.height + 1, c.width + 6, 3, '#64748b');
    }

    if (c.heat > 0) {
      // Burning window interior
      pRect(ctx, cx, cy, c.width, c.height, flash ? '#bae6fd' : '#450a0a');
      pRect(ctx, cx + 2, cy + 2, c.width - 4, c.height - 4, flash ? '#7dd3fc' : '#9a3412');
      const intensity = Math.max(0.3, c.heat / c.maxHeat);
      // Big leaping flames rising out of the window/dormer
      drawFireEffect(
        ctx,
        cx - 4,
        cy - Math.round(14 * intensity),
        c.width + 8,
        c.height + Math.round(14 * intensity),
        intensity,
        time + c.col * 0.37 + c.row * 0.51,
        'WINDOW_2F'
      );
    } else if (c.charred) {
      // Soot-stained extinguished window (matching Dräger extinguished windows!)
      pRect(ctx, cx, cy, c.width, c.height, '#18181b');
      pRect(ctx, cx + 2, cy + 2, c.width - 4, c.height - 4, '#27272a');
      pRect(ctx, cx + Math.floor(c.width / 2) - 1, cy, 2, c.height, '#09090b');
      pRect(ctx, cx, cy + Math.floor(c.height / 2) - 1, c.width, 2, '#09090b');
      // Soot smudge above window sill/lintel
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(cx - 2, cy - 7, c.width + 4, 6);
    } else {
      // Intact clean multi-pane window
      pRect(ctx, cx, cy, c.width, c.height, '#1e3a5f');
      pRect(ctx, cx + 2, cy + 2, Math.floor(c.width / 2) - 3, Math.floor(c.height / 2) - 3, '#60a5fa');
      pRect(ctx, cx + Math.floor(c.width / 2) + 1, cy + 2, Math.floor(c.width / 2) - 3, Math.floor(c.height / 2) - 3, '#3b82f6');
      pRect(ctx, cx + Math.floor(c.width / 2) - 1, cy, 2, c.height, bldg.trimColor);
      pRect(ctx, cx, cy + Math.floor(c.height / 2) - 1, c.width, 2, bldg.trimColor);
    }
  }
}

export function drawTelescopicLadderAndBackFirefighter(
  ctx: CanvasRenderingContext2D,
  opts: {
    screenX: number;
    ladderTopY: number;
    streetY: number;
    truckFacing: 1 | -1;
    animTime: number;
    spraying: boolean;
    aimOffsetX: number;
    invulnTimer: number;
  }
) {
  const sx = Math.round(opts.screenX);
  const topY = Math.round(opts.ladderTopY);
  const roadY = 327; // Tire contact line on asphalt avenue

  // --- REAL 16-BIT FIRE LADDER TRUCK (🚒 STYLE) ---
  ctx.save();
  ctx.translate(sx, roadY);
  ctx.scale(opts.truckFacing, 1);

  // Soft truck under-chassis shadow
  ctx.fillStyle = 'rgba(8, 10, 16, 0.48)';
  ctx.fillRect(-74, -4, 154, 7);

  // Outrigger stabilizer jacks planted down when stationary/operating
  outlinedRect(ctx, -64, -14, 5, 13, '#64748b', '#0f1219');
  pRect(ctx, -66, -3, 9, 3, '#facc15');
  outlinedRect(ctx, 26, -14, 5, 13, '#64748b', '#0f1219');
  pRect(ctx, 24, -3, 9, 3, '#facc15');

  // Rear Equipment & Pump Body (-72 to +22, height 34px above tires)
  outlinedRect(ctx, -72, -38, 94, 30, '#dc2626', '#0f1219');
  pRect(ctx, -70, -36, 90, 4, '#f87171'); // Top roof highlight
  pRect(ctx, -72, -16, 94, 3, '#facc15'); // Yellow reflective stripe
  pRect(ctx, -70, -11, 90, 3, '#991b1b'); // Lower skirt shadow

  // 3 Silver Aluminum Roll-Up Compartment Shutters (cortinas)
  for (let s = 0; s < 3; s++) {
    const rx = -66 + s * 22;
    outlinedRect(ctx, rx, -32, 18, 15, '#cbd5e1', '#0f1219');
    for (let sl = -30; sl <= -20; sl += 3) {
      pRect(ctx, rx + 1, sl, 16, 1, '#64748b');
    }
    pRect(ctx, rx + 5, -20, 8, 2, '#475569');
  }
  // Pump control panel with gauges
  outlinedRect(ctx, 2, -32, 16, 15, '#334155', '#0f1219');
  pRect(ctx, 4, -30, 4, 4, '#f8fafc');
  pRect(ctx, 10, -30, 4, 4, '#7dd3fc');
  pRect(ctx, 5, -23, 10, 4, '#94a3b8');
  // Rear chrome bumper & tail lamp
  outlinedRect(ctx, -76, -13, 5, 6, '#e2e8f0', '#0f1219');
  pRect(ctx, -73, -24, 3, 5, '#fb923c');

  // Forward Flat-Nose Fire Truck Cab (+22 to +76, taller cab silhouette)
  outlinedRect(ctx, 22, -46, 53, 38, '#dc2626', '#0f1219');
  pRect(ctx, 24, -44, 49, 4, '#f87171');
  pRect(ctx, 22, -16, 53, 3, '#facc15');
  // Panoramic front windshield + cab side window
  outlinedRect(ctx, 54, -42, 19, 17, '#1e3a5f', '#0f1219');
  pRect(ctx, 56, -40, 15, 13, '#38bdf8');
  pRect(ctx, 58, -39, 4, 10, '#e0f2fe');
  outlinedRect(ctx, 30, -42, 18, 15, '#1e3a5f', '#0f1219');
  pRect(ctx, 32, -40, 14, 11, '#60a5fa');
  // Cab door seam, handle & EDB white-gold emblem
  pRect(ctx, 28, -24, 22, 14, '#b91c1c');
  pRect(ctx, 45, -22, 4, 2, '#e2e8f0');
  pRect(ctx, 34, -22, 8, 5, '#fef08a');
  // Side mirror
  outlinedRect(ctx, 51, -39, 3, 9, '#1e293b', '#0f1219');
  // Chrome front grille, bumper & glowing headlight
  outlinedRect(ctx, 73, -23, 4, 10, '#cbd5e1', '#0f1219');
  pRect(ctx, 74, -21, 2, 2, '#1e293b');
  pRect(ctx, 74, -17, 2, 2, '#1e293b');
  outlinedRect(ctx, 73, -13, 7, 6, '#e2e8f0', '#0f1219');
  outlinedRect(ctx, 72, -28, 4, 5, '#fef08a', '#0f1219');

  // Flashing Red & Blue Roof Beacon Lightbar (Baliza)
  const flashPhase = Math.floor(opts.animTime * 10) % 2 === 0;
  outlinedRect(ctx, 42, -52, 22, 6, '#1e293b', '#0f1219');
  pRect(ctx, 43, -51, 9, 4, flashPhase ? '#ef4444' : '#7f1d1d');
  pRect(ctx, 54, -51, 9, 4, flashPhase ? '#1d4ed8' : '#38bdf8');
  if (flashPhase) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.fillRect(39, -56, 16, 10);
  } else {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(51, -56, 16, 10);
  }

  // Heavy Tires & Wheel Arches (Rear axle at -46, Front axle at +52)
  for (const wx of [-46, 52]) {
    pRect(ctx, wx - 11, -14, 22, 9, '#0f172a'); // wheel well cutout
    outlinedRect(ctx, wx - 9, -12, 18, 14, '#111827', '#0f1219');
    pRect(ctx, wx - 7, -10, 14, 10, '#1f2937');
    outlinedRect(ctx, wx - 4, -8, 8, 6, '#cbd5e1', '#0f1219');
    pRect(ctx, wx - 2, -6, 4, 2, '#475569');
  }

  // Hydraulic Turntable Pedestal centered right at sx (x=0 in truck local space!)
  outlinedRect(ctx, -18, -44, 36, 7, '#475569', '#0f1219');
  pRect(ctx, -16, -43, 32, 2, '#94a3b8');
  outlinedRect(ctx, -12, -50, 24, 6, '#64748b', '#0f1219');

  ctx.restore();

  // --- TELESCOPIC METAL LADDER MAST ---
  const mastBaseY = roadY - 48;
  const midY = Math.round((topY + mastBaseY) * 0.52);
  // Lower outer section rails (slightly wider)
  if (mastBaseY > topY + 6) {
    outlinedRect(ctx, sx - 15, Math.min(midY, mastBaseY), 4, Math.max(4, mastBaseY - Math.min(midY, mastBaseY)), '#94a3b8', '#0f1219');
    outlinedRect(ctx, sx + 11, Math.min(midY, mastBaseY), 4, Math.max(4, mastBaseY - Math.min(midY, mastBaseY)), '#94a3b8', '#0f1219');
  }
  // Upper telescoping inner section rails (from topY down to turntable)
  outlinedRect(ctx, sx - 12, topY - 4, 4, Math.max(8, mastBaseY - topY + 4), '#cbd5e1', '#0f1219');
  outlinedRect(ctx, sx + 8, topY - 4, 4, Math.max(8, mastBaseY - topY + 4), '#cbd5e1', '#0f1219');

  // Horizontal ladder rungs
  for (let ry = mastBaseY - 4; ry >= topY + 2; ry -= 10) {
    const rw = ry > midY ? 24 : 18;
    const rx = sx - Math.floor(rw / 2);
    pRect(ctx, rx, ry, rw, 3, '#0f1219');
    pRect(ctx, rx, ry + 1, rw, 2, ry > midY ? '#94a3b8' : '#e2e8f0');
  }

  // Supply hose snaking cleanly up the center of the ladder!
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f1219';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(sx - 2, mastBaseY);
  for (let hy = mastBaseY - 12; hy >= topY - 22; hy -= 16) {
    const wave = Math.sin(hy * 0.08 + opts.animTime * (opts.spraying ? 9 : 0)) * 2.5;
    ctx.lineTo(sx - 3 + wave, hy);
  }
  ctx.stroke();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top aerial basket / platform floor
  outlinedRect(ctx, sx - 17, topY - 2, 34, 5, '#475569', '#0f1219');
  pRect(ctx, sx - 16, topY - 1, 32, 2, '#94a3b8');

  // --- BACK-VIEW EDB FIREFIGHTER STANDING ON LADDER ---
  if (!(opts.invulnTimer > 0 && Math.floor(opts.invulnTimer * 18) % 2 === 0)) {
    const sway = Math.round(Math.sin(opts.animTime * 4) * 0.5);
    const fx = sx + sway;
    const fy = topY - 1;

    // Legs & heavy boots planted on platform
    outlinedRect(ctx, fx - 8, fy - 18, 7, 15, '#1e293b', '#0f1219');
    outlinedRect(ctx, fx + 1, fy - 18, 7, 15, '#1e293b', '#0f1219');
    pRect(ctx, fx - 8, fy - 8, 7, 3, '#facc15');
    pRect(ctx, fx + 1, fy - 8, 7, 3, '#facc15');
    outlinedRect(ctx, fx - 9, fy - 4, 8, 4, '#0f172a', '#0f1219');
    outlinedRect(ctx, fx + 1, fy - 4, 8, 4, '#0f172a', '#0f1219');

    // Back-view turnout coat (navy/black with bright yellow stripes)
    outlinedRect(ctx, fx - 10, fy - 40, 20, 23, '#1e293b', '#0f1219');
    pRect(ctx, fx - 10, fy - 35, 20, 4, '#facc15');
    pRect(ctx, fx - 10, fy - 24, 20, 3, '#eab308');

    // Left arm bracing hose at hip, Right arm raised high holding pitón over shoulder!
    outlinedRect(ctx, fx - 13, fy - 37, 4, 14, '#1e293b', '#0f1219');
    pRect(ctx, fx - 13, fy - 32, 4, 3, '#facc15');
    outlinedRect(ctx, fx + 9, fy - 47, 5, 16, '#1e293b', '#0f1219');
    pRect(ctx, fx + 9, fy - 43, 5, 3, '#facc15');
    outlinedRect(ctx, fx + 9, fy - 51, 5, 5, '#9a632e', '#0f1219'); // Gloved hand holding pitón

    // Hose curving cleanly up over right shoulder to nozzle
    ctx.strokeStyle = '#0f1219';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx - 2, fy - 22);
    ctx.quadraticCurveTo(fx + 10, fy - 30, fx + 11, fy - 47);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Bright yellow SCBA (ERA) air cylinder on back
    outlinedRect(ctx, fx - 5, fy - 41, 10, 20, '#eab308', '#0f1219');
    pRect(ctx, fx - 3, fy - 39, 3, 16, '#fef08a');
    pRect(ctx, fx - 5, fy - 30, 10, 2, '#0f172a');
    outlinedRect(ctx, fx - 3, fy - 44, 6, 3, '#94a3b8', '#0f1219');

    // Tan neck shroud + helmet viewed from behind
    outlinedRect(ctx, fx - 8, fy - 51, 16, 10, '#b88346', '#0f1219');
    outlinedRect(ctx, fx - 9, fy - 58, 18, 9, '#141720', '#0f1219');
    pRect(ctx, fx - 11, fy - 51, 22, 3, '#0f1219');
    pRect(ctx, fx - 3, fy - 60, 6, 3, '#facc15');

    // Silver pitón / nozzle clearly raised at shoulder/head height pointing UP at the row above head
    outlinedRect(ctx, fx + 9, fy - 57, 5, 9, '#cbd5e1', '#0f1219');
    pRect(ctx, fx + 10, fy - 59, 3, 3, '#f8fafc');
  }

  // Front basket safety handrail bar over legs
  outlinedRect(ctx, sx - 16, topY - 22, 32, 3, '#cbd5e1', '#0f1219');
  pRect(ctx, sx - 16, topY - 22, 3, 21, '#64748b');
  pRect(ctx, sx + 13, topY - 22, 3, 21, '#64748b');
}

export function drawLadderWaterJet(
  ctx: CanvasRenderingContext2D,
  nozzleX: number,
  nozzleY: number,
  impactX: number,
  impactY: number,
  spraying: boolean,
  time: number
) {
  if (!spraying) {
    // Precision targeting reticle on the row right above the firefighter's head
    const pulse = Math.sin(time * 7) * 1.5;
    const rx = Math.round(impactX);
    const ry = Math.round(impactY);
    const r = Math.round(12 + pulse);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx - r, ry - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.fillRect(rx - 2, ry - 2, 4, 4);
    return;
  }

  // Sweeping high-pressure water arc rising unmistakably from shoulder nozzle up into the row above head
  const ctrlX = nozzleX + 12;
  const ctrlY = Math.min(nozzleY, impactY) - 18 + Math.sin(time * 38) * 2.5;

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.85)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(nozzleX, nozzleY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, impactX, impactY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Animated pressurized water pulses racing up the stream
  for (let i = 0; i < 4; i++) {
    const t = ((time * 4.5 + i * 0.25) % 1);
    const omt = 1 - t;
    const px = omt * omt * nozzleX + 2 * omt * t * ctrlX + t * t * impactX;
    const py = omt * omt * nozzleY + 2 * omt * t * ctrlY + t * t * impactY;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(px - 2), Math.round(py - 2), 4, 4);
  }

  // Big white/cyan foam splash burst on target window
  const splashR = 13 + Math.sin(time * 42) * 3;
  ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
  ctx.beginPath();
  ctx.arc(impactX, impactY, splashR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(impactX, impactY, splashR * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawLadderMonitoringRadar(
  ctx: CanvasRenderingContext2D,
  buildings: LadderBuildingDef[],
  cells: LadderCell[],
  cameraX: number,
  worldWidth: number,
  time: number
) {
  const panelW = 196;
  const panelH = 31;
  const px = Math.round(V_WIDTH / 2 - panelW / 2);
  const py = V_HEIGHT - panelH - 2;

  outlinedRect(ctx, px, py, panelW, panelH, '#0f172a', '#020617');
  pRect(ctx, px + 1, py + 1, panelW - 2, 1, '#334155');
  ctx.font = 'bold 6px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.fillText('MONITOR DE FOCOS', px + panelW / 2, py + 7);
  ctx.textAlign = 'left';

  const mapX = px + 6;
  const mapY = py + 9;
  const mapW = panelW - 12;
  const mapH = panelH - 12;
  pRect(ctx, mapX, mapY, mapW, mapH, '#1e293b');

  // Building silhouettes in miniature radar
  for (const b of buildings) {
    const bx = mapX + Math.round((b.x / worldWidth) * mapW);
    const bw = Math.max(4, Math.round((b.width / worldWidth) * mapW));
    pRect(ctx, bx, mapY + 2, bw, mapH - 3, '#334155');
    pRect(ctx, bx, mapY + 1, bw, 2, '#475569');
  }

  // Individual window heat blips (Dräger Brandherd-Überwachung style!)
  const blink = Math.floor(time * 8) % 2 === 0;
  for (const c of cells) {
    const cx = mapX + Math.round(((c.x + c.width * 0.5) / worldWidth) * mapW) - 1;
    const cy = mapY + 2 + c.row * 3;
    if (c.heat > 0) {
      ctx.fillStyle = c.heat >= 70 ? (blink ? '#facc15' : '#ef4444') : '#f97316';
      ctx.fillRect(cx, cy, 3, 2);
    } else if (c.charred) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(cx, cy, 2, 2);
    }
  }

  // Yellow camera viewport indicator box
  const viewX = mapX + Math.round((cameraX / worldWidth) * mapW);
  const viewW = Math.max(12, Math.round((V_WIDTH / worldWidth) * mapW));
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(viewX, mapY, viewW, mapH);
}

// ============================================================================
// PORT OF VALPARAISO HAZMAT SPRITES (Ships, Cranes, Containers, Leaks, Spills, Overpack)
// ============================================================================

export function drawPortStructure(
  ctx: CanvasRenderingContext2D,
  ps: PortStructure,
  cameraX: number,
  time: number
) {
  const sx = Math.round(ps.x - cameraX);
  if (sx + ps.width < -60 || sx > V_WIDTH + 60) return;

  if (ps.kind === 'CARGO_SHIP') {
    const dockY = 272;
    const w = ps.width;
    const hullCol = ps.colors[0] ?? '#1e293b';
    // Red waterline & dark cargo ship hull docked behind pier curb
    pRect(ctx, sx + 8, dockY - 12, w - 16, 12, '#7f1d1d');
    outlinedRect(ctx, sx + 4, dockY - 56, w - 8, 44, hullCol, '#0f1219');
    pRect(ctx, sx + 12, dockY - 48, w - 24, 3, '#e2e8f0');

    // White multi-story bridge superstructure at stern/left
    const brW = 54;
    outlinedRect(ctx, sx + 18, dockY - 118, brW, 62, '#f8fafc', '#0f1219');
    pRect(ctx, sx + 16, dockY - 122, brW + 8, 6, '#e2e8f0'); // bridge wing
    pRect(ctx, sx + 22, dockY - 114, brW - 8, 7, '#0f172a'); // bridge windows
    pRect(ctx, sx + 26, dockY - 96, 14, 5, '#38bdf8');
    pRect(ctx, sx + 44, dockY - 96, 14, 5, '#38bdf8');
    // Smokestack funnel & radar mast
    outlinedRect(ctx, sx + 26, dockY - 144, 16, 22, '#dc2626', '#0f1219');
    pRect(ctx, sx + 26, dockY - 146, 16, 4, '#0f172a');
    pRect(ctx, sx + 54, dockY - 148, 2, 26, '#94a3b8');

    // Deck containers loaded on the cargo ship
    const cColors = ['#0284c7', '#ea580c', '#15803d', '#ca8a04', '#b91c1c'];
    let cx = sx + brW + 26;
    let idx = 0;
    while (cx + 42 < sx + w - 14) {
      const col1 = cColors[idx % cColors.length];
      const col2 = cColors[(idx + 2) % cColors.length];
      outlinedRect(ctx, cx, dockY - 82, 40, 26, col1, '#0f1219');
      outlinedRect(ctx, cx, dockY - 108, 40, 26, col2, '#0f1219');
      cx += 42;
      idx++;
    }
    return;
  }

  if (ps.kind === 'GANTRY_CRANE') {
    const baseY = SIDEWALK_Y;
    const w = ps.width;
    const craneCol = ps.colors[0] ?? '#dc2626';
    const craneShade = shadeHex(craneCol, 0.72);
    // Steel bogie trucks riding on crane rails
    outlinedRect(ctx, sx + 4, baseY - 14, 24, 14, '#1e293b', '#0f1219');
    outlinedRect(ctx, sx + w - 28, baseY - 14, 24, 14, '#1e293b', '#0f1219');
    // Tall portal legs
    outlinedRect(ctx, sx + 10, 56, 12, baseY - 70, craneCol, '#0f1219');
    outlinedRect(ctx, sx + w - 22, 56, 12, baseY - 70, craneCol, '#0f1219');
    pRect(ctx, sx + 18, 56, 4, baseY - 70, craneShade);
    pRect(ctx, sx + w - 14, 56, 4, baseY - 70, craneShade);
    // Electrical control cabinet on crane bogie base
    outlinedRect(ctx, sx + 12, baseY - 38, 22, 24, '#f59e0b', '#0f1219');
    pRect(ctx, sx + 15, baseY - 34, 7, 14, '#1e293b');
    pRect(ctx, sx + 25, baseY - 32, 6, 4, '#ef4444');
    // Cross-beam tie bar & machinery housing
    outlinedRect(ctx, sx + 10, 142, w - 20, 10, craneCol, '#0f1219');
    outlinedRect(ctx, sx + 18, 120, 26, 22, '#cbd5e1', '#0f1219');
    pRect(ctx, sx + 22, 124, 10, 8, '#38bdf8');
    // Elevated boom girder & cantilever overhang
    outlinedRect(ctx, sx - 24, 52, w + 48, 12, craneCol, '#0f1219');
    pRect(ctx, sx - 20, 54, w + 40, 3, shadeHex(craneCol, 1.15));
    // Upper A-frame apex & stay cables
    outlinedRect(ctx, sx + Math.round(w / 2) - 8, 22, 16, 30, craneCol, '#0f1219');
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + Math.round(w / 2), 24);
    ctx.lineTo(sx - 20, 52);
    ctx.moveTo(sx + Math.round(w / 2), 24);
    ctx.lineTo(sx + w + 20, 52);
    ctx.stroke();

    // Suspended trolley, spreader & lifted cargo container oscillating gently
    const trolleyX = sx + Math.round(w * 0.56 + Math.sin(time * 0.8 + ps.x) * 10);
    outlinedRect(ctx, trolleyX - 10, 64, 20, 10, '#facc15', '#0f1219');
    pRect(ctx, trolleyX - 6, 74, 2, 46, '#cbd5e1');
    pRect(ctx, trolleyX + 4, 74, 2, 46, '#cbd5e1');
    outlinedRect(ctx, trolleyX - 20, 120, 40, 6, '#f59e0b', '#0f1219');
    outlinedRect(ctx, trolleyX - 24, 126, 48, 30, '#0284c7', '#0f1219');
    pRect(ctx, trolleyX - 18, 130, 3, 22, '#0369a1');
    pRect(ctx, trolleyX - 6, 130, 3, 22, '#0369a1');
    pRect(ctx, trolleyX + 6, 130, 3, 22, '#0369a1');
    pRect(ctx, trolleyX + 16, 130, 3, 22, '#0369a1');
    return;
  }

  // CONTAINER_STACK (1 or 2 high ISO containers grounded on pier apron)
  const tiers = ps.tiers ?? 1;
  const cH = 58;
  const drawOneContainer = (cx: number, cy: number, cw: number, col: string, placard?: string) => {
    const dark = shadeHex(col, 0.72);
    const light = shadeHex(col, 1.14);
    outlinedRect(ctx, cx, cy, cw, cH, col, '#0f1219');
    pRect(ctx, cx + 2, cy + 2, cw - 4, 4, light);
    pRect(ctx, cx + 2, cy + cH - 6, cw - 4, 4, dark);
    // Corrugated steel vertical ribs
    for (let rx = cx + 10; rx < cx + cw - 10; rx += 8) {
      pRect(ctx, rx, cy + 7, 3, cH - 14, dark);
      pRect(ctx, rx + 3, cy + 7, 1, cH - 14, 'rgba(255,255,255,0.14)');
    }
    // Corner castings & cargo doors
    pRect(ctx, cx + 1, cy + 1, 6, 6, '#334155');
    pRect(ctx, cx + cw - 7, cy + 1, 6, 6, '#334155');
    pRect(ctx, cx + 1, cy + cH - 7, 6, 6, '#334155');
    pRect(ctx, cx + cw - 7, cy + cH - 7, 6, 6, '#334155');

    // HAZMAT / ONU diamond placard when flagged
    if (placard) {
      const px = cx + Math.round(cw * 0.5);
      const py = cy + Math.round(cH * 0.5);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      outlinedRect(ctx, -10, -10, 20, 20, '#f97316', '#0f1219');
      ctx.restore();
      pRect(ctx, px - 9, py - 5, 18, 10, '#ffffff');
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(placard, px, py + 2);
      ctx.textAlign = 'left';
    }
  };

  drawOneContainer(sx, SIDEWALK_Y - cH, ps.width, ps.colors[0] ?? '#0284c7', ps.placard);
  if (tiers === 2) {
    drawOneContainer(
      sx + 4,
      SIDEWALK_Y - cH * 2,
      ps.width - 8,
      ps.colors[1] ?? '#ea580c',
      ps.placard
    );
  }
}

export function drawHazmatLeak(
  ctx: CanvasRenderingContext2D,
  leak: HazmatLeak,
  cameraX: number,
  time: number
) {
  const sx = Math.round(leak.x - cameraX);
  const sy = Math.round(leak.y);
  if (sx < -90 || sx > V_WIDTH + 90) return;

  const dir = leak.direction;
  const flash = leak.hitFlash > 0;

  // Valve flange jutting from container/pipe
  outlinedRect(ctx, sx - 6, sy - 7, 12, 14, flash ? '#ffffff' : '#64748b', '#0f1219');
  outlinedRect(ctx, sx + (dir > 0 ? 4 : -12), sy - 4, 8, 8, '#334155', '#0f1219');

  if (leak.sealed) {
    // Black conical rubber plug hammered tightly into leak pipe!
    const plugX = sx + (dir > 0 ? 10 : -18);
    outlinedRect(ctx, plugX, sy - 6, 8, 12, '#111827', '#0f1219');
    pRect(ctx, plugX + 2, sy - 4, 4, 3, '#374151');
    return;
  }

  // Partially hammered plug visual if hit at least once
  if (leak.hitsRemaining < leak.maxHits) {
    const plugX = sx + (dir > 0 ? 11 : -17);
    outlinedRect(ctx, plugX, sy - 4, 6, 8, '#1f2937', '#0f1219');
  }

  const pulse = Math.sin(time * 18 + leak.x);

  if (leak.kind === 'LIQUID_LEAK') {
    // Arcing toxic chemical stream spraying onto apron
    ctx.strokeStyle = leak.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx + dir * 10, sy);
    ctx.quadraticCurveTo(sx + dir * 24, sy + 2 + pulse * 2, sx + dir * 34, GROUND_Y - 2);
    ctx.stroke();
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Small splash puddle at leak foot
    pRect(ctx, sx + dir * 22, GROUND_Y - 4, 24, 5, leak.color);
    pRect(ctx, sx + dir * 26 + Math.round(pulse * 4), GROUND_Y - 7, 3, 3, '#fef9c3');
  } else {
    // Pressurized toxic gas cloud billowing out (shrinks if misted by water!)
    const suppressed = leak.vaporSuppressedTimer > 0;
    const scale = suppressed ? 0.52 : 1;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const t = ((time * 1.8 + i * 0.25) % 1);
      const px = sx + dir * (10 + t * 44 * scale);
      const py = sy - t * 24 * scale + Math.sin(time * 9 + i) * 4;
      const rad = (7 + t * 13) * scale;
      ctx.fillStyle = suppressed ? 'rgba(186, 230, 253, 0.55)' : `${leak.color}88`;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Remaining rubber-mallet hit bar + clear tool badge
  const pct = Math.max(0, leak.hitsRemaining / leak.maxHits);
  pRect(ctx, sx - 16, sy - 22, 32, 5, '#0f1219');
  pRect(ctx, sx - 15, sy - 21, Math.round(30 * pct), 3, '#facc15');
  drawSpeechBubble(
    ctx,
    sx + dir * 12,
    sy - 42,
    leak.kind === 'GAS_LEAK' ? `GAS ONU ${leak.placardCode}` : `FUGA ONU ${leak.placardCode}`
  );
}

export function drawPortWorker(
  ctx: CanvasRenderingContext2D,
  w: PortWorker,
  cameraX: number,
  time: number
) {
  if (w.state === 'GONE') return;
  const sx = Math.round(w.x - cameraX);
  const sy = Math.round(w.y);
  if (sx < -56 || sx > V_WIDTH + 56) return;

  const contaminated = w.state === 'CONTAMINATED';
  const flash = w.hitFlash > 0;

  ctx.save();
  ctx.translate(sx, sy);

  // Soft pier shadow
  ctx.fillStyle = 'rgba(10, 12, 18, 0.36)';
  ctx.fillRect(-12, -2, 24, 4);

  // Toxic puddle/hazard aura beneath contaminated worker
  if (contaminated) {
    const pulse = Math.floor(time * 8 + w.x) % 2 === 0;
    ctx.fillStyle = `${w.contaminationColor}55`;
    ctx.fillRect(-15, -4, 30, 5);
    if (pulse) {
      pRect(ctx, -11, -6, 3, 3, w.contaminationColor);
      pRect(ctx, 9, -7, 3, 3, w.contaminationColor);
    }
  }

  ctx.save();
  ctx.scale(w.facing, 1);

  const freq = contaminated ? 6 : 11;
  const stride = Math.sin(w.animTime * freq) * (contaminated ? 2.5 : 4.5);
  const hunch = contaminated ? 2 : 0;

  const SUIT_ORANGE = flash ? '#ffffff' : '#f97316';
  const SUIT_SHADE = flash ? '#e2e8f0' : '#c2410c';
  const STRIPE = flash ? '#ffffff' : '#fef08a';

  // Orange safety work trousers & heavy boots
  outlinedRect(ctx, -7 + stride, -19, 6, 15, SUIT_SHADE, '#0f1219');
  outlinedRect(ctx, 1 - stride, -19, 6, 15, SUIT_ORANGE, '#0f1219');
  pRect(ctx, -7 + stride, -10, 6, 2, STRIPE);
  pRect(ctx, 1 - stride, -10, 6, 2, STRIPE);
  outlinedRect(ctx, -8 + stride, -5, 8, 5, '#1e293b', '#0f1219');
  outlinedRect(ctx, 1 - stride, -5, 8, 5, '#1e293b', '#0f1219');

  // Orange high-visibility port work jacket & reflective bands
  outlinedRect(ctx, -9 + hunch, -40, 18, 22, SUIT_ORANGE, '#0f1219');
  pRect(ctx, -9 + hunch, -40, 5, 22, SUIT_SHADE);
  pRect(ctx, -9 + hunch, -28, 18, 3, STRIPE);
  pRect(ctx, -5 + hunch, -39, 3, 12, STRIPE);
  pRect(ctx, 3 + hunch, -39, 3, 12, STRIPE);

  // Chemical contamination splashes on suit when contaminated
  if (contaminated && !flash) {
    pRect(ctx, -4 + hunch, -36, 5, 5, w.contaminationColor);
    pRect(ctx, 2 + hunch, -23, 6, 4, w.contaminationColor);
    pRect(ctx, -6, -15, 4, 4, w.contaminationColor);
  }

  // Head + face expression
  outlinedRect(ctx, -6 + hunch, -53, 13, 13, flash ? '#ffffff' : '#fdba74', '#0f1219');
  if (contaminated) {
    // Distressed / squinting face + green/chemical stain on cheek
    pRect(ctx, 1 + hunch, -48, 3, 2, '#0f1219');
    pRect(ctx, 0 + hunch, -44, 5, 2, '#7f1d1d');
    if (!flash) {
      pRect(ctx, -3 + hunch, -46, 3, 3, w.contaminationColor);
    }
  } else {
    // Relieved smiling port worker
    pRect(ctx, 2 + hunch, -48, 2, 2, '#0f1219');
    pRect(ctx, 1 + hunch, -44, 4, 2, '#7c2d12');
  }

  // White Port Safety Hard Hat (Casco Blanco)
  outlinedRect(ctx, -8 + hunch, -59, 17, 7, '#f8fafc', '#0f1219');
  pRect(ctx, -6 + hunch, -61, 12, 3, '#ffffff');
  pRect(ctx, -8 + hunch, -54, 19, 2, '#cbd5e1'); // front brim visor

  // Arms: clutching torso/reaching out when contaminated, relaxed/waving when clean
  if (contaminated) {
    const tremble = Math.round(Math.sin(time * 12 + w.x) * 1.5);
    outlinedRect(ctx, 4 + hunch, -36 + tremble, 10, 6, SUIT_ORANGE, '#0f1219');
    outlinedRect(ctx, 12 + hunch, -36 + tremble, 4, 5, '#fdba74', '#0f1219');
  } else {
    outlinedRect(ctx, 3, -36, 5, 13, SUIT_ORANGE, '#0f1219');
    outlinedRect(ctx, 3, -24, 4, 4, '#fdba74', '#0f1219');
  }

  ctx.restore();

  // Decontamination progress meter above head while being sprayed
  if (contaminated && w.deconProgress > 0) {
    const pct = Math.min(1, w.deconProgress / Math.max(0.1, w.maxDecon));
    pRect(ctx, -16, -68, 32, 5, '#0f1219');
    pRect(ctx, -15, -67, Math.round(30 * pct), 3, '#34d399');
  }

  if (contaminated) {
    if (Math.sin(time * 2.4 + w.x * 0.02) > -0.15) {
      drawSpeechBubble(ctx, 0, -84, w.calloutText);
    }
  } else if (w.speechTimer > 0) {
    drawSpeechBubble(ctx, 0, -84, w.calloutText);
  }

  ctx.restore();
}

export function drawCrashVehicle(
  ctx: CanvasRenderingContext2D,
  v: CrashVehicle,
  cameraX: number,
  time: number,
  isBurning: boolean
) {
  const sx = Math.round(v.x - cameraX);
  const sy = Math.round(v.y);
  if (sx + v.width < -60 || sx > V_WIDTH + 60) return;

  const flash = v.hitFlash > 0;
  const col = flash ? '#ffffff' : v.color;
  const darkCol = flash ? '#e2e8f0' : shadeHex(v.color, 0.72);
  const lightCol = flash ? '#ffffff' : shadeHex(v.color, 1.15);
  const wobble = v.needsStabilization && !v.stabilized ? Math.sin(time * 7 + v.x) * 0.025 : 0;

  ctx.save();
  ctx.translate(sx + Math.round(v.width / 2), sy);
  ctx.rotate(wobble);
  ctx.translate(-Math.round(v.width / 2), 0);

  // Soft asphalt contact shadow
  ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
  ctx.fillRect(4, -3, v.width - 8, 5);

  if (v.kind === 'SEDAN') {
    const w = v.width;
    // Lower chassis & bumpers
    outlinedRect(ctx, 2, -26, w - 4, 18, col, '#0f1219');
    pRect(ctx, 4, -24, w - 8, 4, lightCol);
    pRect(ctx, 4, -14, w - 8, 5, darkCol);
    // Crumpled front hood & smoke-stained fender
    pRect(ctx, w - 20, -28, 16, 6, darkCol);
    outlinedRect(ctx, w - 4, -16, 5, 6, '#334155', '#0f1219');
    outlinedRect(ctx, -1, -16, 5, 6, '#334155', '#0f1219');
    // Roof & shattered windshield / rear glass
    outlinedRect(ctx, 18, -42, w - 44, 17, col, '#0f1219');
    pRect(ctx, 21, -39, 14, 12, '#38bdf8');
    pRect(ctx, 39, -39, 16, 12, v.victimRescued ? '#0f172a' : '#1e3a5f');
    if (v.victimRescued) {
      // Door pried wide open!
      outlinedRect(ctx, 36, -34, 18, 22, darkCol, '#0f1219');
      pRect(ctx, 38, -32, 14, 10, '#0f172a');
    } else if (v.hasTrappedVictim) {
      // Trapped driver silhouette & waving hand inside window
      pRect(ctx, 43, -36, 7, 7, '#fdba74');
      pRect(ctx, 45, -34, 2, 2, '#0f1219');
    }
    // Wheels
    for (const wx of [14, w - 26]) {
      outlinedRect(ctx, wx, -12, 13, 12, '#111827', '#0f1219');
      pRect(ctx, wx + 3, -9, 7, 6, '#94a3b8');
    }
  } else if (v.kind === 'SUV_OVERTURNED') {
    const w = v.width;
    // Tipped SUV resting sideways on highway
    outlinedRect(ctx, 4, -46, w - 8, 40, col, '#0f1219');
    pRect(ctx, 6, -44, w - 12, 7, lightCol);
    pRect(ctx, 6, -15, w - 12, 8, darkCol);
    // Side/roof windows oriented sideways
    outlinedRect(ctx, 14, -40, 22, 24, v.victimRescued ? '#0f172a' : '#1e3a5f', '#0f1219');
    outlinedRect(ctx, 42, -40, 24, 24, '#38bdf8', '#0f1219');
    pRect(ctx, 45, -36, 6, 16, '#bae6fd');
    if (v.hasTrappedVictim && !v.victimRescued) {
      pRect(ctx, 20, -32, 9, 9, '#fdba74');
      pRect(ctx, 23, -29, 2, 2, '#0f1219');
    }
    // Exposed side-facing tires + underbody axle
    outlinedRect(ctx, 16, -54, 14, 9, '#111827', '#0f1219');
    outlinedRect(ctx, w - 30, -54, 14, 9, '#111827', '#0f1219');
    pRect(ctx, 20, -52, 6, 4, '#64748b');
    pRect(ctx, w - 26, -52, 6, 4, '#64748b');
  } else if (v.kind === 'VAN') {
    const w = v.width;
    // Tilted utility / delivery van
    outlinedRect(ctx, 3, -52, w - 6, 44, col, '#0f1219');
    pRect(ctx, 5, -50, w - 10, 6, lightCol);
    pRect(ctx, 5, -18, w - 10, 9, darkCol);
    // Red cargo stripe & cabin windshield
    pRect(ctx, 5, -30, w - 12, 4, '#ef4444');
    outlinedRect(ctx, w - 30, -47, 22, 18, '#38bdf8', '#0f1219');
    outlinedRect(ctx, 26, -45, 28, 22, v.victimRescued ? '#0f172a' : '#1e3a5f', '#0f1219');
    if (v.hasTrappedVictim && !v.victimRescued) {
      pRect(ctx, 36, -38, 8, 9, '#fdba74');
      pRect(ctx, 39, -35, 2, 2, '#0f1219');
    }
    for (const wx of [16, w - 28]) {
      outlinedRect(ctx, wx, -13, 14, 13, '#111827', '#0f1219');
      pRect(ctx, wx + 4, -9, 6, 5, '#cbd5e1');
    }
  } else {
    // PASSENGER_BUS (Large Valparaíso Micro / Bus Porteño crashed diagonally)
    const w = v.width;
    outlinedRect(ctx, 4, -68, w - 8, 58, col, '#0f1219');
    pRect(ctx, 6, -66, w - 12, 7, lightCol);
    // Yellow Valparaíso transit stripe + destination header
    pRect(ctx, 6, -30, w - 12, 6, '#facc15');
    outlinedRect(ctx, w - 42, -62, 32, 10, '#0f172a', '#0f1219');
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 6px monospace';
    ctx.fillText('VALPO', w - 38, -55);
    // Row of passenger windows
    for (let wx = 14; wx < w - 36; wx += 26) {
      const isRescuePane = wx > 60 && wx < 100;
      outlinedRect(
        ctx,
        wx,
        -56,
        20,
        20,
        isRescuePane && v.victimRescued ? '#0f172a' : '#38bdf8',
        '#0f1219'
      );
      if (isRescuePane && v.hasTrappedVictim && !v.victimRescued) {
        pRect(ctx, wx + 6, -48, 8, 8, '#fdba74');
        pRect(ctx, wx + 9, -46, 2, 2, '#0f1219');
      } else if (!(isRescuePane && v.victimRescued)) {
        pRect(ctx, wx + 3, -53, 6, 12, '#bae6fd');
      }
    }
    // Dual heavy bus wheels
    for (const wx of [22, 42, w - 38]) {
      outlinedRect(ctx, wx, -15, 16, 15, '#111827', '#0f1219');
      pRect(ctx, wx + 4, -11, 8, 7, '#94a3b8');
    }
  }

  // Yellow stabilization wedges placed underneath chassis when stabilized / partially wedged
  if (v.needsStabilization && (v.stabilized || v.stabilizeHits < v.maxStabilizeHits)) {
    const wedges = v.stabilized ? 2 : 1;
    for (let i = 0; i < wedges; i++) {
      const wx = i === 0 ? 12 : v.width - 26;
      outlinedRect(ctx, wx, -8, 14, 8, '#facc15', '#0f1219');
      pRect(ctx, wx + 2, -6, 10, 2, '#fef08a');
    }
  }

  // Overheat explosion risk gauge when burning
  if (isBurning && v.heatTimer > v.maxHeatTimer * 0.32) {
    const ratio = Math.min(1, v.heatTimer / v.maxHeatTimer);
    const barW = 36;
    const bx = Math.round(v.width / 2 - barW / 2);
    pRect(ctx, bx - 1, -v.height - 16, barW + 2, 6, '#0f1219');
    pRect(ctx, bx, -v.height - 15, Math.round(barW * ratio), 4, ratio > 0.72 ? '#ef4444' : '#fb923c');
  }

  // Rescue prompt / progress bar above vehicle
  if (v.needsStabilization && !v.stabilized) {
    const done = v.maxStabilizeHits - v.stabilizeHits;
    const bx = Math.round(v.width / 2 - 18);
    pRect(ctx, bx, -v.height - 9, 36, 5, '#0f1219');
    pRect(ctx, bx + 1, -v.height - 8, Math.round((34 * done) / Math.max(1, v.maxStabilizeHits)), 3, '#facc15');
    if (Math.sin(time * 3 + v.x * 0.03) > -0.1) {
      drawSpeechBubble(ctx, Math.round(v.width / 2), -v.height - 26, '¡ESTABILIZAR! (2/S)');
    }
  } else if (v.hasTrappedVictim && !v.victimRescued) {
    const done = v.maxCutHits - v.cutHits;
    const bx = Math.round(v.width / 2 - 18);
    pRect(ctx, bx, -v.height - 9, 36, 5, '#0f1219');
    pRect(ctx, bx + 1, -v.height - 8, Math.round((34 * done) / Math.max(1, v.maxCutHits)), 3, '#38bdf8');
    if (Math.sin(time * 2.6 + v.x * 0.02) > -0.25) {
      drawSpeechBubble(ctx, Math.round(v.width / 2), -v.height - 26, v.calloutText);
    }
  }

  ctx.restore();
}

// ============================================================================
// GERSA UNDERWATER RESCUE RENDERING (Stage 1-9: Muelle Prat · GERSA)
// ============================================================================

export const GERSA_WATERLINE_Y = 76;
export const GERSA_SEABED_Y = 334;

let gersaMaskCanvas: HTMLCanvasElement | null = null;
let gersaMaskCtx: CanvasRenderingContext2D | null = null;

function getGersaMaskCtx(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!gersaMaskCanvas) {
    gersaMaskCanvas = document.createElement('canvas');
    gersaMaskCanvas.width = V_WIDTH;
    gersaMaskCanvas.height = V_HEIGHT;
    gersaMaskCtx = gersaMaskCanvas.getContext('2d');
  }
  if (!gersaMaskCtx) return null;
  return { canvas: gersaMaskCanvas, ctx: gersaMaskCtx };
}

function drawGersaZodiacStation(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  time: number,
  label: string
) {
  if (screenX < -90 || screenX > V_WIDTH + 90) return;
  const bob = Math.round(Math.sin(time * 2.5 + screenX * 0.02) * 1.5);
  const y = GERSA_WATERLINE_Y - 12 + bob;

  ctx.save();
  ctx.translate(Math.round(screenX), y);

  // Descending yellow guide line ("Cabo guía") into the murky water
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(14, 240);
  ctx.stroke();
  ctx.setLineDash([]);

  // Zodiac outboard motor at stern
  outlinedRect(ctx, -34, -2, 8, 12, '#334155', '#090b10');
  pRect(ctx, -33, -4, 6, 3, '#dc2626');

  // Red/orange GERSA inflatable hull tubes
  outlinedRect(ctx, -28, 3, 58, 11, '#ea580c', '#090b10');
  pRect(ctx, -25, 5, 52, 4, '#fb923c');
  pRect(ctx, -18, 10, 38, 4, '#1e293b');
  pRect(ctx, -8, 6, 22, 5, '#0f172a');
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GERSA', 4, 11);

  // Standby diver ("Buzo de respeto") sitting in boat watching lifeline
  outlinedRect(ctx, -14, -10, 10, 12, '#1e293b', '#090b10');
  outlinedRect(ctx, -13, -17, 8, 7, '#0f172a', '#090b10');
  pRect(ctx, -11, -15, 5, 3, '#38bdf8');
  pRect(ctx, -14, -6, 10, 2, '#facc15');

  // Mast + Bandera Alfa (Blue/White diving operations flag)
  pRect(ctx, 20, -24, 2, 27, '#e2e8f0');
  // White left half
  pRect(ctx, 22, -23, 7, 10, '#f8fafc');
  // Blue right swallowtail half
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(29, -23);
  ctx.lineTo(38, -23);
  ctx.lineTo(34, -18);
  ctx.lineTo(38, -13);
  ctx.lineTo(29, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 1;
  ctx.strokeRect(22, -23, 15, 10);

  // Air refill badge
  pRect(ctx, -24, -30, 46, 10, 'rgba(15, 23, 42, 0.86)');
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 7px monospace';
  ctx.fillText(label, -1, -22);

  ctx.restore();
}

export function drawGersaUnderwaterBackdrop(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  worldWidth: number,
  time: number
): void {
  // 1. Harbor sky & Valparaíso waterfront hills above waterline (y = 0..GERSA_WATERLINE_Y)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GERSA_WATERLINE_Y);
  skyGrad.addColorStop(0, '#0284c7');
  skyGrad.addColorStop(1, '#bae6fd');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, V_WIDTH, GERSA_WATERLINE_Y);

  // Parallax hills & colorful cerro houses behind Muelle Prat
  const hillShift = Math.round(cameraX * 0.15);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(0, GERSA_WATERLINE_Y);
  for (let x = -40; x <= V_WIDTH + 60; x += 65) {
    const h = 24 + Math.sin((x + hillShift) * 0.025) * 14;
    ctx.lineTo(x, GERSA_WATERLINE_Y - h);
  }
  ctx.lineTo(V_WIDTH, GERSA_WATERLINE_Y);
  ctx.closePath();
  ctx.fill();

  const houseCols = ['#dc2626', '#eab308', '#0284c7', '#16a34a', '#ea580c'];
  for (let wx = 40; wx < worldWidth; wx += 90) {
    const sx = Math.round(wx - cameraX * 0.35);
    if (sx < -30 || sx > V_WIDTH + 30) continue;
    const hCol = houseCols[Math.floor(wx / 90) % houseCols.length];
    pRect(ctx, sx, GERSA_WATERLINE_Y - 22, 16, 14, hCol);
    pRect(ctx, sx - 1, GERSA_WATERLINE_Y - 25, 18, 3, '#0f172a');
    pRect(ctx, sx + 3, GERSA_WATERLINE_Y - 18, 4, 4, '#fef08a');
  }

  // Harbor cranes & Muelle Prat wooden deck above water
  pRect(ctx, 0, GERSA_WATERLINE_Y - 8, V_WIDTH, 6, '#5c3a21');
  pRect(ctx, 0, GERSA_WATERLINE_Y - 9, V_WIDTH, 2, '#92400e');

  // 2. Deep Valparaíso murky underwater gradient (y = GERSA_WATERLINE_Y..V_HEIGHT)
  const waterGrad = ctx.createLinearGradient(0, GERSA_WATERLINE_Y, 0, V_HEIGHT);
  waterGrad.addColorStop(0, '#0e7490');
  waterGrad.addColorStop(0.28, '#0b4a66');
  waterGrad.addColorStop(0.7, '#062c43');
  waterGrad.addColorStop(1, '#031524');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, GERSA_WATERLINE_Y, V_WIDTH, V_HEIGHT - GERSA_WATERLINE_Y);

  // Subtle god-rays penetrating surface water
  for (let i = 0; i < 9; i++) {
    const rx = Math.round(((i * 310 - cameraX * 0.65) % (V_WIDTH + 180) + V_WIDTH + 180) % (V_WIDTH + 180) - 90);
    const sway = Math.sin(time * 0.9 + i) * 12;
    ctx.fillStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.beginPath();
    ctx.moveTo(rx, GERSA_WATERLINE_Y);
    ctx.lineTo(rx + 28, GERSA_WATERLINE_Y);
    ctx.lineTo(rx + 56 + sway, V_HEIGHT - 30);
    ctx.lineTo(rx + 14 + sway, V_HEIGHT - 30);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Muelle Prat submerged wooden pilings & concrete piers
  for (let px = 70; px < worldWidth; px += 220) {
    const sx = Math.round(px - cameraX);
    if (sx < -40 || sx > V_WIDTH + 40) continue;
    pRect(ctx, sx - 6, GERSA_WATERLINE_Y - 6, 12, GERSA_SEABED_Y - GERSA_WATERLINE_Y + 12, '#3b2414');
    pRect(ctx, sx - 3, GERSA_WATERLINE_Y - 6, 4, GERSA_SEABED_Y - GERSA_WATERLINE_Y + 12, '#57361e');
    // Barnacle/moss bands near waterline
    pRect(ctx, sx - 7, GERSA_WATERLINE_Y + 10, 14, 14, '#14532d');
    pRect(ctx, sx - 7, GERSA_SEABED_Y - 12, 14, 14, '#1e293b');
  }

  // 4. Sunken objects / scenery structures on seabed (Container at ~990, Fishing boat hull at ~1420)
  const contX = Math.round(980 - cameraX);
  if (contX > -170 && contX < V_WIDTH + 60) {
    ctx.save();
    ctx.translate(contX, GERSA_SEABED_Y - 56);
    ctx.rotate(0.08);
    outlinedRect(ctx, 0, 0, 130, 56, '#15803d', '#06131c');
    for (let rib = 8; rib < 122; rib += 14) {
      pRect(ctx, rib, 4, 5, 48, '#166534');
    }
    pRect(ctx, 14, 14, 38, 12, '#0f172a');
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('PUERTO', 18, 23);
    ctx.restore();
  }

  const boatX = Math.round(1400 - cameraX);
  if (boatX > -210 && boatX < V_WIDTH + 60) {
    ctx.save();
    ctx.translate(boatX, GERSA_SEABED_Y - 16);
    ctx.rotate(-0.09);
    // Sunken fishing boat hull ("Lancha hundida")
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(154, -22);
    ctx.lineTo(138, 16);
    ctx.lineTo(18, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(4, -15);
    ctx.lineTo(148, -19);
    ctx.lineTo(134, 13);
    ctx.lineTo(20, 13);
    ctx.closePath();
    ctx.fill();
    pRect(ctx, 14, -7, 120, 4, '#f8fafc');
    // Wheelhouse cabin
    outlinedRect(ctx, 42, -52, 54, 34, '#cbd5e1', '#090b10');
    pRect(ctx, 50, -44, 18, 14, '#082f49');
    pRect(ctx, 74, -44, 16, 14, '#082f49');
    pRect(ctx, 38, -56, 62, 5, '#dc2626');
    ctx.restore();
  }

  // 5. Harbor seabed sand, rocks, tires, empty beer bottles, trash & swaying kelp
  pRect(ctx, 0, GERSA_SEABED_Y, V_WIDTH, V_HEIGHT - GERSA_SEABED_Y, '#0f232c');
  pRect(ctx, 0, GERSA_SEABED_Y, V_WIDTH, 4, '#1e3b46');

  for (let rx = 30; rx < worldWidth; rx += 85) {
    const sx = Math.round(rx - cameraX);
    if (sx < -40 || sx > V_WIDTH + 40) continue;
    const h = 8 + ((rx * 7) % 10);
    outlinedRect(ctx, sx, GERSA_SEABED_Y - h + 4, 22, h, '#1e293b', '#090b10');
    // Kelp stalks
    const sway = Math.sin(time * 2.2 + rx * 0.05) * 4;
    for (let k = 0; k < 5; k++) {
      const ky = GERSA_SEABED_Y - k * 9 - 6;
      const kx = sx + 28 + Math.round(sway * (k / 4));
      pRect(ctx, kx, ky, 5, 10, k % 2 === 0 ? '#15803d' : '#166534');
    }
  }

  // Scattered Valparaíso harbor seabed debris: empty green/amber beer bottles, crushed cans & old dock tires
  for (let dx = 165; dx < worldWidth - 60; dx += 155) {
    const sx = Math.round(dx - cameraX);
    if (sx < -35 || sx > V_WIDTH + 35) continue;
    const variant = Math.floor(dx / 155) % 3;

    // Tilted empty beer bottle
    ctx.save();
    ctx.translate(sx, GERSA_SEABED_Y + 2);
    ctx.rotate(variant === 0 ? -0.35 : variant === 1 ? 0.42 : -0.18);
    const glassCol = variant === 1 ? '#b45309' : '#15803d';
    const glassHi = variant === 1 ? '#f59e0b' : '#4ade80';
    outlinedRect(ctx, -6, -4, 10, 5, glassCol, '#06131c');
    outlinedRect(ctx, 4, -3, 5, 3, glassCol, '#06131c');
    pRect(ctx, -4, -3, 6, 1, glassHi);
    pRect(ctx, -1, -4, 3, 4, '#fef3c7'); // faded paper label
    ctx.restore();

    // Occasional sunken tire or crushed can nearby
    if (variant !== 2) {
      outlinedRect(ctx, sx + 28, GERSA_SEABED_Y - 5, 14, 9, '#18181b', '#05070b');
      pRect(ctx, sx + 32, GERSA_SEABED_Y - 2, 6, 4, '#0f232c');
    } else {
      // Crushed soda/beer can & discarded rope coil
      outlinedRect(ctx, sx + 24, GERSA_SEABED_Y - 2, 8, 5, '#dc2626', '#06131c');
      pRect(ctx, sx + 26, GERSA_SEABED_Y - 1, 4, 2, '#f8fafc');
      outlinedRect(ctx, sx - 26, GERSA_SEABED_Y - 3, 12, 4, '#a16207', '#06131c');
    }
  }

  // 5.5 Typical Valparaíso Sea Lions ("Lobos Marinos") — swimming gracefully underwater & barking on harbor floats!
  const swimLions = [
    { baseX: 590, y: 158, dir: 1 as const, phase: 0.4 },
    { baseX: 1680, y: 142, dir: -1 as const, phase: 2.1 },
  ];
  for (const sl of swimLions) {
    const patrolX = sl.baseX + Math.sin(time * 0.55 + sl.phase) * 95;
    const swimY = sl.y + Math.sin(time * 2.1 + sl.phase) * 10;
    const sx = Math.round(patrolX - cameraX);
    if (sx < -60 || sx > V_WIDTH + 60) continue;
    const facing = Math.cos(time * 0.55 + sl.phase) >= 0 ? 1 : -1;
    const wave = Math.sin(time * 6 + sl.phase) * 3;
    ctx.save();
    ctx.translate(sx, Math.round(swimY));
    ctx.scale(facing, 1);
    // Sleek dark brown sea lion torso & tail flippers
    outlinedRect(ctx, -18, -5, 28, 10, '#5c3a21', '#090b10');
    pRect(ctx, -26, -3 + Math.round(wave * 0.5), 10, 6, '#452714');
    pRect(ctx, -30, -5 + Math.round(wave * 0.6), 6, 4, '#361e0e');
    pRect(ctx, -30, 1 + Math.round(wave * 0.6), 6, 4, '#361e0e');
    // Head + snout + bright eyes + whiskers
    outlinedRect(ctx, 8, -7, 11, 9, '#6e472b', '#090b10');
    pRect(ctx, 17, -4, 5, 5, '#8c5e3c');
    pRect(ctx, 21, -4, 2, 2, '#0f172a'); // nose
    pRect(ctx, 13, -5, 2, 2, '#090b10'); // eye
    // Front pectoral flipper sweeping through water
    pRect(ctx, -2, 3, 11, 5 + Math.round(wave * 0.4), '#3b2414');
    ctx.restore();
  }

  // Harbor wooden mooring floats with lounging & barking Valparaíso sea lions at surface
  const dockLions = [825, 1920];
  for (let idx = 0; idx < dockLions.length; idx++) {
    const lx = Math.round(dockLions[idx] - cameraX);
    if (lx < -70 || lx > V_WIDTH + 70) continue;
    const bob = Math.round(Math.sin(time * 2.3 + idx * 1.8) * 1.4);
    const ly = GERSA_WATERLINE_Y - 4 + bob;
    // Wooden buoy raft
    outlinedRect(ctx, lx - 22, ly, 44, 7, '#78350f', '#090b10');
    pRect(ctx, lx - 18, ly + 1, 36, 2, '#b45309');
    // Chunky lounging Lobo Marino
    outlinedRect(ctx, lx - 12, ly - 10, 22, 10, '#5c3a21', '#090b10');
    pRect(ctx, lx - 17, ly - 5, 7, 5, '#452714'); // tail flipper
    const barkOpen = Math.sin(time * 3.4 + idx) > 0.72;
    outlinedRect(ctx, lx + 6, ly - 18, 10, 10, '#6e472b', '#090b10');
    pRect(ctx, lx + 14, ly - 17, 5, barkOpen ? 5 : 3, '#8c5e3c'); // raised snout
    pRect(ctx, lx + 18, ly - 17, 2, 2, '#090b10');
    pRect(ctx, lx + 10, ly - 16, 2, 2, '#090b10');
    if (barkOpen) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('¡ARF!', lx + 16, ly - 24);
    }
  }

  // 6. Animated waterline waves & GERSA Zodiac boats (base at 120 + support boat at 1260)
  drawGersaZodiacStation(ctx, 120 - cameraX, time, 'AIRE +');
  drawGersaZodiacStation(ctx, 1260 - cameraX, time, 'APOYO AIRE');

  ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
  for (let wx = 0; wx < V_WIDTH; wx += 12) {
    const waveY = GERSA_WATERLINE_Y + Math.round(Math.sin(time * 3.8 + (wx + cameraX) * 0.06) * 2);
    ctx.fillRect(wx, waveY, 9, 2);
  }
}

export function drawGersaHazard(
  ctx: CanvasRenderingContext2D,
  h: GersaHazard,
  cameraX: number,
  time: number
): void {
  if (h.cut) return;
  const sx = Math.round(h.x - cameraX);
  const sy = Math.round(h.y);
  if (sx + h.width < -30 || sx > V_WIDTH + 30) return;

  if (h.kind === 'FISHING_NET') {
    ctx.save();
    ctx.strokeStyle = h.hitFlash > 0 ? '#fef08a' : '#4ade80';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, h.width, h.height);
    // Criss-cross tangled ghost net threads
    ctx.strokeStyle = h.hitFlash > 0 ? '#ffffff' : 'rgba(134, 239, 172, 0.75)';
    ctx.lineWidth = 1.4;
    for (let x = sx; x <= sx + h.width; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(Math.min(sx + h.width, x + 12), sy + h.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, sy + h.height);
      ctx.lineTo(Math.min(sx + h.width, x + 12), sy);
      ctx.stroke();
    }
    // Cork floats at top edge
    for (let fx = sx + 6; fx < sx + h.width - 4; fx += 14) {
      outlinedRect(ctx, fx, sy - 3, 6, 5, '#f97316', '#090b10');
    }
    ctx.restore();
  } else if (h.kind === 'JELLYFISH') {
    const pulse = Math.sin(time * 5 + h.phase);
    const bellW = Math.round(h.width + pulse * 3);
    const bx = sx + Math.round((h.width - bellW) / 2);
    // Translucent bioluminescent pink-cyan bell
    ctx.fillStyle = 'rgba(244, 114, 182, 0.78)';
    ctx.fillRect(bx + 2, sy, bellW - 4, 5);
    ctx.fillRect(bx, sy + 4, bellW, 9);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(bx + 4, sy + 3, bellW - 8, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx + 2, sy + 11, bellW - 4, 3);
    // Trailing stinging tentacles
    for (let t = 0; t < 4; t++) {
      const tx = bx + 3 + t * Math.max(3, Math.floor((bellW - 6) / 3));
      const wave = Math.round(Math.sin(time * 6 + h.phase + t) * 2.5);
      pRect(ctx, tx, sy + 14, 2, 7, '#f472b6');
      pRect(ctx, tx + wave, sy + 21, 2, 7, '#a855f7');
    }
  } else if (h.kind === 'ELECTRIC_CABLE') {
    const live = Math.sin(time * 4.5 + h.phase) > -0.25;
    pRect(ctx, sx + 6, GERSA_WATERLINE_Y, 4, sy - GERSA_WATERLINE_Y + 6, '#1e293b');
    pRect(ctx, sx + 7, GERSA_WATERLINE_Y, 2, sy - GERSA_WATERLINE_Y + 6, '#64748b');
    outlinedRect(ctx, sx + 2, sy + 4, 12, 8, '#facc15', '#090b10');
    if (live) {
      const arcFlicker = Math.floor(time * 18) % 2 === 0;
      ctx.strokeStyle = arcFlicker ? '#fef08a' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + 12);
      ctx.lineTo(sx + (arcFlicker ? 18 : -2), sy + 20);
      ctx.lineTo(sx + 6, sy + 29);
      ctx.stroke();
    }
  } else if (h.kind === 'STRONG_CURRENT') {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(sx, sy, h.width, h.height);
    const arrowOffset = ((time * 85 * h.dir) % 28 + 28) % 28;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    for (let x = sx + arrowOffset; x < sx + h.width - 10; x += 28) {
      ctx.fillText(h.dir > 0 ? '>>' : '<<', x, sy + h.height * 0.38);
      ctx.fillText(h.dir > 0 ? '>>' : '<<', x, sy + h.height * 0.76);
    }
    ctx.restore();
  }
}

export function drawGersaTarget(
  ctx: CanvasRenderingContext2D,
  t: GersaTarget,
  cameraX: number,
  time: number,
  netCut: boolean
): void {
  if (t.rescued) return;
  const sx = Math.round(t.x - cameraX);
  const sy = Math.round(t.y);
  if (sx < -60 || sx > V_WIDTH + 60) return;

  ctx.save();
  ctx.translate(sx, sy);

  // Lift Bag ("Globo de Levante") deployed when lifting to surface!
  if (t.lifting) {
    // Tether strap
    pRect(ctx, -1, -34, 2, 30, '#facc15');
    // Bright orange parachute lift bag
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(-16, -34);
    ctx.quadraticCurveTo(0, -64, 16, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-14, -35);
    ctx.quadraticCurveTo(0, -61, 14, -35);
    ctx.closePath();
    ctx.fill();
    pRect(ctx, -8, -46, 16, 4, '#fde047');
  }

  if (t.kind === 'DROWNED_VICTIM') {
    const bob = Math.round(Math.sin(time * 3.2 + t.animPhase) * 2);
    const armWave = Math.round(Math.sin(time * 6 + t.animPhase) * 4);
    // Struggling trapped worker / port diver
    outlinedRect(ctx, -9, -18 + bob, 18, 18, '#f97316', '#090b10');
    pRect(ctx, -9, -11 + bob, 18, 3, '#fef08a');
    outlinedRect(ctx, -7, -30 + bob, 14, 12, '#fdba74', '#090b10');
    pRect(ctx, -8, -32 + bob, 16, 5, '#f8fafc');
    pRect(ctx, -4, -25 + bob, 2, 2, '#0f172a');
    pRect(ctx, 2, -25 + bob, 2, 2, '#0f172a');
    // Waving arms for help
    pRect(ctx, -14, -18 + bob - armWave, 5, 10, '#ea580c');
    pRect(ctx, 9, -18 + bob + armWave, 5, 10, '#ea580c');
  } else {
    // Trapped Puppy or Kitten inside glowing emergency underwater air-pocket bubble!
    const bob = Math.round(Math.sin(time * 3.8 + t.animPhase) * 2);
    const isKitten = t.kind === 'SUNKEN_KITTEN';
    const furMain = isKitten ? '#fb923c' : '#d97706';
    const furLight = isKitten ? '#ffedd5' : '#fef3c7';

    // Emergency glowing underwater rescue air-dome bubble
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -14 + bob, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.hitFlash > 0 ? '#ffffff' : '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small metal ring / harness under bubble
    pRect(ctx, -7, 1 + bob, 14, 3, '#f97316');

    if (isKitten) {
      // Cute orange kitten with pointy ears
      outlinedRect(ctx, -8, -14 + bob, 16, 12, furMain, '#090b10');
      pRect(ctx, -7, -18 + bob, 4, 4, furMain); // left ear
      pRect(ctx, 3, -18 + bob, 4, 4, furMain); // right ear
      pRect(ctx, -5, -8 + bob, 10, 6, furLight); // tummy/snout
      pRect(ctx, -4, -11 + bob, 2, 2, '#090b10'); // eye
      pRect(ctx, 2, -11 + bob, 2, 2, '#090b10'); // eye
      pRect(ctx, -1, -8 + bob, 2, 1, '#dc2626'); // nose
      const tailWag = Math.round(Math.sin(time * 9 + t.animPhase) * 2);
      pRect(ctx, 8, -10 + bob + tailWag, 4, 3, furMain);
    } else {
      // Cute golden-brown puppy with floppy ears & collar
      outlinedRect(ctx, -9, -15 + bob, 18, 13, furMain, '#090b10');
      pRect(ctx, -11, -13 + bob, 3, 7, '#78350f'); // floppy left ear
      pRect(ctx, 8, -13 + bob, 3, 7, '#78350f'); // floppy right ear
      pRect(ctx, -5, -8 + bob, 10, 6, furLight);
      pRect(ctx, -4, -12 + bob, 2, 2, '#090b10');
      pRect(ctx, 2, -12 + bob, 2, 2, '#090b10');
      pRect(ctx, -1, -9 + bob, 3, 2, '#090b10'); // puppy nose
      pRect(ctx, -6, -4 + bob, 12, 2, '#dc2626'); // red collar
      const tailWag = Math.round(Math.sin(time * 11 + t.animPhase) * 3);
      pRect(ctx, -12, -8 + bob + tailWag, 3, 3, furLight);
    }

    // Little distress speech bubble
    if (Math.floor(time * 3 + t.animPhase) % 4 === 0) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isKitten ? 'MIAU' : 'GUAU', 0, -34 + bob);
    }
  }

  // Discovered / action hint above target
  if (t.discovered && !t.lifting) {
    const prompt = !netCut ? 'CORTAR RED (2/S)' : 'GLOBO IZAJE (3/D)';
    const w = Math.max(76, prompt.length * 6 + 10);
    pRect(ctx, -Math.round(w / 2), -48, w, 12, 'rgba(15, 23, 42, 0.9)');
    ctx.strokeStyle = netCut ? '#fb923c' : '#4ade80';
    ctx.lineWidth = 1;
    ctx.strokeRect(-Math.round(w / 2), -48, w, 12);
    ctx.fillStyle = netCut ? '#fde047' : '#86efac';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(prompt, 0, -40);
  }

  ctx.restore();
}

export function drawGersaDiver(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  opts: {
    facing: 1 | -1;
    aimAngle: number;
    animTime: number;
    speedMag: number;
    tool: ToolType;
    actionActive: boolean;
    attackProgress: number;
    invulnTimer: number;
  }
): void {
  if (opts.invulnTimer > 0 && Math.floor(opts.invulnTimer * 18) % 2 === 0) return;

  ctx.save();
  ctx.translate(Math.round(screenX), Math.round(screenY));
  ctx.scale(opts.facing, 1);

  // Pitch body gently toward vertical swimming angle
  const localPitch = Math.max(-0.48, Math.min(0.48, opts.aimAngle * opts.facing * 0.65));
  ctx.rotate(localPitch);

  const kick = Math.sin(opts.animTime * (opts.speedMag > 45 ? 14 : 6)) * (opts.speedMag > 30 ? 5 : 2.5);

  // Twin yellow SCBA/diving tank on back
  outlinedRect(ctx, -16, -15, 16, 8, '#eab308', '#090b10');
  pRect(ctx, -14, -14, 12, 2, '#fef08a');
  pRect(ctx, 0, -13, 3, 4, '#94a3b8');

  // Black & crimson GERSA drysuit horizontal body
  outlinedRect(ctx, -18, -8, 28, 13, '#18181b', '#090b10');
  pRect(ctx, -12, -8, 16, 4, '#dc2626');
  pRect(ctx, -10, -2, 16, 2, '#facc15');

  // Kicking dive fins & legs
  pRect(ctx, -26, -6 + Math.round(kick), 10, 5, '#0f172a');
  pRect(ctx, -34, -7 + Math.round(kick), 9, 7, '#dc2626');
  pRect(ctx, -26, 0 - Math.round(kick), 10, 5, '#1e293b');
  pRect(ctx, -34, -1 - Math.round(kick), 9, 7, '#facc15');

  // Diver head + full-face GERSA diving mask + cyan visor
  outlinedRect(ctx, 8, -11, 13, 13, '#0f172a', '#090b10');
  pRect(ctx, 13, -9, 7, 8, '#38bdf8');
  pRect(ctx, 15, -8, 3, 3, '#e0f2fe');
  pRect(ctx, 13, -1, 6, 3, '#475569');

  // Active GERSA tool in diver's hand
  if (opts.tool === 'HOSE') {
    // Diving flashlight & sonar beacon
    outlinedRect(ctx, 12, 1, 11, 5, '#eab308', '#090b10');
    pRect(ctx, 21, 0, 3, 7, opts.actionActive ? '#ffffff' : '#fef08a');
  } else if (opts.tool === 'AXE') {
    // Tactical dive knife / cable cutter ("Cortacables")
    const slash = opts.attackProgress > 0 ? Math.sin(opts.attackProgress * Math.PI) * 1.15 : 0;
    ctx.save();
    ctx.translate(14, 3);
    ctx.rotate(-0.4 + slash);
    pRect(ctx, 0, -2, 6, 4, '#eab308');
    pRect(ctx, 6, -1.5, 11, 3, '#e2e8f0');
    pRect(ctx, 14, -1.5, 3, 2, '#ffffff');
    ctx.restore();
  } else {
    // Lift Bag Inflator ("Globo de Levante")
    outlinedRect(ctx, 11, 0, 12, 6, '#f97316', '#090b10');
    pRect(ctx, 21, 1, 4, 4, '#fde047');
  }

  ctx.restore();
}

export function drawGersaDarknessOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    lightX: number;
    lightY: number;
    aimAngle: number;
    sonarBoost: boolean;
    cameraX: number;
    pings: GersaSonarPing[];
    targets: GersaTarget[];
    hazards: GersaHazard[];
    items: Array<{ x: number; y: number; collected: boolean }>;
  }
): void {
  const mask = getGersaMaskCtx();
  if (!mask) return;
  const { canvas: mCanvas, ctx: mCtx } = mask;

  // 1. Base murky deep-harbor darkness overlay
  mCtx.globalCompositeOperation = 'source-over';
  mCtx.clearRect(0, 0, V_WIDTH, V_HEIGHT);
  mCtx.fillStyle = 'rgba(2, 11, 24, 0.88)';
  mCtx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

  // 2. Cut out transparent visibility regions via destination-out
  mCtx.globalCompositeOperation = 'destination-out';

  // Keep sky, Muelle Prat & Zodiac stations above waterline clear
  const surfGrad = mCtx.createLinearGradient(0, 0, 0, GERSA_WATERLINE_Y + 46);
  surfGrad.addColorStop(0, 'rgba(255,255,255,1)');
  surfGrad.addColorStop(0.65, 'rgba(255,255,255,0.92)');
  surfGrad.addColorStop(1, 'rgba(255,255,255,0)');
  mCtx.fillStyle = surfGrad;
  mCtx.fillRect(0, 0, V_WIDTH, GERSA_WATERLINE_Y + 46);

  // Diver's close personal aura
  const auraR = opts.sonarBoost ? 64 : 46;
  const auraGrad = mCtx.createRadialGradient(opts.lightX, opts.lightY, 8, opts.lightX, opts.lightY, auraR);
  auraGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
  auraGrad.addColorStop(0.65, 'rgba(255,255,255,0.55)');
  auraGrad.addColorStop(1, 'rgba(255,255,255,0)');
  mCtx.fillStyle = auraGrad;
  mCtx.beginPath();
  mCtx.arc(opts.lightX, opts.lightY, auraR, 0, Math.PI * 2);
  mCtx.fill();

  // Dynamic diving flashlight cone beam
  const reach = opts.sonarBoost ? 290 : 215;
  const spread = opts.sonarBoost ? 0.5 : 0.36;
  const beamGrad = mCtx.createRadialGradient(opts.lightX, opts.lightY, 6, opts.lightX, opts.lightY, reach);
  beamGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
  beamGrad.addColorStop(0.6, 'rgba(255,255,255,0.74)');
  beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
  mCtx.fillStyle = beamGrad;
  mCtx.beginPath();
  mCtx.moveTo(opts.lightX, opts.lightY);
  mCtx.arc(opts.lightX, opts.lightY, reach, opts.aimAngle - spread, opts.aimAngle + spread);
  mCtx.closePath();
  mCtx.fill();

  // Subtle bioluminescence around Jellyfish & Electric Cables
  for (const h of opts.hazards) {
    if (h.cut) continue;
    if (h.kind !== 'JELLYFISH' && h.kind !== 'ELECTRIC_CABLE') continue;
    const hx = h.x + h.width * 0.5 - opts.cameraX;
    const hy = h.y + h.height * 0.4;
    if (hx < -50 || hx > V_WIDTH + 50) continue;
    const r = h.kind === 'JELLYFISH' ? 34 : 38;
    const hg = mCtx.createRadialGradient(hx, hy, 2, hx, hy, r);
    hg.addColorStop(0, 'rgba(255,255,255,0.68)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = hg;
    mCtx.beginPath();
    mCtx.arc(hx, hy, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Discovered targets & active Sonar Ping echo circles pierce darkness briefly
  for (const t of opts.targets) {
    if (t.rescued) continue;
    if (!t.discovered) continue;
    const tx = t.x - opts.cameraX;
    const ty = t.y - 12;
    if (tx < -60 || tx > V_WIDTH + 60) continue;
    const tg = mCtx.createRadialGradient(tx, ty, 4, tx, ty, 48);
    tg.addColorStop(0, 'rgba(255,255,255,0.8)');
    tg.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = tg;
    mCtx.beginPath();
    mCtx.arc(tx, ty, 48, 0, Math.PI * 2);
    mCtx.fill();
  }

  for (const it of opts.items) {
    if (it.collected) continue;
    const ix = it.x - opts.cameraX;
    if (ix < -30 || ix > V_WIDTH + 30) continue;
    const ig = mCtx.createRadialGradient(ix, it.y, 2, ix, it.y, 26);
    ig.addColorStop(0, 'rgba(255,255,255,0.55)');
    ig.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = ig;
    mCtx.beginPath();
    mCtx.arc(ix, it.y, 26, 0, Math.PI * 2);
    mCtx.fill();
  }

  for (const p of opts.pings) {
    const px = p.x - opts.cameraX;
    const py = p.y;
    const ratio = p.life / p.maxLife;
    const pg = mCtx.createRadialGradient(px, py, Math.max(2, p.radius - 26), px, py, p.radius + 10);
    pg.addColorStop(0, 'rgba(255,255,255,0)');
    pg.addColorStop(0.5, `rgba(255,255,255,${(0.65 * ratio).toFixed(2)})`);
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = pg;
    mCtx.beginPath();
    mCtx.arc(px, py, p.radius + 10, 0, Math.PI * 2);
    mCtx.fill();
  }

  mCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(mCanvas, 0, 0);

  // 3. Draw bright cyan Sonar Pulse Wave Rings & Echo Blips on top of darkness
  for (const p of opts.pings) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = `rgba(56, 189, 248, ${(ratio * 0.88).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(p.x - opts.cameraX), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ============================================================================
// USAR URBAN EARTHQUAKE COLLAPSE RENDERING (Stage 1-10: Plan Valpo · USAR)
// ============================================================================

export function drawUsarBackdrop(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  worldWidth: number,
  time: number,
  quakeState: 'CALM' | 'WARNING' | 'SHAKING',
  tunnels: UsarTunnelZone[]
): void {
  // 1. Dusty post-earthquake Plan de Valparaíso sky peeking behind collapsed upper walls
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, quakeState === 'SHAKING' ? '#451a03' : '#334155');
  skyGrad.addColorStop(0.55, '#64748b');
  skyGrad.addColorStop(1, '#a8a29e');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

  // Far Valparaíso hills & damaged skyline silhouette
  const hillShift = Math.round(cameraX * 0.22);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  for (let x = -40; x <= V_WIDTH + 60; x += 65) {
    const h = 42 + Math.sin((x + hillShift) * 0.025) * 18;
    ctx.lineTo(x, 175 - h);
  }
  ctx.lineTo(V_WIDTH, 175);
  ctx.closePath();
  ctx.fill();

  // Collapsed building exterior concrete shell + tilted pancake floor slabs
  for (let bx = 0; bx < worldWidth; bx += 210) {
    const sx = Math.round(bx - cameraX);
    if (sx < -240 || sx > V_WIDTH + 40) continue;

    // Back broken masonry & concrete bay
    pRect(ctx, sx, 68, 212, GROUND_Y - 68, '#44403c');
    pRect(ctx, sx + 8, 76, 194, GROUND_Y - 82, '#292524');

    // Cracked tilted upper floor concrete slabs ("losas panqueque")
    const tilt = ((bx / 210) % 2 === 0 ? 1 : -1) * 0.055;
    ctx.save();
    ctx.translate(sx + 105, 84);
    ctx.rotate(tilt);
    outlinedRect(ctx, -108, -12, 216, 20, '#78716c', '#1c1917');
    pRect(ctx, -104, -8, 208, 4, '#a8a29e');
    // Exposed twisted rebar rods
    for (let r = -85; r <= 85; r += 34) {
      pRect(ctx, r, 8, 2, 14, '#b45309');
    }
    ctx.restore();

    // Tilted intermediate pancake slab resting on broken columns
    ctx.save();
    ctx.translate(sx + 105, 166);
    ctx.rotate(-tilt * 1.15);
    outlinedRect(ctx, -106, -9, 212, 16, '#57534e', '#1c1917');
    pRect(ctx, -100, -5, 200, 3, '#78716c');
    ctx.restore();

    // Broken concrete support pillar + jagged cracks
    outlinedRect(ctx, sx + 4, 88, 20, GROUND_Y - 88, '#57534e', '#1c1917');
    pRect(ctx, sx + 8, 92, 4, GROUND_Y - 96, '#78716c');
    // Diagonal seismic X-crack on back wall
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 58, 188);
    ctx.lineTo(sx + 102, 245);
    ctx.lineTo(sx + 138, 286);
    ctx.moveTo(sx + 134, 192);
    ctx.lineTo(sx + 84, 255);
    ctx.stroke();

    // Hanging severed electrical conduits swaying slightly
    const sway = Math.sin(time * 2.4 + bx * 0.02) * (quakeState === 'SHAKING' ? 7 : 2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 148, 174);
    ctx.quadraticCurveTo(sx + 150 + sway, 204, sx + 146 + sway * 1.4, 224);
    ctx.stroke();
  }

  // 2. Narrow Confined-Space Crawl Tunnels ("Galerías estrechas - Paso agachado")
  for (const t of tunnels) {
    const sx = Math.round(t.x - cameraX);
    if (sx + t.width < -40 || sx > V_WIDTH + 40) continue;

    // Massive concrete pancake ceiling block hanging down to ceilingY
    outlinedRect(ctx, sx, 160, t.width, t.ceilingY - 160, '#57534e', '#0f172a');
    pRect(ctx, sx + 4, 166, t.width - 8, 6, '#78716c');
    pRect(ctx, sx + 4, t.ceilingY - 6, t.width - 8, 5, '#a8a29e');
    // Diagonal warning chevrons at tunnel entry & exit
    for (let cx = sx + 6; cx < sx + t.width - 10; cx += 16) {
      pRect(ctx, cx, t.ceilingY - 12, 8, 5, '#facc15');
      pRect(ctx, cx + 4, t.ceilingY - 12, 4, 5, '#0f172a');
    }
    // Exposed steel rebar teeth under slab
    for (let rx = sx + 12; rx < sx + t.width - 8; rx += 22) {
      pRect(ctx, rx, t.ceilingY, 2, 5, '#b45309');
    }
    // Label prompt
    pRect(ctx, sx + Math.round(t.width * 0.5) - 42, t.ceilingY - 26, 84, 11, 'rgba(15, 23, 42, 0.88)');
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TÚNEL: AGÁCHATE ↓', sx + Math.round(t.width * 0.5), t.ceilingY - 18);
  }

  // 3. Collapsed ground concrete floor, fractured asphalt & fresh-air USAR command base on left
  pRect(ctx, 0, GROUND_Y, V_WIDTH, V_HEIGHT - GROUND_Y, '#292524');
  pRect(ctx, 0, GROUND_Y, V_WIDTH, 4, '#57534e');
  for (let gx = 18; gx < worldWidth; gx += 46) {
    const sx = Math.round(gx - cameraX);
    if (sx < -30 || sx > V_WIDTH + 30) continue;
    pRect(ctx, sx, GROUND_Y + 8, 16, 4, '#1c1917');
    pRect(ctx, sx + 22, GROUND_Y + 2, 10, 3, '#78716c');
  }

  // USAR BoCH Entry Base / Clean-Air Staging Point at x = 68
  const baseSx = Math.round(68 - cameraX);
  if (baseSx > -90 && baseSx < V_WIDTH + 90) {
    outlinedRect(ctx, baseSx - 34, GROUND_Y - 56, 68, 56, '#1e293b', '#090b10');
    pRect(ctx, baseSx - 32, GROUND_Y - 54, 64, 12, '#ea580c');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('USAR · ONU', baseSx, GROUND_Y - 45);
    // Fresh air cylinder rack
    outlinedRect(ctx, baseSx - 20, GROUND_Y - 34, 10, 30, '#0ea5e9', '#090b10');
    outlinedRect(ctx, baseSx - 6, GROUND_Y - 34, 10, 30, '#38bdf8', '#090b10');
    pRect(ctx, baseSx + 10, GROUND_Y - 26, 16, 22, '#facc15');
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('AIRE BASE', baseSx, GROUND_Y - 62);
  }

  ctx.textAlign = 'left';
}

export function drawUsarDustCloud(
  ctx: CanvasRenderingContext2D,
  cloud: UsarDustCloud,
  cameraX: number,
  time: number
): void {
  if (cloud.cleared || cloud.opacity <= 0.02) return;
  const sx = Math.round(cloud.x - cameraX);
  if (sx + cloud.width < -40 || sx > V_WIDTH + 40) return;

  ctx.save();
  ctx.globalAlpha = cloud.opacity * 0.72;
  for (let cx = sx; cx < sx + cloud.width; cx += 28) {
    const idx = Math.floor(cx / 28);
    const driftX = Math.sin(time * 2.1 + idx) * 7;
    const driftY = Math.cos(time * 1.6 + idx * 1.4) * 5;
    const r = 24 + (idx % 3) * 6;
    ctx.fillStyle = idx % 2 === 0 ? '#a8a29e' : '#d6d3d1';
    ctx.beginPath();
    ctx.arc(cx + 14 + driftX, GROUND_Y - 36 + driftY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 22 - driftX, GROUND_Y - 68 + driftY, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = cloud.opacity;
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('POLVO DENSO · ROMPE MURO (3/D)', sx + Math.round(cloud.width * 0.5), GROUND_Y - 96);
  ctx.restore();
}

export function drawUsarShoringSpot(
  ctx: CanvasRenderingContext2D,
  spot: UsarShoringSpot,
  cameraX: number,
  time: number
): void {
  const sx = Math.round(spot.x - cameraX);
  if (sx + spot.width < -60 || sx > V_WIDTH + 60) return;

  const dropPx = Math.round(spot.slabDropOffset * 94);
  const slabY = spot.slabBaseY + dropPx;

  ctx.save();

  // Installed timber & steel T-shore frames + INSARAG stencil once shored
  if (spot.shored) {
    // Timber cribbing headers & base soleplates
    outlinedRect(ctx, sx + 4, slabY + 18, spot.width - 8, 8, '#b45309', '#090b10');
    outlinedRect(ctx, sx + 4, GROUND_Y - 8, spot.width - 8, 8, '#b45309', '#090b10');
    // Vertical timber & orange steel hydraulic posts
    outlinedRect(ctx, sx + 10, slabY + 26, 8, GROUND_Y - 8 - (slabY + 26), '#d97706', '#090b10');
    outlinedRect(ctx, sx + spot.width - 18, slabY + 26, 8, GROUND_Y - 8 - (slabY + 26), '#d97706', '#090b10');
    // Diagonal X bracing
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 16, slabY + 28);
    ctx.lineTo(sx + spot.width - 16, GROUND_Y - 10);
    ctx.moveTo(sx + spot.width - 16, slabY + 28);
    ctx.lineTo(sx + 16, GROUND_Y - 10);
    ctx.stroke();

    // Official bright orange INSARAG Wall Marking box on the pillar beside shoring
    const mx = sx + spot.width + 6;
    const my = GROUND_Y - 72;
    pRect(ctx, mx, my, 26, 26, 'rgba(28, 25, 23, 0.88)');
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, 26, 26);
    ctx.beginPath();
    ctx.moveTo(mx + 4, my + 4);
    ctx.lineTo(mx + 22, my + 22);
    ctx.moveTo(mx + 22, my + 4);
    ctx.lineTo(mx + 4, my + 22);
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(spot.insaragSector, mx + 13, my + 34);
  } else {
    // Unshored danger zone chevrons on floor + prompt
    const pulse = Math.floor(time * 6) % 2 === 0;
    pRect(ctx, sx + 4, GROUND_Y - 4, spot.width - 8, 4, pulse ? '#ef4444' : '#facc15');
    if (spot.shoreHits > 0) {
      // Partial shoring post placed
      outlinedRect(ctx, sx + 12, slabY + 24, 6, GROUND_Y - (slabY + 24), '#d97706', '#090b10');
    }
    pRect(ctx, sx + Math.round(spot.width * 0.5) - 46, slabY - 18, 92, 12, 'rgba(15, 23, 42, 0.9)');
    ctx.fillStyle = pulse ? '#fde047' : '#fb923c';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`APUNTALAR (2/S) ${spot.shoreHits}/${spot.maxShoreHits}`, sx + Math.round(spot.width * 0.5), slabY - 10);
  }

  // Hanging cracked concrete slab ("Losa inestable")
  const slabFill = spot.hitFlash > 0 ? '#fef08a' : spot.shored ? '#78716c' : '#a8a29e';
  outlinedRect(ctx, sx - 6, slabY, spot.width + 12, 20, slabFill, '#090b10');
  pRect(ctx, sx - 2, slabY + 3, spot.width + 4, 4, '#d6d3d1');
  if (!spot.shored) {
    // Cracks & falling dust indicator
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 16, slabY);
    ctx.lineTo(sx + 24, slabY + 12);
    ctx.lineTo(sx + 20, slabY + 20);
    ctx.moveTo(sx + spot.width - 18, slabY + 2);
    ctx.lineTo(sx + spot.width - 26, slabY + 16);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawUsarBreachWall(
  ctx: CanvasRenderingContext2D,
  wall: UsarBreachWall,
  cameraX: number
): void {
  if (wall.broken) return;
  const sx = Math.round(wall.x - cameraX);
  const sy = Math.round(wall.y);
  if (sx + wall.width < -30 || sx > V_WIDTH + 30) return;

  const col = wall.hitFlash > 0 ? '#fef08a' : '#78716c';
  outlinedRect(ctx, sx, sy, wall.width, wall.height, col, '#090b10');
  // Concrete slab seams & crack damage
  for (let by = sy + 12; by < sy + wall.height - 6; by += 16) {
    pRect(ctx, sx + 2, by, wall.width - 4, 2, '#44403c');
  }
  if (wall.hp < wall.maxHp) {
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 4, sy + 10);
    ctx.lineTo(sx + wall.width - 6, sy + wall.height * 0.5);
    ctx.lineTo(sx + 8, sy + wall.height - 8);
    ctx.stroke();
  }
  // Orange breach prompt tag
  pRect(ctx, sx - 28, sy - 16, 88, 12, 'rgba(15, 23, 42, 0.9)');
  ctx.fillStyle = '#fb923c';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`ROTOMARTILLO (3/D)`, sx + Math.round(wall.width * 0.5), sy - 8);
  ctx.textAlign = 'left';
}

export function drawUsarRubblePile(
  ctx: CanvasRenderingContext2D,
  pile: UsarRubblePile,
  cameraX: number,
  time: number
): void {
  const sx = Math.round(pile.x - cameraX);
  if (sx + pile.width < -50 || sx > V_WIDTH + 50) return;

  const liftPx = Math.round(pile.liftProgress * 34);
  const baseY = GROUND_Y;

  ctx.save();

  // Base rubble mound (masonry chunks & concrete blocks)
  outlinedRect(ctx, sx, baseY - 22, pile.width, 22, '#57534e', '#090b10');
  outlinedRect(ctx, sx + 8, baseY - 32, pile.width - 16, 14, '#78716c', '#090b10');
  pRect(ctx, sx + 4, baseY - 12, 16, 8, '#a8a29e');
  pRect(ctx, sx + pile.width - 22, baseY - 14, 14, 9, '#44403c');

  // Inflating Pneumatic Lift Bags ("Cojines Neumáticos") underneath heavy slab!
  if (pile.liftProgress > 0 && !pile.rescued) {
    const bagH = Math.max(6, Math.round(pile.liftProgress * 28));
    outlinedRect(ctx, sx + Math.round(pile.width * 0.5) - 16, baseY - 24 - bagH, 32, bagH, '#18181b', '#090b10');
    pRect(ctx, sx + Math.round(pile.width * 0.5) - 12, baseY - 22 - Math.round(bagH * 0.6), 24, 3, '#facc15');
  }

  // Trapped Survivor visible peeking beneath lifted slab once scanned
  if (pile.scanned && pile.hasVictim && !pile.rescued) {
    const bob = Math.round(Math.sin(time * 5 + pile.animPhase) * 1.5);
    outlinedRect(ctx, sx + Math.round(pile.width * 0.5) - 6, baseY - 34 - Math.round(liftPx * 0.4) + bob, 12, 11, '#fdba74', '#090b10');
    pRect(ctx, sx + Math.round(pile.width * 0.5) - 3, baseY - 30 - Math.round(liftPx * 0.4) + bob, 2, 2, '#090b10');
    pRect(ctx, sx + Math.round(pile.width * 0.5) + 1, baseY - 30 - Math.round(liftPx * 0.4) + bob, 2, 2, '#090b10');
    pRect(ctx, sx + Math.round(pile.width * 0.5) + 7, baseY - 31 - Math.round(liftPx * 0.4), 7, 4, '#ef4444'); // waving hand
  }

  // Heavy top concrete slab lifted by pneumatic bags
  const topSlabCol = pile.hitFlash > 0 ? '#fef08a' : '#a8a29e';
  ctx.save();
  ctx.translate(sx + Math.round(pile.width * 0.5), baseY - 32 - liftPx);
  ctx.rotate(pile.rescued ? -0.18 : -0.06 - pile.liftProgress * 0.14);
  outlinedRect(ctx, -Math.round(pile.width * 0.46), -10, Math.round(pile.width * 0.92), 14, topSlabCol, '#090b10');
  pRect(ctx, -Math.round(pile.width * 0.42), -7, Math.round(pile.width * 0.84), 3, '#d6d3d1');
  ctx.restore();

  // Status / Scan / INSARAG Stencil Badge
  const cx = sx + Math.round(pile.width * 0.5);
  if (pile.rescued) {
    pRect(ctx, cx - 22, baseY - 64, 44, 18, 'rgba(15, 23, 42, 0.9)');
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 22, baseY - 64, 44, 18);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${pile.insaragTag} OK`, cx, baseY - 52);
  } else if (pile.scanned) {
    if (pile.hasVictim) {
      // Glowing acoustic heartbeat ring
      const pulseR = 14 + Math.sin(time * 7) * 3;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, baseY - 30, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      pRect(ctx, cx - 44, baseY - 68, 88, 12, 'rgba(15, 23, 42, 0.92)');
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COJÍN NEUM. (3/D)', cx, baseY - 59);
    } else {
      pRect(ctx, cx - 34, baseY - 56, 68, 11, 'rgba(15, 23, 42, 0.82)');
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SIN VÍCTIMAS', cx, baseY - 48);
    }
  } else {
    pRect(ctx, cx - 38, baseY - 58, 76, 11, 'rgba(15, 23, 42, 0.88)');
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GEÓFONO (1/A)', cx, baseY - 50);
  }

  ctx.restore();
}

export function drawUsarK9Dog(
  ctx: CanvasRenderingContext2D,
  dog: UsarK9Dog,
  cameraX: number,
  time: number
): void {
  const sx = Math.round(dog.x - cameraX);
  const sy = Math.round(dog.y);
  if (sx < -40 || sx > V_WIDTH + 40) return;

  const bounce = Math.abs(Math.sin(dog.animTime * 11)) * 2.2;
  const tailWag = Math.round(Math.sin(time * 16) * 3);

  ctx.save();
  ctx.translate(sx, sy - Math.round(bounce));
  ctx.scale(dog.facing, 1);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-10, -2 + Math.round(bounce), 20, 3);

  // German Shepherd / Malinois body
  outlinedRect(ctx, -10, -14, 18, 9, '#b45309', '#090b10');
  pRect(ctx, -8, -14, 10, 4, '#292524'); // dark saddle markings
  // Reflective USAR K-9 harness
  pRect(ctx, -2, -14, 7, 9, '#f97316');
  pRect(ctx, -1, -11, 5, 2, '#fef08a');
  // Legs
  const stride = Math.round(Math.sin(dog.animTime * 14) * 3);
  pRect(ctx, -8 + stride, -5, 3, 5, '#92400e');
  pRect(ctx, 4 - stride, -5, 3, 5, '#92400e');
  // Tail
  pRect(ctx, -14, -14 + tailWag, 5, 3, '#78350f');
  // Head + pointy ears + snout
  outlinedRect(ctx, 6, -21, 9, 8, '#b45309', '#090b10');
  pRect(ctx, 7, -25, 3, 4, '#292524');
  pRect(ctx, 11, -25, 3, 4, '#292524');
  pRect(ctx, 14, -18, 5, 4, '#78350f'); // snout
  pRect(ctx, 18, -18, 2, 2, '#090b10'); // nose
  pRect(ctx, 11, -19, 2, 2, '#090b10'); // eye

  ctx.restore();

  if (dog.barkTimer > 0 && dog.calloutText) {
    drawSpeechBubble(ctx, sx, sy - 30, dog.calloutText);
  }
}

export function drawUsarOperator(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  opts: {
    facing: 1 | -1;
    anim: 'IDLE' | 'WALK' | 'RUN' | 'CROUCH' | 'AXE' | 'HALLIGAN' | 'CELEBRATE' | 'HURT';
    animTime: number;
    tool: ToolType;
    actionActive: boolean;
    attackProgress: number;
    invulnTimer: number;
  }
): void {
  if (opts.invulnTimer > 0 && Math.floor(opts.invulnTimer * 18) % 2 === 0) return;

  const isCrouching = opts.anim === 'CROUCH';
  const crouchDrop = isCrouching ? 15 : 0;
  const bob = getFirefighterBob(opts.anim, opts.animTime, opts.actionActive);
  const stride = opts.anim === 'WALK' || opts.anim === 'RUN' ? Math.sin(opts.animTime * 13) * 4.5 : 0;

  // Dynamic Blue-Helmet Headlamp beam ahead of USAR operator!
  ctx.save();
  ctx.translate(Math.round(screenX), Math.round(screenY));
  ctx.scale(opts.facing, 1);

  const lampY = -36 + crouchDrop + bob;
  const beamGrad = ctx.createLinearGradient(8, lampY, 175, lampY);
  beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
  beamGrad.addColorStop(0.55, 'rgba(254, 249, 195, 0.14)');
  beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(9, lampY - 2);
  ctx.lineTo(175, lampY - 34);
  ctx.lineTo(175, lampY + 26);
  ctx.lineTo(9, lampY + 2);
  ctx.closePath();
  ctx.fill();

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-13, -3, 26, 4);

  // Legs + Heavy Knee Pads ("Rodilleras") + Boots
  if (isCrouching) {
    // Low crawling stance on dark protective kneepads!
    outlinedRect(ctx, -12, -13, 14, 7, '#ea580c', '#090b10');
    outlinedRect(ctx, -2, -11, 12, 7, '#c2410c', '#090b10');
    pRect(ctx, 2, -6, 6, 5, '#18181b'); // kneepad resting on rubble
    pRect(ctx, -14, -6, 6, 5, '#090b10'); // boot
  } else {
    outlinedRect(ctx, -8 + Math.round(stride), -16, 7, 13, '#ea580c', '#090b10');
    outlinedRect(ctx, 1 - Math.round(stride), -16, 7, 13, '#c2410c', '#090b10');
    // Prominent black & yellow USAR kneepads ("Rodilleras")
    outlinedRect(ctx, -8 + Math.round(stride), -11, 7, 5, '#18181b', '#090b10');
    pRect(ctx, -7 + Math.round(stride), -10, 5, 1, '#facc15');
    outlinedRect(ctx, 1 - Math.round(stride), -11, 7, 5, '#18181b', '#090b10');
    pRect(ctx, 2 - Math.round(stride), -10, 5, 1, '#facc15');
    // Boots
    pRect(ctx, -8 + Math.round(stride), -4, 8, 4, '#090b10');
    pRect(ctx, 1 - Math.round(stride), -4, 8, 4, '#090b10');
  }

  // Small technical dust respirator pack on back
  outlinedRect(ctx, -13, -31 + crouchDrop + bob, 6, 13, '#334155', '#090b10');
  pRect(ctx, -12, -29 + crouchDrop + bob, 3, 4, '#facc15');

  // Reflective Orange Technical USAR Coveralls ("Overol técnico naranjo reflectante")
  outlinedRect(ctx, -8, -32 + crouchDrop + bob, 16, 17, '#f97316', '#090b10');
  // Bright silver/yellow reflective stripes across chest & waist
  pRect(ctx, -8, -28 + crouchDrop + bob, 16, 3, '#fef08a');
  pRect(ctx, -8, -21 + crouchDrop + bob, 16, 2, '#e2e8f0');
  pRect(ctx, -8, -19 + crouchDrop + bob, 16, 3, '#1e293b'); // utility harness belt

  // Head + Dust Mask / Goggles
  outlinedRect(ctx, -6, -42 + crouchDrop + bob, 13, 11, '#fdba74', '#090b10');
  pRect(ctx, 1, -39 + crouchDrop + bob, 6, 3, '#38bdf8'); // protective visor
  pRect(ctx, 1, -35 + crouchDrop + bob, 6, 4, '#cbd5e1'); // N95/particulate respirator mask

  // Blue Rescue Helmet ("Casco de rescate azul") + Glowing Headlamp ("Linterna frontal")
  outlinedRect(ctx, -8, -46 + crouchDrop + bob, 17, 7, '#1d4ed8', '#090b10');
  pRect(ctx, -6, -47 + crouchDrop + bob, 12, 3, '#3b82f6');
  pRect(ctx, -9, -40 + crouchDrop + bob, 19, 2, '#1e3a8a'); // helmet rim
  // Front headlamp unit + LED glow
  outlinedRect(ctx, 5, -45 + crouchDrop + bob, 5, 4, '#facc15', '#090b10');
  pRect(ctx, 9, -44 + crouchDrop + bob, 2, 3, '#ffffff');

  // Active USAR Tool in Operator's Hands
  const armY = -27 + crouchDrop + bob;
  if (opts.tool === 'HOSE') {
    // 1/A: Geófono / Cámara de Fibra Óptica
    outlinedRect(ctx, 4, armY, 12, 7, '#eab308', '#090b10');
    pRect(ctx, 6, armY + 2, 5, 3, opts.actionActive ? '#4ade80' : '#0f172a');
    pRect(ctx, 15, armY + 2, 6, 2, '#38bdf8');
  } else if (opts.tool === 'AXE') {
    // 2/S: Puntal de Apuntalamiento / Martillo + Marcaje
    const swing = opts.attackProgress > 0 ? Math.sin(opts.attackProgress * Math.PI) * 0.9 : 0;
    ctx.save();
    ctx.translate(6, armY + 2);
    ctx.rotate(-0.4 + swing);
    outlinedRect(ctx, 0, -2, 16, 4, '#d97706', '#090b10');
    pRect(ctx, 12, -4, 4, 8, '#94a3b8');
    ctx.restore();
  } else {
    // 3/D: Rotomartillo + Controlador de Cojín Neumático
    const vibrate = opts.attackProgress > 0 ? (Math.floor(opts.animTime * 40) % 2 === 0 ? 2 : -1) : 0;
    outlinedRect(ctx, 4 + vibrate, armY - 1, 13, 7, '#0f172a', '#090b10');
    pRect(ctx, 6 + vibrate, armY, 8, 3, '#f97316');
    pRect(ctx, 17 + vibrate, armY + 1, 8, 3, '#cbd5e1'); // chisel bit
  }

  ctx.restore();
}

export function drawUsarAftershockWarning(
  ctx: CanvasRenderingContext2D,
  quakeState: 'CALM' | 'WARNING' | 'SHAKING',
  countdown: number,
  time: number
): void {
  if (quakeState === 'CALM') return;
  const flash = Math.floor(time * 10) % 2 === 0;
  ctx.save();
  if (quakeState === 'WARNING') {
    ctx.fillStyle = flash ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.05)';
    ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    pRect(ctx, V_WIDTH / 2 - 155, 76, 310, 22, 'rgba(15, 23, 42, 0.94)');
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(V_WIDTH / 2 - 155, 76, 310, 22);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ALERTA RÉPLICA (${Math.ceil(countdown)}s) · APUNTALA O ALÉJATE`, V_WIDTH / 2, 90);
  } else {
    ctx.fillStyle = flash ? 'rgba(220, 38, 38, 0.2)' : 'rgba(220, 38, 38, 0.06)';
    ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    pRect(ctx, V_WIDTH / 2 - 140, 76, 280, 22, 'rgba(127, 29, 29, 0.95)');
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.strokeRect(V_WIDTH / 2 - 140, 76, 280, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('¡RÉPLICA SÍSMICA EN CURSO! ¡CUIDADO CON LOSAS!', V_WIDTH / 2, 90);
  }
  ctx.restore();
}

export function drawUsarAcousticPings(
  ctx: CanvasRenderingContext2D,
  pings: UsarAcousticPing[],
  cameraX: number
): void {
  for (const p of pings) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = p.detectedLife
      ? `rgba(74, 222, 128, ${(ratio * 0.92).toFixed(2)})`
      : `rgba(250, 204, 21, ${(ratio * 0.78).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(p.x - cameraX), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ============================================================================
// TOP-DOWN WINDING CERRO DRIVING SCENE (Stage 1-12: Curvas del Cerro)
// ============================================================================

export interface TopDownDrivingRenderState {
  playerX: number;
  playerY: number;
  playerAngle: number;
  speedKmh: number;
  braking: boolean;
  hornTimer: number;
  shoutTimer: number;
  shoutText: string;
  invulnTimer: number;
  time: number;
  cameraX: number;
  cameraY: number;
  distance: number;
  targetDistance: number;
  trackPoints: TopDownTrackPoint[];
  props: TopDownProp[];
  traffic: TopDownTrafficVehicle[];
  sampleTrackAtDist: (dist: number) => TopDownTrackPoint;
}

const TOPDOWN_ROAD_HALF_W = 60;

function drawTopDownTrafficCar(
  ctx: CanvasRenderingContext2D,
  ent: TopDownTrafficVehicle,
  wx: number,
  wy: number,
  angle: number,
  time: number
) {
  const isParked = ent.kind === 'PARKED_CAR';
  const blinkOn = Math.floor(time * 7) % 2 === 0;

  // World-space angled shadow (sun from top-left)
  ctx.save();
  ctx.translate(wx + 5, wy + 7);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
  if (ent.kind === 'MICRO') {
    ctx.fillRect(-23, -10, 46, 20);
  } else if (ent.kind === 'DELIVERY_MOTO') {
    ctx.fillRect(-10, -5, 20, 10);
  } else {
    ctx.fillRect(-16, -8, 32, 16);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(angle);

  if (ent.kind === 'MICRO') {
    const col = ent.color || '#15803d';
    // Tires
    pRect(ctx, -18, -11, 8, 22, '#0f172a');
    pRect(ctx, 10, -11, 8, 22, '#0f172a');
    // Bus chassis
    outlinedRect(ctx, -23, -10, 46, 20, col, '#0f1219');
    // Yellow transit stripe along roof edges
    pRect(ctx, -22, -9, 44, 3, '#facc15');
    pRect(ctx, -22, 6, 44, 3, '#facc15');
    // White roof & vents
    outlinedRect(ctx, -19, -7, 35, 14, '#f8fafc', '#334155');
    pRect(ctx, -12, -4, 7, 8, '#cbd5e1');
    pRect(ctx, 1, -4, 7, 8, '#cbd5e1');
    // Front panoramic windshield (+X)
    outlinedRect(ctx, 17, -8, 5, 16, '#38bdf8', '#0f1219');
    // Rear taillights (-X)
    pRect(ctx, -23, -8, 2, 4, '#ef4444');
    pRect(ctx, -23, 4, 2, 4, '#ef4444');
    if (ent.yielded && blinkOn) {
      pRect(ctx, -23, ent.targetLaneOffset > 0 ? 6 : -9, 3, 4, '#fde047');
    }
  } else if (ent.kind === 'COLECTIVO') {
    // Tires
    pRect(ctx, -12, -9, 6, 18, '#0f172a');
    pRect(ctx, 7, -9, 6, 18, '#0f172a');
    // Black sedan body
    outlinedRect(ctx, -16, -8, 32, 16, '#18181b', '#090b10');
    pRect(ctx, 7, -6, 6, 12, '#38bdf8'); // front windshield
    pRect(ctx, -12, -6, 5, 12, '#1e3a5f'); // rear glass
    outlinedRect(ctx, -6, -6, 12, 12, '#27272a', '#090b10'); // roof
    // Iconic yellow Colectivo roof taxi sign
    outlinedRect(ctx, -2, -5, 5, 10, '#facc15', '#090b10');
    pRect(ctx, -16, -7, 2, 3, '#ef4444');
    pRect(ctx, -16, 4, 2, 3, '#ef4444');
    if (ent.yielded && blinkOn) {
      pRect(ctx, -16, ent.targetLaneOffset > 0 ? 5 : -8, 2, 3, '#fde047');
    }
  } else if (ent.kind === 'DELIVERY_MOTO') {
    const isRappi = ent.brand !== 'UBER_EATS';
    const lean = Math.sin(time * 8 + ent.animPhase) * 1.1;
    ctx.translate(0, lean);
    // Scooter body & tires
    outlinedRect(ctx, -10, -3, 20, 6, isRappi ? '#dc2626' : '#1e293b', '#090b10');
    pRect(ctx, 6, -4, 3, 8, '#94a3b8'); // handlebars
    // Helmeted rider
    outlinedRect(ctx, -2, -4, 7, 8, isRappi ? '#f97316' : '#0f172a', '#090b10');
    pRect(ctx, 3, -2, 2, 4, '#38bdf8');
    // Iconic insulated cube backpack ("mochila cubo") behind rider
    if (isRappi) {
      outlinedRect(ctx, -10, -5, 8, 10, '#ff5a1f', '#090b10');
      pRect(ctx, -8, -3, 4, 6, '#ffffff');
    } else {
      outlinedRect(ctx, -10, -5, 8, 10, '#111827', '#090b10');
      pRect(ctx, -8, -4, 4, 8, '#22c55e');
    }
    pRect(ctx, -11, -2, 2, 4, '#ef4444');
  } else {
    // PRIVATE_CAR or PARKED_CAR
    const col = ent.color || '#0284c7';
    const light = shadeHex(col, 1.16);
    pRect(ctx, -12, -9, 6, 18, '#0f172a');
    pRect(ctx, 7, -9, 6, 18, '#0f172a');
    outlinedRect(ctx, -16, -8, 32, 16, col, '#090b10');
    pRect(ctx, 9, -7, 6, 14, light); // hood highlight
    pRect(ctx, 5, -6, 5, 12, '#38bdf8'); // windshield
    pRect(ctx, -12, -6, 4, 12, '#1e3a5f'); // rear window
    outlinedRect(ctx, -7, -6, 12, 12, light, '#0f1219'); // roof
    if (isParked) {
      const hazCol = blinkOn ? '#f59e0b' : '#78350f';
      pRect(ctx, -16, -7, 2, 3, hazCol);
      pRect(ctx, -16, 4, 2, 3, hazCol);
      pRect(ctx, 14, -7, 2, 3, hazCol);
      pRect(ctx, 14, 4, 2, 3, hazCol);
    } else {
      pRect(ctx, -16, -7, 2, 3, '#ef4444');
      pRect(ctx, -16, 4, 2, 3, '#ef4444');
      if (ent.yielded && blinkOn) {
        pRect(ctx, -16, ent.targetLaneOffset > 0 ? 5 : -8, 2, 3, '#fde047');
      }
    }
  }

  ctx.restore();
}

function drawTopDownFireTruck(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  opts: {
    angle: number;
    speedKmh: number;
    braking: boolean;
    hornTimer: number;
    shoutTimer: number;
    shoutText: string;
    invulnTimer: number;
    time: number;
  }
) {
  if (opts.invulnTimer > 0 && Math.floor(opts.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const flashA = Math.floor(opts.time * 12) % 2 === 0;

  // World-space angled golden-hour drop shadow
  ctx.save();
  ctx.translate(wx + 6, wy + 8);
  ctx.rotate(opts.angle);
  ctx.fillStyle = 'rgba(8, 10, 18, 0.45)';
  ctx.fillRect(-27, -13, 54, 26);
  ctx.restore();

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(opts.angle);

  // Subtle headlight beams projecting ahead (+X)
  ctx.fillStyle = 'rgba(254, 249, 195, 0.16)';
  ctx.beginPath();
  ctx.moveTo(25, -8);
  ctx.lineTo(74, -22);
  ctx.lineTo(74, 22);
  ctx.lineTo(25, 8);
  ctx.closePath();
  ctx.fill();

  // Heavy tires peeking slightly from wheel wells
  pRect(ctx, -19, -13, 10, 26, '#0f172a');
  pRect(ctx, 9, -13, 10, 26, '#0f172a');

  // Side mirrors near front cab
  outlinedRect(ctx, 16, -15, 3, 3, '#94a3b8', '#090b10');
  outlinedRect(ctx, 16, 12, 3, 3, '#94a3b8', '#090b10');

  // Main red fire truck apparatus body (52 x 24 facing +X)
  outlinedRect(ctx, -26, -12, 52, 24, '#dc2626', '#090b10');
  // White reflective side stripes
  pRect(ctx, -25, -11, 50, 2, '#f8fafc');
  pRect(ctx, -25, 9, 50, 2, '#f8fafc');

  // Rear hose deck & silver roll-up bezel (-X)
  pRect(ctx, -25, -9, 7, 18, '#64748b');
  pRect(ctx, -24, -7, 4, 14, '#cbd5e1');

  // Bright red roof deck + chrome roof ladder along bottom/side
  outlinedRect(ctx, -18, -9, 28, 18, '#ef4444', '#991b1b');

  // Chrome ladder on upper/right side of deck
  pRect(ctx, -17, 4, 26, 4, '#475569');
  pRect(ctx, -17, 4, 26, 1, '#f8fafc');
  pRect(ctx, -17, 7, 26, 1, '#f8fafc');
  for (let rx = -15; rx <= 7; rx += 4) {
    pRect(ctx, rx, 5, 1, 2, '#e2e8f0');
  }

  // Crisp "BOMBEROS" text along roof center
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 5.5px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOMBEROS', -4, -3);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Forward cab roof + panoramic tinted windshield (+X)
  outlinedRect(ctx, 11, -10, 14, 20, '#ef4444', '#090b10');
  outlinedRect(ctx, 19, -9, 5, 18, '#38bdf8', '#090b10');
  pRect(ctx, 20, -7, 2, 10, '#bae6fd');

  // Front headlights
  pRect(ctx, 25, -9, 2, 4, '#fef08a');
  pRect(ctx, 25, 5, 2, 4, '#fef08a');

  // Rear brake lights (brighter when braking)
  pRect(ctx, -27, -10, 2, 5, opts.braking ? '#fecaca' : '#ef4444');
  pRect(ctx, -27, 5, 2, 5, opts.braking ? '#fecaca' : '#ef4444');

  // Flashing blue/red emergency lightbar on cab roof
  outlinedRect(ctx, 12, -9, 4, 8, flashA ? '#38bdf8' : '#1d4ed8', '#090b10');
  outlinedRect(ctx, 12, 1, 4, 8, flashA ? '#dc2626' : '#f87171', '#090b10');
  ctx.fillStyle = flashA ? 'rgba(56, 189, 248, 0.25)' : 'rgba(239, 68, 68, 0.25)';
  ctx.beginPath();
  ctx.arc(14, flashA ? -5 : 5, 12, 0, Math.PI * 2);
  ctx.fill();

  // Rear strobe lights
  pRect(ctx, -25, -10, 3, 3, flashA ? '#ef4444' : '#38bdf8');
  pRect(ctx, -25, 7, 3, 3, flashA ? '#38bdf8' : '#ef4444');

  // Siren shockwave rings
  if (opts.hornTimer > 0) {
    const wave = Math.max(0, Math.min(1, 1 - opts.hornTimer / 0.7));
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(4, 0, 20 + wave * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(4, 0, 28 + wave * 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // Unrotated speech bubbles above truck in screen/world space
  if (opts.shoutTimer > 0 && opts.shoutText) {
    const bob = Math.round(Math.sin(opts.time * 18) * 2);
    drawSpeechBubble(ctx, wx, wy - 30 + bob, opts.shoutText);
  } else if (opts.hornTimer > 0) {
    drawSpeechBubble(ctx, wx, wy - 30, '¡SIRENA!');
  }
}

export function drawTopDownDrivingScene(
  ctx: CanvasRenderingContext2D,
  state: TopDownDrivingRenderState
): void {
  const {
    playerX,
    playerY,
    playerAngle,
    speedKmh,
    braking,
    hornTimer,
    shoutTimer,
    shoutText,
    invulnTimer,
    time,
    cameraX,
    cameraY,
    distance,
    targetDistance,
    trackPoints,
    props,
    traffic,
    sampleTrackAtDist,
  } = state;

  // 1. Lush sunlit hillside grass background
  ctx.fillStyle = '#4e7d32';
  ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

  // World-space grass patches & tiny daisies matching reference aesthetic
  ctx.save();
  ctx.translate(-Math.round(cameraX), -Math.round(cameraY));

  const cellSize = 180;
  const startCellX = Math.floor(cameraX / cellSize) - 1;
  const endCellX = Math.floor((cameraX + V_WIDTH) / cellSize) + 1;
  const startCellY = Math.floor(cameraY / cellSize) - 1;
  const endCellY = Math.floor((cameraY + V_HEIGHT) / cellSize) + 1;

  for (let cy = startCellY; cy <= endCellY; cy++) {
    for (let cx = startCellX; cx <= endCellX; cx++) {
      const h = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453);
      const frac = h - Math.floor(h);
      const bx = cx * cellSize;
      const by = cy * cellSize;
      // Soft rolling sunlit grass contour patch
      ctx.fillStyle = frac > 0.5 ? '#5d913b' : '#436e2a';
      ctx.beginPath();
      ctx.ellipse(bx + 90 + (frac - 0.5) * 40, by + 85, 64, 42, frac * Math.PI, 0, Math.PI * 2);
      ctx.fill();

      // Tiny white hillside daisies & red wildflower dots
      for (let f = 0; f < 4; f++) {
        const fh = Math.abs(Math.sin((cx + f * 3.1) * 19.3 + (cy - f * 1.7) * 41.7) * 9137.3);
        const fFrac = fh - Math.floor(fh);
        const fx = bx + 20 + ((fh * 137) % 145);
        const fy = by + 20 + ((fh * 293) % 145);
        if (fFrac < 0.72) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(fx) - 1, Math.round(fy), 3, 2);
          ctx.fillRect(Math.round(fx), Math.round(fy) - 1, 2, 3);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(Math.round(fx), Math.round(fy), 3, 3);
        }
      }
    }
  }

  // 2. Winding Hill-Climb Road (multi-pass smooth rounded spline strokes)
  if (trackPoints.length >= 2) {
    const traceSpline = () => {
      ctx.beginPath();
      ctx.moveTo(trackPoints[0].x, trackPoints[0].y);
      for (let i = 1; i < trackPoints.length; i++) {
        ctx.lineTo(trackPoints[i].x, trackPoints[i].y);
      }
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Deep earth border
    traceSpline();
    ctx.strokeStyle = '#6c2e1b';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2 + 30;
    ctx.stroke();

    // Reddish-brown compacted dirt verges
    traceSpline();
    ctx.strokeStyle = '#924528';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2 + 24;
    ctx.stroke();

    // Crisp outer curb edge
    traceSpline();
    ctx.strokeStyle = '#26242d';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2 + 4;
    ctx.stroke();

    // Light gray outer shoulder lines
    traceSpline();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2;
    ctx.stroke();

    // Main asphalt road surface
    traceSpline();
    ctx.strokeStyle = '#484450';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2 - 6;
    ctx.stroke();

    // Subtle sunlit center wear path
    traceSpline();
    ctx.strokeStyle = '#534f5c';
    ctx.lineWidth = TOPDOWN_ROAD_HALF_W * 2 - 26;
    ctx.stroke();

    // 3-lane dashed dividers (-20 and +20 px offsets)
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.52)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 14]);
    for (const laneOff of [-20, 20]) {
      ctx.beginPath();
      for (let i = 0; i < trackPoints.length; i++) {
        const pt = trackPoints[i];
        const lx = pt.x + pt.nx * laneOff;
        const ly = pt.y + pt.ny * laneOff;
        if (i === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Red-and-white striped apex curbs on curve insides
    for (let i = 1; i < trackPoints.length; i++) {
      const p0 = trackPoints[i - 1];
      const p1 = trackPoints[i];
      const avgCurv = (p0.curvature + p1.curvature) * 0.5;
      if (Math.abs(avgCurv) < 0.0019) continue;
      if (
        Math.max(p0.x, p1.x) < cameraX - 100 ||
        Math.min(p0.x, p1.x) > cameraX + V_WIDTH + 100 ||
        Math.max(p0.y, p1.y) < cameraY - 100 ||
        Math.min(p0.y, p1.y) > cameraY + V_HEIGHT + 100
      ) {
        continue;
      }

      const side = avgCurv > 0 ? 1 : -1;
      const rIn = TOPDOWN_ROAD_HALF_W - 3;
      const rOut = TOPDOWN_ROAD_HALF_W + 6;
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(p0.x + p0.nx * side * rIn, p0.y + p0.ny * side * rIn);
      ctx.lineTo(p0.x + p0.nx * side * rOut, p0.y + p0.ny * side * rOut);
      ctx.lineTo(p1.x + p1.nx * side * rOut, p1.y + p1.ny * side * rOut);
      ctx.lineTo(p1.x + p1.nx * side * rIn, p1.y + p1.ny * side * rIn);
      ctx.closePath();
      ctx.fill();
    }

    // Wooden roadside guardrails along outer curve shoulders (with directional cast shadows)
    for (let i = 1; i < trackPoints.length; i++) {
      const p0 = trackPoints[i - 1];
      const p1 = trackPoints[i];
      const avgCurv = (p0.curvature + p1.curvature) * 0.5;
      if (Math.abs(avgCurv) < 0.0014) continue;
      if (
        Math.max(p0.x, p1.x) < cameraX - 100 ||
        Math.min(p0.x, p1.x) > cameraX + V_WIDTH + 100 ||
        Math.max(p0.y, p1.y) < cameraY - 100 ||
        Math.min(p0.y, p1.y) > cameraY + V_HEIGHT + 100
      ) {
        continue;
      }

      const outerSide = avgCurv > 0 ? -1 : 1;
      const rFence = TOPDOWN_ROAD_HALF_W + 13;
      const fx0 = p0.x + p0.nx * outerSide * rFence;
      const fy0 = p0.y + p0.ny * outerSide * rFence;
      const fx1 = p1.x + p1.nx * outerSide * rFence;
      const fy1 = p1.y + p1.ny * outerSide * rFence;

      // Shadow
      ctx.strokeStyle = 'rgba(10, 14, 24, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx0 + 5, fy0 + 7);
      ctx.lineTo(fx1 + 5, fy1 + 7);
      ctx.stroke();

      // Timber beam
      ctx.strokeStyle = '#7c4322';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx0, fy0);
      ctx.lineTo(fx1, fy1);
      ctx.stroke();

      ctx.strokeStyle = '#a86036';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx0, fy0 - 1);
      ctx.lineTo(fx1, fy1 - 1);
      ctx.stroke();

      if (i % 2 === 0) {
        outlinedRect(ctx, fx0 - 2.5, fy0 - 2.5, 5, 5, '#683519', '#0f1219');
      }
    }
  }

  // 2.5 Start stencil & Summit Finish Casona Gate
  if (trackPoints.length > 0) {
    const startPt = trackPoints[2] ?? trackPoints[0];
    ctx.save();
    ctx.translate(startPt.x, startPt.y);
    ctx.rotate(startPt.angle + Math.PI / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('▲ SUBIDA CERRO ▲', 0, 0);
    ctx.restore();

    const finishPt = sampleTrackAtDist(targetDistance);
    if (
      finishPt.x > cameraX - 240 &&
      finishPt.x < cameraX + V_WIDTH + 240 &&
      finishPt.y > cameraY - 240 &&
      finishPt.y < cameraY + V_HEIGHT + 240
    ) {
      ctx.save();
      ctx.translate(finishPt.x, finishPt.y);
      ctx.rotate(finishPt.angle + Math.PI / 2);
      const squares = 10;
      const sqW = (TOPDOWN_ROAD_HALF_W * 2 - 8) / squares;
      for (let s = 0; s < squares; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-TOPDOWN_ROAD_HALF_W + 4 + s * sqW, -6, sqW, 6);
        ctx.fillStyle = s % 2 === 1 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-TOPDOWN_ROAD_HALF_W + 4 + s * sqW, 0, sqW, 6);
      }
      pRect(ctx, -38, -22, 76, 13, '#dc2626');
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('META · CASONA', 0, -13);
      ctx.restore();

      // Burning Casona roof beacon right past finish line
      const endPt = trackPoints[trackPoints.length - 1];
      const cx = endPt.x;
      const cy = endPt.y - 36;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.42)';
      ctx.fillRect(cx - 42, cy - 18, 92, 54);
      outlinedRect(ctx, cx - 46, cy - 26, 92, 52, '#7f1d1d', '#090b10');
      pRect(ctx, cx - 44, cy - 24, 88, 22, '#991b1b');
      pRect(ctx, cx - 44, cy - 1, 88, 2, '#450a0a');
      // Animated fire glow & rising smoke puffs
      for (let f = 0; f < 5; f++) {
        const fx = cx - 28 + f * 14;
        const flicker = Math.sin(time * 14 + f * 1.9) * 3;
        ctx.fillStyle = f % 2 === 0 ? '#f97316' : '#facc15';
        ctx.beginPath();
        ctx.arc(fx, cy + flicker * 0.4, 9 + flicker * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
        ctx.beginPath();
        ctx.arc(fx + Math.sin(time * 3 + f) * 6, cy - 14 - ((time * 24 + f * 7) % 24), 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 3. Hillside Valparaíso Houses, Pine Trees & Timber Logs (culled to viewport)
  for (const prop of props) {
    if (
      prop.x < cameraX - 90 ||
      prop.x > cameraX + V_WIDTH + 90 ||
      prop.y < cameraY - 90 ||
      prop.y > cameraY + V_HEIGHT + 90
    ) {
      continue;
    }

    if (prop.kind === 'HOUSE') {
      const w = prop.size;
      const h = Math.round(prop.size * 0.72);
      // Angled shadow
      ctx.save();
      ctx.translate(prop.x + 7, prop.y + 9);
      ctx.rotate(prop.angle);
      ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();

      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle);
      outlinedRect(ctx, -w / 2, -h / 2, w, h, prop.color, '#0f1219');
      // Corrugated roof ridge + skylight/chimney
      pRect(ctx, -w / 2 + 2, -2, w - 4, 4, shadeHex(prop.color, 0.7));
      pRect(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, 3, shadeHex(prop.color, 1.18));
      outlinedRect(ctx, w / 4 - 4, -h / 4 - 2, 7, 7, '#cbd5e1', '#0f1219');
      ctx.restore();
    } else if (prop.kind === 'LOGS') {
      ctx.save();
      ctx.translate(prop.x + 5, prop.y + 7);
      ctx.rotate(prop.angle);
      ctx.fillStyle = 'rgba(10, 14, 24, 0.35)';
      ctx.fillRect(-14, -8, 28, 16);
      ctx.restore();

      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle);
      outlinedRect(ctx, -14, -7, 28, 5, '#78350f', '#090b10');
      outlinedRect(ctx, -14, -1, 28, 5, '#92400e', '#090b10');
      outlinedRect(ctx, -12, -4, 24, 5, '#b45309', '#090b10');
      ctx.restore();
    } else if (prop.kind === 'BUSH') {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.28)';
      ctx.beginPath();
      ctx.arc(prop.x + 4, prop.y + 5, prop.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = prop.color;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, prop.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // PINE_TREE with layered green sunlit canopy & cast shadow
      const r = prop.size;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.34)';
      ctx.beginPath();
      ctx.arc(prop.x + 8, prop.y + 11, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = prop.color;
      ctx.beginPath();
      ctx.arc(prop.x - 1, prop.y - 1, r * 0.78, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = shadeHex(prop.color, 1.18);
      ctx.beginPath();
      ctx.arc(prop.x - r * 0.22, prop.y - r * 0.22, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Road Traffic along the spline
  for (const ent of traffic) {
    const pt = sampleTrackAtDist(ent.trackDist);
    const wx = pt.x + pt.nx * ent.laneOffset;
    const wy = pt.y + pt.ny * ent.laneOffset;
    if (
      wx < cameraX - 80 ||
      wx > cameraX + V_WIDTH + 80 ||
      wy < cameraY - 80 ||
      wy > cameraY + V_HEIGHT + 80
    ) {
      continue;
    }
    drawTopDownTrafficCar(ctx, ent, wx, wy, pt.angle, time);
  }

  // 5. Player BOMBEROS Fire Truck
  drawTopDownFireTruck(ctx, playerX, playerY, {
    angle: playerAngle,
    speedKmh,
    braking,
    hornTimer,
    shoutTimer,
    shoutText,
    invulnTimer,
    time,
  });

  ctx.restore();

  // 6. Subtle warm golden-hour sunlight rays from top-left
  ctx.save();
  const sunGrad = ctx.createLinearGradient(0, 0, V_WIDTH * 0.75, V_HEIGHT * 0.75);
  sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.10)');
  sunGrad.addColorStop(0.55, 'rgba(254, 240, 138, 0.02)');
  sunGrad.addColorStop(1, 'rgba(15, 23, 42, 0.08)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);
  ctx.restore();

  // 7. Compact Arcade Course Minimap (bottom-right)
  if (trackPoints.length >= 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of trackPoints) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const mapW = 72;
    const mapH = 104;
    const mx = V_WIDTH - mapW - 10;
    const my = V_HEIGHT - mapH - 10;
    const pad = 10;
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const scale = Math.min((mapW - pad * 2) / spanX, (mapH - pad * 2) / spanY);
    const offX = mx + mapW / 2 - ((minX + maxX) / 2) * scale;
    const offY = my + mapH / 2 - ((minY + maxY) / 2) * scale;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mapW, mapH);

    // Track outline
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < trackPoints.length; i++) {
      const px = offX + trackPoints[i].x * scale;
      const py = offY + trackPoints[i].y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Summit marker
    const fin = sampleTrackAtDist(targetDistance);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(Math.round(offX + fin.x * scale) - 3, Math.round(offY + fin.y * scale) - 3, 6, 6);

    // Player blinking red dot
    const pDotX = Math.round(offX + playerX * scale);
    const pDotY = Math.round(offY + playerY * scale);
    ctx.fillStyle = Math.floor(time * 8) % 2 === 0 ? '#ef4444' : '#ffffff';
    ctx.beginPath();
    ctx.arc(pDotX, pDotY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}



