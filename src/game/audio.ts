import { WeaponCategory } from './types';

class YosAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicMode: 'none' | 'lobby' | 'battle' = 'none';
  private muted = false;
  private masterVol = 0.65;
  private sfxVol = 0.8;
  private musicVol = 0.15;
  private noteIndex = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public configure(opts: { muted: boolean; master: number; sfx: number; music: number }) {
    this.muted = opts.muted;
    this.masterVol = opts.master;
    this.sfxVol = opts.sfx;
    this.musicVol = opts.music;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVol, this.ctx.currentTime, 0.08);
    }
    if (this.muted) {
      this.stopMusic();
    }
  }

  public unlock() {
    this.ensureContext();
  }

  public startMusic(mode: 'lobby' | 'battle') {
    if (this.musicMode === mode && this.musicTimer !== null) return;
    this.stopMusic();
    if (this.muted || this.musicVol <= 0.005) return;
    this.ensureContext();
    this.musicMode = mode;
    this.noteIndex = 0;

    if (mode === 'lobby') {
      // Original 100% royalty-free YOSBROS Lobby Theme ("Shadow Horizon")
      // Key: D Minor | Dark atmospheric synth-rock vibe | Mixed softly for background listening
      const stepMs = 285; // ~105 BPM 8th-note groove
      const chords: Array<{ bass: number; pad: number[] }> = [
        { bass: 73.42, pad: [146.83, 220.0, 261.63, 349.23] }, // Dm7
        { bass: 58.27, pad: [116.54, 174.61, 220.0, 293.66] }, // Bbmaj7
        { bass: 49.0, pad: [146.83, 196.0, 233.08, 349.23] }, // Gm7
        { bass: 55.0, pad: [110.0, 164.81, 220.0, 277.18] }, // A
      ];
      // Sparse original pluck arp (0 = rest), creates moody evolving hook
      const arpSeq = [
        293.66, 0, 349.23, 0, 440.0, 0, 392.0, 0,
        349.23, 0, 293.66, 0, 261.63, 0, 220.0, 0,
        233.08, 0, 293.66, 0, 349.23, 0, 440.0, 0,
        349.23, 0, 293.66, 0, 220.0, 0, 174.61, 0,
        196.0, 0, 233.08, 0, 293.66, 0, 349.23, 0,
        392.0, 0, 349.23, 0, 293.66, 0, 233.08, 0,
        220.0, 0, 277.18, 0, 329.63, 0, 440.0, 0,
        392.0, 0, 329.63, 0, 277.18, 0, 220.0, 0,
      ];
      // Original synth-rock lead riff introduced on second half (bars 3-4)
      const leadSeq: Record<number, { f: number; dur: number }> = {
        32: { f: 587.33, dur: 0.9 },
        35: { f: 523.25, dur: 0.42 },
        36: { f: 440.0, dur: 0.72 },
        40: { f: 466.16, dur: 0.6 },
        43: { f: 440.0, dur: 0.42 },
        44: { f: 392.0, dur: 0.85 },
        48: { f: 440.0, dur: 0.65 },
        51: { f: 523.25, dur: 0.4 },
        52: { f: 587.33, dur: 0.85 },
        56: { f: 659.25, dur: 0.9 },
        60: { f: 554.37, dur: 0.95 },
      };

      const playTick = () => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
        const ctx = this.ctx;
        const bus = this.musicGain;
        const now = ctx.currentTime;
        const step = this.noteIndex % 64;
        const bar = Math.floor(step / 16);
        const chord = chords[bar];
        const beatInBar = step % 16;
        this.noteIndex++;

        // 1) Atmospheric swelling pad on each bar change
        if (beatInBar === 0) {
          const padFilter = ctx.createBiquadFilter();
          padFilter.type = 'lowpass';
          padFilter.frequency.setValueAtTime(520, now);
          padFilter.frequency.linearRampToValueAtTime(860, now + 1.8);
          padFilter.frequency.linearRampToValueAtTime(420, now + 4.4);
          const padGain = ctx.createGain();
          padGain.gain.setValueAtTime(0.0001, now);
          padGain.gain.linearRampToValueAtTime(0.055, now + 0.55);
          padGain.gain.setValueAtTime(0.048, now + 3.6);
          padGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.55);
          padFilter.connect(padGain);
          padGain.connect(bus);
          chord.pad.forEach((pf, idx) => {
            const osc = ctx.createOscillator();
            osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
            osc.frequency.setValueAtTime(pf, now);
            osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, now);
            osc.connect(padFilter);
            osc.start(now);
            osc.stop(now + 4.65);
          });
        }

        // 2) Pulsing warm sub-bass
        if (beatInBar % 2 === 0) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          const octaveLift = beatInBar === 6 || beatInBar === 14 ? 2 : 1;
          osc.frequency.setValueAtTime(chord.bass * octaveLift, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(280, now);
          filter.frequency.exponentialRampToValueAtTime(110, now + 0.24);
          const accent = beatInBar === 0 || beatInBar === 8 ? 0.19 : 0.12;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(accent, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
          osc.connect(filter);
          filter.connect(g);
          g.connect(bus);
          osc.start(now);
          osc.stop(now + 0.28);
        }

        // 3) Moody plucked synth arpeggio
        const arpFreq = arpSeq[step];
        if (arpFreq > 0) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(arpFreq, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1350, now);
          filter.frequency.exponentialRampToValueAtTime(420, now + 0.34);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.095, now + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
          osc.connect(filter);
          filter.connect(g);
          g.connect(bus);
          osc.start(now);
          osc.stop(now + 0.44);
        }

        // 4) Epic synth-rock melody riff (bars 3-4)
        const leadNote = leadSeq[step];
        if (leadNote) {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc1.type = 'sawtooth';
          osc2.type = 'triangle';
          osc1.frequency.setValueAtTime(leadNote.f, now);
          osc2.frequency.setValueAtTime(leadNote.f * 0.5, now);
          osc1.detune.setValueAtTime(5, now);
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(leadNote.f * 1.4, now);
          filter.Q.value = 1.6;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.06, now + leadNote.dur * 0.45);
          g.gain.exponentialRampToValueAtTime(0.0001, now + leadNote.dur);
          osc1.connect(filter);
          osc2.connect(filter);
          filter.connect(g);
          g.connect(bus);
          osc1.start(now);
          osc2.start(now);
          osc1.stop(now + leadNote.dur + 0.04);
          osc2.stop(now + leadNote.dur + 0.04);
        }

        // 5) Subtle cinematic kick drum
        if (beatInBar === 0 || beatInBar === 6 || beatInBar === 8 || beatInBar === 13) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(118, now);
          osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
          g.gain.setValueAtTime(0.24, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
          osc.connect(g);
          g.connect(bus);
          osc.start(now);
          osc.stop(now + 0.22);
        }

        // 6) Soft muted snare/clap on beats 2 & 4
        if (beatInBar === 4 || beatInBar === 12) {
          const src = ctx.createBufferSource();
          src.buffer = this.getNoiseBuffer(ctx);
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1450;
          filter.Q.value = 1.1;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.075, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          src.connect(filter);
          filter.connect(g);
          g.connect(bus);
          src.start(now);
          src.stop(now + 0.12);
        }

        // 7) Whisper-soft hi-hat ticks
        if (step % 2 === 1) {
          const src = ctx.createBufferSource();
          src.buffer = this.getNoiseBuffer(ctx);
          const filter = ctx.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.value = 6200;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.022, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
          src.connect(filter);
          filter.connect(g);
          g.connect(bus);
          src.start(now);
          src.stop(now + 0.045);
        }
      };

      this.musicTimer = window.setInterval(playTick, stepMs);
      return;
    }

    const battleNotes = [146.83, 146.83, 174.61, 220.0, 196.0, 164.81, 146.83, 130.81];
    const tempoMs = 280;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const freq = battleNotes[this.noteIndex % battleNotes.length];
      this.noteIndex++;
      osc.frequency.setValueAtTime(freq, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 540;

      const peak = 0.08;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (tempoMs / 1000) * 0.92);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + tempoMs / 1000);
    }, tempoMs);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicMode = 'none';
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    const vol = Math.max(0.001, volume * this.sfxVol);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume = 0.25) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.001, volume * this.sfxVol);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
  }

  public playWeapon(category: WeaponCategory) {
    switch (category) {
      case 'ar':
        this.playNoise(0.11, 2200, 0.34);
        this.playTone(190, 52, 0.09, 'sawtooth', 0.22);
        window.setTimeout(() => this.playTone(1100, 420, 0.025, 'triangle', 0.08), 32);
        break;
      case 'smg':
        this.playNoise(0.06, 2800, 0.25);
        this.playTone(280, 95, 0.055, 'triangle', 0.16);
        break;
      case 'shotgun':
        this.playNoise(0.22, 1150, 0.48);
        this.playTone(115, 34, 0.19, 'sawtooth', 0.3);
        window.setTimeout(() => this.playTone(680, 260, 0.04, 'square', 0.08), 90);
        break;
      case 'sniper':
        this.playNoise(0.28, 3100, 0.44);
        this.playTone(540, 48, 0.24, 'sawtooth', 0.28);
        break;
      case 'pistol':
        this.playNoise(0.075, 2400, 0.26);
        this.playTone(340, 95, 0.065, 'triangle', 0.18);
        break;
      case 'explosive':
        this.playNoise(0.36, 560, 0.48);
        this.playTone(130, 26, 0.32, 'sawtooth', 0.34);
        break;
      case 'melee':
        this.playNoise(0.08, 1200, 0.18);
        this.playTone(460, 160, 0.07, 'sine', 0.12);
        break;
      case 'heal':
      case 'shield':
        this.playTone(440, 880, 0.22, 'sine', 0.2);
        window.setTimeout(() => this.playTone(660, 1120, 0.24, 'triangle', 0.18), 110);
        break;
      case 'mobility':
        this.playTone(260, 960, 0.18, 'triangle', 0.24);
        break;
      case 'crossbow':
        this.playNoise(0.14, 1600, 0.28);
        this.playTone(650, 180, 0.16, 'triangle', 0.22);
        window.setTimeout(() => this.playTone(950, 1400, 0.08, 'sine', 0.14), 70);
        break;
    }
  }

  public playTimePortal() {
    this.playTone(320, 880, 0.45, 'sine', 0.28);
    this.playTone(440, 1320, 0.4, 'triangle', 0.22);
    this.playNoise(0.35, 2400, 0.2);
    window.setTimeout(() => {
      this.playTone(1320, 440, 0.35, 'sine', 0.24);
    }, 200);
  }

  public playTimeDash() {
    this.playTone(920, 320, 0.22, 'triangle', 0.24);
    this.playNoise(0.18, 3100, 0.18);
  }

  public playChronoShield() {
    this.playTone(440, 660, 0.3, 'sine', 0.25);
    window.setTimeout(() => this.playTone(660, 880, 0.25, 'triangle', 0.22), 100);
  }

  public playTemporalSlow() {
    this.playTone(220, 80, 0.5, 'sawtooth', 0.3);
    this.playNoise(0.4, 600, 0.25);
  }

  public playTimeScan() {
    this.playTone(580, 1160, 0.25, 'sine', 0.2);
    window.setTimeout(() => this.playTone(1160, 1740, 0.25, 'triangle', 0.18), 120);
  }

  public playCosmicClockChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, 0.35, 'triangle', 0.26), idx * 120);
    });
  }

  public playReload() {
    this.playTone(420, 280, 0.045, 'square', 0.09);
    window.setTimeout(() => this.playTone(620, 880, 0.055, 'triangle', 0.11), 160);
  }

  public playSlide() {
    this.playNoise(0.22, 780, 0.14);
  }

  private underwaterTimer: number | null = null;

  public playSplash() {
    this.playNoise(0.18, 980, 0.17);
  }

  public playDive() {
    this.playNoise(0.28, 520, 0.22);
    this.playTone(320, 95, 0.26, 'sine', 0.18);
  }

  public playSurface() {
    this.playNoise(0.24, 1450, 0.2);
    this.playTone(130, 420, 0.18, 'sine', 0.14);
  }

  public setUnderwaterAmbience(active: boolean) {
    if (active && this.underwaterTimer === null && !this.muted) {
      this.underwaterTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        this.playNoise(0.45, 220, 0.08);
        if (Math.random() < 0.45) {
          this.playTone(220 + Math.random() * 140, 420 + Math.random() * 180, 0.14, 'sine', 0.04);
        }
      }, 480);
    } else if (!active && this.underwaterTimer !== null) {
      window.clearInterval(this.underwaterTimer);
      this.underwaterTimer = null;
    }
  }

  public playVehiclePulse(speedRatio: number) {
    const baseFreq = 48 + Math.min(1, speedRatio) * 68;
    this.playTone(baseFreq, baseFreq * 0.96, 0.09, 'sawtooth', 0.06);
  }

  public playHit(headshot = false) {
    if (headshot) {
      this.playTone(880, 1480, 0.09, 'triangle', 0.26);
      window.setTimeout(() => this.playTone(1320, 1760, 0.08, 'sine', 0.22), 55);
    } else {
      this.playTone(520, 290, 0.06, 'triangle', 0.18);
    }
  }

  public playElim() {
    this.playTone(523.25, 659.25, 0.1, 'triangle', 0.22);
    window.setTimeout(() => this.playTone(783.99, 1046.5, 0.18, 'sine', 0.25), 90);
  }

  public playBuild() {
    this.playNoise(0.06, 900, 0.2);
    this.playTone(180, 320, 0.07, 'triangle', 0.16);
  }

  public playEdit() {
    this.playTone(460, 720, 0.08, 'sine', 0.18);
  }

  public playChest() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.03, 0.18, 'triangle', 0.18), idx * 75);
    });
  }

  public playExplosion() {
    this.playNoise(0.42, 420, 0.48);
    this.playTone(110, 24, 0.38, 'sawtooth', 0.32);
  }

  public playFootstep() {
    this.playNoise(0.035, 420, 0.07);
  }

  public playLevelUp() {
    const seq = [392, 523.25, 659.25, 783.99, 1046.5];
    seq.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f, 0.22, 'triangle', 0.2), i * 85);
    });
  }

  public playVictory() {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    seq.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, 0.32, 'triangle', 0.26), i * 110);
    });
  }

  public playTournamentChampion() {
    // Sub-bass stadium impact drop
    this.playTone(110, 36, 0.65, 'sawtooth', 0.34);
    this.playNoise(0.55, 480, 0.3);
    // Shimmering crowd roar swell
    window.setTimeout(() => {
      this.playNoise(1.8, 1950, 0.16);
    }, 120);
    // Triumphant brass fanfare arpeggio
    const melody = [
      { f: 392.0, d: 0.22, t: 80 },
      { f: 523.25, d: 0.24, t: 210 },
      { f: 659.25, d: 0.24, t: 340 },
      { f: 783.99, d: 0.34, t: 470 },
      { f: 1046.5, d: 0.68, t: 620 },
    ];
    melody.forEach(({ f, d, t }) => {
      window.setTimeout(() => {
        this.playTone(f, f * 1.005, d, 'triangle', 0.28);
        this.playTone(f * 0.5, f * 0.5, d * 0.9, 'sawtooth', 0.12);
      }, t);
    });
    // Grand finale golden chord + distant firework pops
    window.setTimeout(() => {
      this.playTone(523.25, 523.25, 0.95, 'triangle', 0.2);
      this.playTone(659.25, 659.25, 0.95, 'triangle', 0.18);
      this.playTone(783.99, 783.99, 0.95, 'triangle', 0.18);
      this.playTone(1046.5, 1046.5, 1.1, 'sine', 0.22);
      this.playNoise(0.28, 3200, 0.2);
    }, 920);
    window.setTimeout(() => this.playNoise(0.24, 2800, 0.16), 1320);
    window.setTimeout(() => this.playNoise(0.28, 3400, 0.18), 1680);
  }

  public playClick() {
    this.playTone(620, 780, 0.045, 'sine', 0.12);
  }

  public playDragonRoar() {
    this.playNoise(0.95, 640, 0.42);
    this.playTone(135, 52, 0.88, 'sawtooth', 0.34);
    window.setTimeout(() => {
      this.playTone(185, 64, 0.65, 'sawtooth', 0.24);
      this.playNoise(0.65, 980, 0.28);
    }, 110);
  }

  public playFlameTransform() {
    this.playNoise(0.7, 1650, 0.32);
    this.playTone(190, 680, 0.55, 'sawtooth', 0.22);
    window.setTimeout(() => this.playTone(320, 920, 0.45, 'triangle', 0.24), 140);
  }

  public playChronoStop() {
    this.playTone(880, 140, 0.85, 'sine', 0.3);
    this.playTone(1320, 190, 0.72, 'triangle', 0.18);
    this.playNoise(0.42, 2400, 0.18);
    window.setTimeout(() => {
      this.playTone(62, 42, 0.95, 'sine', 0.34);
    }, 180);
  }

  public playTimeRewind() {
    const seq = [784, 659.25, 523.25, 392, 523.25, 784, 1046.5];
    seq.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f * 0.92, f, 0.14, 'sine', 0.16), idx * 65);
    });
    this.playNoise(0.55, 1900, 0.14);
  }

  public playPhantomProtocol() {
    this.playTone(540, 880, 0.22, 'sine', 0.16);
    this.playNoise(0.28, 3200, 0.11);
    window.setTimeout(() => {
      this.playTone(880, 320, 0.38, 'triangle', 0.15);
    }, 170);
    window.setTimeout(() => {
      this.playTone(440, 660, 0.24, 'sine', 0.14);
    }, 480);
  }

  public playCyberArmHolo() {
    this.playTone(320, 740, 0.18, 'triangle', 0.18);
    this.playNoise(0.14, 2400, 0.09);
    window.setTimeout(() => {
      this.playTone(620, 1180, 0.24, 'sine', 0.16);
    }, 130);
    window.setTimeout(() => {
      this.playTone(480, 960, 0.2, 'triangle', 0.14);
    }, 310);
  }

  public playStormWarn() {
    this.playTone(300, 240, 0.25, 'sawtooth', 0.16);
    window.setTimeout(() => this.playTone(280, 220, 0.25, 'sawtooth', 0.16), 240);
  }

  public playHipHopBeat() {
    // 108 BPM Boom-Bap / Trap groove phrase (kick, snare, crisp hi-hat, 808 bass)
    const stepMs = 138;
    const kicks = [0, 3, 6, 8, 11];
    const snares = [4, 12];
    const hats = [0, 2, 4, 5, 6, 8, 10, 12, 14, 15];
    const bassNotes = [55, 55, 65.41, 73.42, 65.41, 55, 49, 55];

    for (let step = 0; step < 16; step++) {
      const delay = step * stepMs;
      window.setTimeout(() => {
        if (kicks.includes(step)) {
          this.playTone(135, 38, 0.18, 'sine', 0.34);
          this.playNoise(0.035, 360, 0.14);
        }
        if (snares.includes(step)) {
          this.playNoise(0.13, 2900, 0.28);
          this.playTone(210, 115, 0.08, 'triangle', 0.18);
        }
        if (hats.includes(step)) {
          this.playNoise(0.028, 7200, 0.09);
        }
        if (step % 2 === 0) {
          const b = bassNotes[(step / 2) % bassNotes.length];
          this.playTone(b, b * 0.96, 0.22, 'triangle', 0.22);
        }
      }, delay);
    }
  }

  public playKingPoseDrop() {
    // Hand-to-cap snap + deep 808 sub drop + royal golden brass chord
    this.playNoise(0.045, 3400, 0.22);
    this.playTone(720, 420, 0.06, 'triangle', 0.18);
    window.setTimeout(() => {
      this.playTone(115, 34, 0.72, 'sine', 0.38);
      this.playNoise(0.28, 650, 0.24);
      this.playTone(293.66, 293.66, 0.52, 'sawtooth', 0.14);
      this.playTone(440.0, 440.0, 0.52, 'triangle', 0.16);
      this.playTone(587.33, 587.33, 0.58, 'sine', 0.18);
    }, 180);
    window.setTimeout(() => {
      this.playTone(880, 1174.66, 0.28, 'sine', 0.14);
    }, 460);
  }

  public playGodModeTransform() {
    // Rising royal synth sweep + golden chime burst
    this.playTone(130, 520, 0.48, 'sawtooth', 0.24);
    this.playNoise(0.45, 2200, 0.22);
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, 0.34, 'triangle', 0.2), 180 + idx * 85);
    });
  }

  public playHipHopVictory() {
    // Triumphant Hip Hop Victory 808 drop + brass fanfare + groove
    this.playTone(110, 34, 0.55, 'sine', 0.38);
    this.playNoise(0.22, 1800, 0.24);
    const brass = [
      { f: 293.66, d: 0.2, t: 60 },
      { f: 369.99, d: 0.2, t: 190 },
      { f: 440.0, d: 0.24, t: 320 },
      { f: 587.33, d: 0.55, t: 460 },
    ];
    brass.forEach(({ f, d, t }) => {
      window.setTimeout(() => {
        this.playTone(f, f * 1.005, d, 'triangle', 0.25);
        this.playTone(f * 0.5, f * 0.5, d * 0.85, 'sawtooth', 0.12);
      }, t);
    });
    window.setTimeout(() => this.playHipHopBeat(), 520);
  }

  public playWheelOpen() {
    // Cinematic neon-green lightning swell + metallic vault unlock
    this.playNoise(0.28, 1600, 0.16);
    this.playTone(90, 260, 0.42, 'sawtooth', 0.14);
    window.setTimeout(() => this.playTone(523.25, 659.25, 0.24, 'triangle', 0.16), 120);
    window.setTimeout(() => this.playTone(783.99, 1046.5, 0.32, 'sine', 0.16), 240);
  }

  public playWheelStart() {
    // Turbine spin-up + electric charge
    this.playTone(140, 680, 0.38, 'sawtooth', 0.16);
    this.playNoise(0.18, 2800, 0.14);
    this.playTone(220, 440, 0.22, 'triangle', 0.14);
  }

  public playWheelTick(pitchBoost = 0) {
    // Crisp mechanical peg click like a physical prize wheel
    const base = 680 + Math.min(480, Math.max(0, pitchBoost * 320));
    this.playTone(base, base * 0.42, 0.032, 'triangle', 0.18);
    this.playNoise(0.014, 4200, 0.08);
  }

  public playWheelWin(isBig = false) {
    // Crisp celebratory chime chord
    const notes = isBig ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playTone(f, f * 1.005, isBig ? 0.45 : 0.28, 'triangle', isBig ? 0.22 : 0.16);
      }, idx * 75);
    });
    if (isBig) {
      this.playTone(130, 55, 0.5, 'sine', 0.3);
      this.playNoise(0.24, 2400, 0.18);
    }
  }

  public playWheelMythicReveal() {
    // Dramatic lightning strike + emerald-gold mythic fanfare
    this.playNoise(0.42, 2100, 0.28);
    this.playTone(120, 38, 0.8, 'sine', 0.4);
    const fanfare = [293.66, 440, 587.33, 739.99, 880, 1174.66];
    fanfare.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playTone(f, f * 1.01, 0.58, idx >= 3 ? 'triangle' : 'sawtooth', 0.18);
      }, 90 + idx * 80);
    });
    window.setTimeout(() => this.playTone(1480, 1760, 0.55, 'sine', 0.14), 620);
  }

  public playTokenConvert() {
    this.playTone(720, 1080, 0.12, 'sine', 0.16);
    window.setTimeout(() => this.playTone(1080, 1440, 0.16, 'triangle', 0.15), 75);
  }
}

export const yosAudio = new YosAudioEngine();
