import { GROUND_Y, SIDEWALK_Y, V_HEIGHT, V_WIDTH } from './sprites';
import { LevelBiome } from './types';

export type WeatherPhase = 'CLEAR' | 'DRIZZLE' | 'HEAVY_FOG';

interface FogWisp {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  baseAlpha: number;
  phase: number;
  layer: 'FAR' | 'NEAR';
  threshold: number;
}

interface RainDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  baseAlpha: number;
  splashY: number;
  threshold: number;
}

interface RainSplash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  active: boolean;
}

const EXTERIOR_CYCLE: Array<{ phase: WeatherPhase; duration: number; fog: number; rain: number; overcast: number }> = [
  { phase: 'CLEAR', duration: 15, fog: 0.06, rain: 0.0, overcast: 0.0 },
  { phase: 'DRIZZLE', duration: 17, fog: 0.45, rain: 0.62, overcast: 0.35 },
  { phase: 'HEAVY_FOG', duration: 17, fog: 1.0, rain: 0.16, overcast: 0.68 },
];

export class WeatherSystem {
  private fogs: FogWisp[] = [];
  private drops: RainDrop[] = [];
  private splashes: RainSplash[] = [];

  private isInterior = false;
  private biome: LevelBiome = 'URBAN';
  private tintColor = '#e2e8f0';
  private groundTintColor = '#cbd5e1';
  private time = 0;

  // Dynamic weather cycle state
  private cycleIdx = 0;
  private phaseTimer = 15;
  private fogDensity = 0.1;
  private rainDensity = 0.0;
  private overcastMix = 0.0;

  constructor() {
    const totalFogs = 34;
    for (let i = 0; i < totalFogs; i++) {
      this.fogs.push({
        x: 0,
        y: 0,
        width: 80,
        height: 14,
        vx: -14,
        baseAlpha: 0.09,
        phase: 0,
        layer: 'FAR',
        threshold: i / totalFogs,
      });
    }

    const totalDrops = 110;
    for (let i = 0; i < totalDrops; i++) {
      this.drops.push({
        x: 0,
        y: 0,
        vx: -60,
        vy: 300,
        len: 8,
        baseAlpha: 0.45,
        splashY: GROUND_Y,
        threshold: i / totalDrops,
      });
    }

    for (let i = 0; i < 48; i++) {
      this.splashes.push({
        x: 0,
        y: 0,
        life: 0,
        maxLife: 0.14,
        active: false,
      });
    }
  }

  public configureForLevel(levelIndex: number, isInterior: boolean, biome: LevelBiome = 'URBAN'): void {
    this.isInterior = isInterior;
    this.biome = biome;
    this.time = 0;

    for (const s of this.splashes) s.active = false;

    if (isInterior) {
      // Interior: Dynamic smoke/haze surges, zero rain
      this.cycleIdx = 2;
      this.phaseTimer = 14;
      this.fogDensity = 0.65;
      this.rainDensity = 0;
      this.overcastMix = 0.25;
      this.tintColor = '#78716c';
      this.groundTintColor = '#a8a29e';
    } else if (biome === 'FOREST' || biome === 'WUI') {
      // Wildland / WUI fire weather: warm drifting smoke & canyon ash haze, zero rain
      this.cycleIdx = 2;
      this.phaseTimer = 18;
      this.fogDensity = biome === 'FOREST' ? 0.78 : 0.56;
      this.rainDensity = 0;
      this.overcastMix = biome === 'FOREST' ? 0.55 : 0.36;
      this.tintColor = biome === 'FOREST' ? '#9a7b67' : '#d6b89c';
      this.groundTintColor = biome === 'FOREST' ? '#a8a29e' : '#cbd5e1';
    } else {
      // Start each exterior urban stage at a distinct point in the CLEAR -> DRIZZLE -> HEAVY_FOG cycle
      const startCycle = levelIndex % EXTERIOR_CYCLE.length;
      this.cycleIdx = startCycle;
      const initial = EXTERIOR_CYCLE[startCycle];
      this.phaseTimer = initial.duration;
      this.fogDensity = initial.fog;
      this.rainDensity = initial.rain;
      this.overcastMix = initial.overcast;
      this.tintColor = levelIndex === 2 ? '#fed7aa' : '#e2e8f0';
      this.groundTintColor = '#cbd5e1';
    }

    for (let i = 0; i < this.fogs.length; i++) {
      const f = this.fogs[i];
      const isNear = i % 3 === 0;
      f.layer = isNear ? 'NEAR' : 'FAR';
      f.x = Math.random() * (V_WIDTH + 200) - 100;
      f.y = isInterior
        ? 56 + Math.random() * (SIDEWALK_Y - 72)
        : isNear
          ? SIDEWALK_Y - 28 + Math.random() * 48
          : 44 + Math.random() * 175;
      f.width = isNear ? 96 + Math.random() * 96 : 82 + Math.random() * 96;
      f.height = isNear ? 14 + Math.random() * 12 : 12 + Math.random() * 12;
      f.vx = isInterior
        ? (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 10)
        : biome === 'FOREST' || biome === 'WUI'
          ? -(18 + Math.random() * 24)
          : -(11 + Math.random() * 19);
      f.baseAlpha = isInterior
        ? 0.09 + Math.random() * 0.07
        : biome === 'FOREST'
          ? 0.1 + Math.random() * 0.07
          : isNear
            ? 0.09 + Math.random() * 0.07
            : 0.08 + Math.random() * 0.06;
      f.phase = Math.random() * Math.PI * 2;
    }

    for (const d of this.drops) {
      d.x = Math.random() * (V_WIDTH + 120) - 40;
      d.y = Math.random() * V_HEIGHT;
      const speedScale = 0.85 + Math.random() * 0.35;
      d.vx = -56 * speedScale;
      d.vy = 285 * speedScale;
      d.len = 6 + Math.floor(Math.random() * 5);
      d.baseAlpha = 0.32 + Math.random() * 0.24;
      d.splashY = SIDEWALK_Y + 4 + Math.random() * (V_HEIGHT - SIDEWALK_Y - 12);
    }
  }

  public getCurrentPhase(): WeatherPhase {
    return EXTERIOR_CYCLE[this.cycleIdx].phase;
  }

  public update(dt: number, cameraDeltaX: number): void {
    this.time += dt;

    // Advance dynamic weather cycle and crossfade intensities smoothly
    if (this.isInterior) {
      const targetSmoke = 0.52 + Math.sin(this.time * 0.35) * 0.35;
      this.fogDensity += (targetSmoke - this.fogDensity) * Math.min(1, dt * 0.8);
      this.rainDensity = 0;
      this.overcastMix = 0.2;
    } else if (this.biome === 'FOREST' || this.biome === 'WUI') {
      const baseHaze = this.biome === 'FOREST' ? 0.68 : 0.45;
      const targetSmoke = baseHaze + Math.sin(this.time * 0.25) * 0.25;
      this.fogDensity += (targetSmoke - this.fogDensity) * Math.min(1, dt * 0.6);
      this.rainDensity = 0;
      this.overcastMix = this.biome === 'FOREST' ? 0.48 : 0.3;
    } else {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.cycleIdx = (this.cycleIdx + 1) % EXTERIOR_CYCLE.length;
        this.phaseTimer = EXTERIOR_CYCLE[this.cycleIdx].duration;
      }
      const target = EXTERIOR_CYCLE[this.cycleIdx];
      const blend = Math.min(1, dt * 0.45); // ~2.5-3.5s organic weather crossfade
      this.fogDensity += (target.fog - this.fogDensity) * blend;
      this.rainDensity += (target.rain - this.rainDensity) * blend;
      this.overcastMix += (target.overcast - this.overcastMix) * blend;
    }

    for (const f of this.fogs) {
      const parallax = f.layer === 'NEAR' ? 0.85 : 0.35;
      f.x += f.vx * dt - cameraDeltaX * parallax;
      if (f.x + f.width < -90) {
        f.x = V_WIDTH + 60 + Math.random() * 40;
      } else if (f.x > V_WIDTH + 100) {
        f.x = -f.width - 40;
      }
    }

    if (this.rainDensity > 0.02 && !this.isInterior) {
      for (const d of this.drops) {
        if (d.threshold > this.rainDensity) continue;
        d.x += d.vx * dt - cameraDeltaX * 0.95;
        d.y += d.vy * dt;

        if (d.y >= d.splashY) {
          this.spawnSplash(d.x, d.splashY, Math.min(1, (this.rainDensity - d.threshold) * 3));
          d.y = -12 - Math.random() * 24;
          d.x = Math.random() * (V_WIDTH + 140) - 20;
        }

        if (d.x < -60) {
          d.x += V_WIDTH + 120;
        } else if (d.x > V_WIDTH + 80) {
          d.x -= V_WIDTH + 120;
        }
      }
    }

    for (const s of this.splashes) {
      if (!s.active) continue;
      s.x -= cameraDeltaX;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }
  }

  private spawnSplash(x: number, y: number, intensity: number): void {
    if (x < -10 || x > V_WIDTH + 10 || intensity <= 0.1) return;
    for (const s of this.splashes) {
      if (!s.active) {
        s.x = x;
        s.y = y;
        s.life = 0.14;
        s.maxLife = 0.14;
        s.active = true;
        return;
      }
    }
  }

  /**
   * Subtle overcast coastal haze tint over distant sky/hills during drizzle & heavy fog
   */
  public renderSkyOverlay(ctx: CanvasRenderingContext2D): void {
    if (this.isInterior || this.overcastMix <= 0.01) return;
    ctx.save();
    ctx.fillStyle = this.biome === 'FOREST' ? '#9a3412' : this.biome === 'WUI' ? '#ea580c' : '#cbd5e1';
    ctx.globalAlpha = this.overcastMix * (this.biome === 'URBAN' ? 0.24 : 0.16);
    ctx.fillRect(0, 0, V_WIDTH, SIDEWALK_Y);
    ctx.restore();
  }

  /**
   * Distant harbor camanchaca fog drifting behind buildings/characters
   */
  public renderBackgroundFog(ctx: CanvasRenderingContext2D): void {
    if (this.fogDensity <= 0.02) return;
    ctx.save();
    for (const f of this.fogs) {
      if (f.layer !== 'FAR' || f.threshold > this.fogDensity) continue;
      const fade = Math.min(1, (this.fogDensity - f.threshold) * 3.5);
      const swayY = Math.round(Math.sin(this.time * 0.9 + f.phase) * 3);
      const x = Math.round(f.x);
      const y = Math.round(f.y + swayY);
      const w = Math.round(f.width);
      const h = Math.round(f.height);

      const alpha = f.baseAlpha * fade * (0.75 + this.fogDensity * 0.55);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.tintColor;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillRect(x + 12, y - 4, Math.max(20, w - 24), 4);
      ctx.fillRect(x + 8, y + h, Math.max(20, w - 16), 3);
    }
    ctx.restore();
  }

  /**
   * Foreground street mist, coastal drizzle streaks, and sidewalk splashes
   */
  public renderForegroundWeather(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Subtle dense-fog street atmosphere veil during HEAVY_FOG
    if (!this.isInterior && this.fogDensity > 0.55) {
      ctx.fillStyle = this.groundTintColor;
      ctx.globalAlpha = Math.min(0.14, (this.fogDensity - 0.55) * 0.3);
      ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    }

    // Near-ground mist wisps
    if (this.fogDensity > 0.02) {
      for (const f of this.fogs) {
        if (f.layer !== 'NEAR' || f.threshold > this.fogDensity) continue;
        const fade = Math.min(1, (this.fogDensity - f.threshold) * 3.5);
        const swayY = Math.round(Math.sin(this.time * 1.1 + f.phase) * 2);
        const x = Math.round(f.x);
        const y = Math.round(f.y + swayY);
        const w = Math.round(f.width);
        const h = Math.round(f.height);

        const alpha = f.baseAlpha * fade * (0.7 + this.fogDensity * 0.6);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.groundTintColor;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillRect(x + 14, y - 3, Math.max(18, w - 28), 3);
      }
    }

    // Crisp 16-bit stepped diagonal drizzle streaks
    if (this.rainDensity > 0.02 && !this.isInterior) {
      ctx.fillStyle = '#bae6fd';
      for (const d of this.drops) {
        if (d.threshold > this.rainDensity) continue;
        const fade = Math.min(1, (this.rainDensity - d.threshold) * 3);
        const x = Math.round(d.x);
        const y = Math.round(d.y);
        if (x < -10 || x > V_WIDTH + 10) continue;
        ctx.globalAlpha = d.baseAlpha * fade;
        const half = Math.floor(d.len / 2);
        ctx.fillRect(x, y, 1, half);
        ctx.fillRect(x - 1, y + half, 1, d.len - half);
      }

      // Ground raindrop splashes on sidewalk & street
      ctx.fillStyle = '#e0f2fe';
      for (const s of this.splashes) {
        if (!s.active) continue;
        const progress = 1 - s.life / s.maxLife;
        const spread = 1 + Math.round(progress * 3);
        ctx.globalAlpha = (s.life / s.maxLife) * 0.55;
        const sx = Math.round(s.x);
        const sy = Math.round(s.y);
        ctx.fillRect(sx - spread, sy - 1, 2, 1);
        ctx.fillRect(sx + spread - 1, sy - 1, 2, 1);
      }
    }

    ctx.restore();
  }
}
