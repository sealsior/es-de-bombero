// Procedural 16-bit Retro Web Audio Synthesizer for ES DE BOMBERO

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private hoseSource: AudioBufferSourceNode | null = null;
  private hoseGain: GainNode | null = null;
  private hoseFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lowAirCooldown = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.35;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.35, this.ctx.currentTime, 0.02);
    }
    if (mute) {
      this.setHoseSpraying(false);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setHoseSpraying(active: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.noiseBuffer) {
      if (active) this.ensureContext();
      return;
    }
    if (this.muted) active = false;

    if (active) {
      if (!this.hoseSource) {
        this.hoseSource = ctx.createBufferSource();
        this.hoseSource.buffer = this.noiseBuffer;
        this.hoseSource.loop = true;

        this.hoseFilter = ctx.createBiquadFilter();
        this.hoseFilter.type = 'bandpass';
        this.hoseFilter.frequency.value = 1150;
        this.hoseFilter.Q.value = 0.85;

        this.hoseGain = ctx.createGain();
        this.hoseGain.gain.value = 0.001;

        this.hoseSource.connect(this.hoseFilter);
        this.hoseFilter.connect(this.hoseGain);
        this.hoseGain.connect(this.masterGain);
        this.hoseSource.start();
      }
      if (this.hoseGain) {
        this.hoseGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.03);
      }
    } else if (this.hoseGain) {
      this.hoseGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.25,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume = 0.25): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  public playJump(): void {
    this.playTone(190, 480, 0.13, 'square', 0.18);
  }

  public playToolSelect(): void {
    this.playTone(520, 740, 0.06, 'triangle', 0.16);
  }

  public playAxeSwing(): void {
    this.playNoiseBurst(0.09, 1800, 0.2);
    this.playTone(320, 120, 0.09, 'sawtooth', 0.14);
  }

  public playHalliganSwing(): void {
    this.playNoiseBurst(0.08, 2400, 0.22);
    this.playTone(460, 170, 0.11, 'square', 0.16);
  }

  public playMetalImpact(): void {
    this.playTone(980, 620, 0.12, 'square', 0.24);
    this.playTone(1480, 880, 0.09, 'triangle', 0.2, 0.015);
    this.playNoiseBurst(0.08, 3200, 0.22);
  }

  public playBreakObstacle(): void {
    this.playNoiseBurst(0.22, 1400, 0.34);
    this.playTone(260, 75, 0.22, 'sawtooth', 0.25);
    this.playTone(720, 340, 0.14, 'square', 0.18, 0.03);
  }

  public playExtinguish(): void {
    this.playNoiseBurst(0.18, 2800, 0.22);
    this.playTone(440, 880, 0.14, 'triangle', 0.2);
  }

  public playRescue(isKitten: boolean): void {
    if (isKitten) {
      // Cute 16-bit meow + chime
      this.playTone(780, 960, 0.08, 'triangle', 0.22, 0);
      this.playTone(960, 660, 0.12, 'triangle', 0.22, 0.08);
      this.playTone(1046, 1046, 0.12, 'square', 0.16, 0.22);
      this.playTone(1318, 1318, 0.18, 'square', 0.18, 0.32);
    } else {
      // Heroic rescue arpeggio
      this.playTone(523, 523, 0.09, 'square', 0.2, 0);
      this.playTone(659, 659, 0.09, 'square', 0.2, 0.09);
      this.playTone(784, 784, 0.09, 'square', 0.2, 0.18);
      this.playTone(1046, 1046, 0.22, 'square', 0.22, 0.27);
    }
  }

  public playPickup(isAir: boolean): void {
    if (isAir) {
      this.playNoiseBurst(0.14, 3400, 0.16);
      this.playTone(440, 660, 0.1, 'triangle', 0.2, 0);
      this.playTone(660, 880, 0.14, 'triangle', 0.22, 0.09);
    } else {
      this.playTone(587, 587, 0.07, 'square', 0.18, 0);
      this.playTone(880, 880, 0.13, 'square', 0.2, 0.07);
    }
  }

  public playHurt(): void {
    this.playTone(210, 80, 0.24, 'sawtooth', 0.3);
    this.playNoiseBurst(0.16, 900, 0.24);
  }

  public playAgitatorPush(): void {
    this.playTone(280, 150, 0.11, 'triangle', 0.18);
  }

  public playSiren(): void {
    // Chilean Bomberos classic two-tone / rising siren burst
    this.playTone(560, 820, 0.25, 'sawtooth', 0.16, 0);
    this.playTone(820, 560, 0.25, 'sawtooth', 0.16, 0.25);
    this.playTone(560, 820, 0.25, 'sawtooth', 0.14, 0.5);
  }

  public playTwoToneSiren(): void {
    // Classic Chilean Bomberos two-tone emergency siren ("ta-ti / ta-to" hi-lo horns)
    const steps = [
      { freq: 587.33, delay: 0.0, dur: 0.17 },
      { freq: 440.0, delay: 0.17, dur: 0.17 },
      { freq: 587.33, delay: 0.34, dur: 0.17 },
      { freq: 440.0, delay: 0.51, dur: 0.19 },
    ];
    for (const s of steps) {
      this.playTone(s.freq, s.freq * 0.995, s.dur, 'sawtooth', 0.2, s.delay);
      this.playTone(s.freq * 1.005, s.freq, s.dur, 'triangle', 0.16, s.delay);
    }
  }

  public playTruckBump(): void {
    this.playNoiseBurst(0.18, 1200, 0.28);
    this.playTone(170, 62, 0.22, 'sawtooth', 0.28, 0);
    this.playTone(520, 240, 0.1, 'square', 0.15, 0.02);
  }

  public playSonarPing(): void {
    // Classic submarine sonar ping + subtle harmonic echo
    this.playTone(1320, 1300, 0.36, 'sine', 0.22, 0);
    this.playTone(1320, 1295, 0.34, 'triangle', 0.1, 0.24);
  }

  public playDiveKick(): void {
    this.playNoiseBurst(0.11, 680, 0.14);
    this.playTone(220, 140, 0.12, 'sine', 0.14, 0);
  }

  public playLiftBagInflate(): void {
    this.playNoiseBurst(0.24, 2400, 0.2);
    this.playTone(260, 620, 0.26, 'triangle', 0.2, 0.02);
  }

  public playDogBark(): void {
    this.playTone(340, 520, 0.06, 'sawtooth', 0.17, 0);
    this.playTone(460, 260, 0.08, 'square', 0.16, 0.05);
    this.playTone(360, 540, 0.06, 'sawtooth', 0.16, 0.16);
    this.playTone(480, 250, 0.09, 'square', 0.15, 0.21);
  }

  public playGeophonePing(foundLife: boolean): void {
    this.playTone(180, 110, 0.16, 'sine', 0.2, 0);
    if (foundLife) {
      this.playTone(880, 920, 0.09, 'triangle', 0.2, 0.12);
      this.playTone(1175, 1175, 0.14, 'triangle', 0.22, 0.22);
    } else {
      this.playTone(360, 280, 0.12, 'triangle', 0.12, 0.12);
    }
  }

  public playShoringHammer(): void {
    this.playNoiseBurst(0.1, 1400, 0.22);
    this.playTone(280, 130, 0.1, 'square', 0.2, 0);
    this.playTone(620, 480, 0.08, 'triangle', 0.14, 0.07);
  }

  public playJackhammer(): void {
    this.playNoiseBurst(0.11, 2200, 0.24);
    this.playTone(145, 95, 0.09, 'sawtooth', 0.22, 0);
    this.playTone(165, 90, 0.08, 'square', 0.16, 0.06);
  }

  public playQuakeRumble(isHeavy: boolean): void {
    this.playNoiseBurst(isHeavy ? 0.55 : 0.28, isHeavy ? 320 : 480, isHeavy ? 0.34 : 0.2);
    this.playTone(isHeavy ? 95 : 130, 42, isHeavy ? 0.55 : 0.3, 'sawtooth', isHeavy ? 0.26 : 0.15, 0);
  }

  public updateLowAirBeep(dt: number, airPct: number): void {
    if (airPct > 24 || airPct <= 0) {
      this.lowAirCooldown = 0;
      return;
    }
    this.lowAirCooldown -= dt;
    if (this.lowAirCooldown <= 0) {
      this.playTone(1180, 1180, 0.07, 'square', 0.12);
      this.lowAirCooldown = airPct < 12 ? 0.45 : 0.9;
    }
  }

  public playRadioDispatch(): void {
    this.setHoseSpraying(false);
    // Walkie-talkie squelch burst + classic two-tone dispatch roger beep
    this.playNoiseBurst(0.08, 3600, 0.16);
    this.playTone(1320, 1320, 0.07, 'square', 0.16, 0.09);
    this.playTone(1760, 1760, 0.11, 'square', 0.18, 0.17);
  }

  public playStageClear(): void {
    this.setHoseSpraying(false);
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.33, 0.48, 0.6];
    const durs = [0.1, 0.1, 0.1, 0.14, 0.1, 0.35];
    notes.forEach((n, i) => {
      this.playTone(n, n, durs[i], 'square', 0.22, times[i]);
    });
  }

  public playGameOver(): void {
    this.setHoseSpraying(false);
    const notes = [392, 349.23, 329.63, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.24, 'sawtooth', 0.2, i * 0.23);
    });
  }
}

export const soundFX = new RetroAudioEngine();
