import { BgmStyle, SpinSoundStyle, StopSoundStyle } from '../types/wheel';

interface BgmTrackConfig {
  stepMs: number;
  bassNotes: number[];
  chordProgression: number[][];
  melodyNotes: number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  hasKick: boolean;
  hasSnare: boolean;
  hasHat: boolean;
  leadGain: number;
  bassGain: number;
  chordGain: number;
}

const BGM_TRACKS: Record<BgmStyle, BgmTrackConfig> = {
  // Gameshow Sôi động (128 BPM 16th/8th groove: ~117ms/step, 16-step pattern)
  game_show_upbeat: {
    stepMs: 120,
    leadWave: 'triangle',
    bassWave: 'triangle',
    hasKick: true,
    hasSnare: true,
    hasHat: true,
    leadGain: 0.14,
    bassGain: 0.16,
    chordGain: 0.055,
    // C - G - Am - F uplifting game-show groove (32 steps = 2 bars)
    bassNotes: [
      130.81, 0, 130.81, 196.0, 130.81, 0, 196.0, 0,
      98.0, 0, 98.0, 146.83, 98.0, 0, 146.83, 0,
      110.0, 0, 110.0, 164.81, 110.0, 0, 164.81, 0,
      87.31, 0, 87.31, 130.81, 98.0, 0, 146.83, 196.0,
    ],
    chordProgression: [
      [523.25, 659.25, 783.99],
      [392.0, 493.88, 587.33],
      [440.0, 523.25, 659.25],
      [349.23, 440.0, 523.25],
    ],
    melodyNotes: [
      523.25, 0, 659.25, 783.99, 0, 659.25, 783.99, 1046.5,
      783.99, 0, 659.25, 587.33, 0, 587.33, 659.25, 783.99,
      880.0, 0, 783.99, 659.25, 0, 523.25, 659.25, 880.0,
      698.46, 0, 659.25, 587.33, 523.25, 0, 587.33, 783.99,
    ],
  },

  // Lễ hội Vui nhộn (134 BPM festive major carnival)
  carnival_festival: {
    stepMs: 112,
    leadWave: 'square',
    bassWave: 'triangle',
    hasKick: true,
    hasSnare: true,
    hasHat: true,
    leadGain: 0.075,
    bassGain: 0.16,
    chordGain: 0.055,
    bassNotes: [
      146.83, 0, 220.0, 0, 146.83, 0, 220.0, 0,
      110.0, 0, 164.81, 0, 110.0, 0, 164.81, 0,
      123.47, 0, 185.0, 0, 123.47, 0, 185.0, 0,
      98.0, 0, 146.83, 0, 110.0, 0, 164.81, 220.0,
    ],
    chordProgression: [
      [587.33, 739.99, 880.0],
      [440.0, 554.37, 659.25],
      [493.88, 587.33, 739.99],
      [392.0, 493.88, 587.33],
    ],
    melodyNotes: [
      587.33, 739.99, 880.0, 0, 1174.66, 0, 880.0, 739.99,
      659.25, 0, 739.99, 880.0, 659.25, 0, 554.37, 0,
      739.99, 880.0, 987.77, 0, 880.0, 739.99, 659.25, 587.33,
      783.99, 0, 880.0, 987.77, 1174.66, 0, 880.0, 0,
    ],
  },

  // Nhịp điệu Chinh phục (138 BPM energetic arcade arpeggio)
  arcade_energy: {
    stepMs: 108,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    hasKick: true,
    hasSnare: true,
    hasHat: true,
    leadGain: 0.065,
    bassGain: 0.085,
    chordGain: 0.045,
    bassNotes: [
      130.81, 130.81, 261.63, 130.81, 130.81, 261.63, 130.81, 196.0,
      110.0, 110.0, 220.0, 110.0, 110.0, 220.0, 110.0, 164.81,
      87.31, 87.31, 174.61, 87.31, 87.31, 174.61, 87.31, 130.81,
      98.0, 98.0, 196.0, 98.0, 98.0, 196.0, 146.83, 196.0,
    ],
    chordProgression: [
      [523.25, 659.25, 783.99],
      [440.0, 523.25, 659.25],
      [349.23, 440.0, 523.25],
      [392.0, 493.88, 587.33],
    ],
    melodyNotes: [
      523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 783.99, 1046.5,
      880.0, 783.99, 659.25, 523.25, 659.25, 880.0, 783.99, 0,
      698.46, 880.0, 1046.5, 0, 880.0, 698.46, 659.25, 523.25,
      587.33, 659.25, 783.99, 987.77, 1174.66, 0, 987.77, 783.99,
    ],
  },

  // Marimba Vui tươi
  playful_marimba: {
    stepMs: 165,
    leadWave: 'sine',
    bassWave: 'triangle',
    hasKick: false,
    hasSnare: false,
    hasHat: true,
    leadGain: 0.16,
    bassGain: 0.12,
    chordGain: 0.045,
    bassNotes: [
      196.0, 0, 0, 0, 146.83, 0, 0, 0,
      164.81, 0, 0, 0, 130.81, 0, 146.83, 0,
      196.0, 0, 0, 0, 146.83, 0, 0, 0,
      130.81, 0, 164.81, 0, 146.83, 0, 196.0, 0,
    ],
    chordProgression: [
      [392.0, 493.88, 587.33],
      [329.63, 392.0, 493.88],
      [392.0, 493.88, 587.33],
      [261.63, 329.63, 392.0],
    ],
    melodyNotes: [
      392.0, 440.0, 523.25, 587.33, 659.25, 0, 587.33, 523.25,
      440.0, 523.25, 659.25, 0, 587.33, 523.25, 440.0, 392.0,
      523.25, 587.33, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      440.0, 392.0, 440.0, 523.25, 587.33, 0, 523.25, 0,
    ],
  },

  // Giai điệu Tập trung
  gentle_focus: {
    stepMs: 260,
    leadWave: 'sine',
    bassWave: 'sine',
    hasKick: false,
    hasSnare: false,
    hasHat: false,
    leadGain: 0.11,
    bassGain: 0.09,
    chordGain: 0.04,
    bassNotes: [
      130.81, 0, 0, 0, 98.0, 0, 0, 0,
      110.0, 0, 0, 0, 87.31, 0, 0, 0,
    ],
    chordProgression: [
      [261.63, 329.63, 392.0],
      [293.66, 392.0, 493.88],
      [220.0, 261.63, 329.63],
      [174.61, 261.63, 349.23],
    ],
    melodyNotes: [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
      440.0, 0, 523.25, 493.88, 392.0, 0, 329.63, 0,
    ],
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmMasterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private currentBgmStyle: BgmStyle | null = null;
  private bgmVolume = 0.7;
  private bgmDucked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getBgmMasterGain(ctx: AudioContext): GainNode {
    if (!this.bgmMasterGain) {
      this.bgmMasterGain = ctx.createGain();
      this.bgmMasterGain.gain.setValueAtTime(this.computeEffectiveBgmGain(), ctx.currentTime);
      this.bgmMasterGain.connect(ctx.destination);
    }
    return this.bgmMasterGain;
  }

  private computeEffectiveBgmGain(): number {
    const clamped = Math.max(0, Math.min(1, this.bgmVolume));
    return clamped * (this.bgmDucked ? 0.18 : 0.65);
  }

  private applyBgmMasterGain(): void {
    if (!this.ctx || !this.bgmMasterGain) return;
    const now = this.ctx.currentTime;
    this.bgmMasterGain.gain.setTargetAtTime(this.computeEffectiveBgmGain(), now, 0.08);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const bufferSize = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private triggerKick(ctx: AudioContext, dest: AudioNode, time: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  private triggerHat(ctx: AudioContext, dest: AudioNode, time: number, accent = false): void {
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.055 : 0.03, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(time);
    source.stop(time + 0.045);
  }

  private triggerSnare(ctx: AudioContext, dest: AudioNode, time: number): void {
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, time);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.09, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    source.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(dest);
    source.start(time);
    source.stop(time + 0.095);

    const tone = ctx.createOscillator();
    const toneGain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(190, time);
    tone.frequency.exponentialRampToValueAtTime(110, time + 0.06);
    toneGain.gain.setValueAtTime(0.075, time);
    toneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    tone.connect(toneGain);
    toneGain.connect(dest);
    tone.start(time);
    tone.stop(time + 0.075);
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    this.applyBgmMasterGain();
  }

  public setBgmDucking(ducked: boolean): void {
    this.bgmDucked = ducked;
    this.applyBgmMasterGain();
  }

  public isBgmPlaying(): boolean {
    return this.bgmTimer !== null;
  }

  public startBgm(style: BgmStyle, volume?: number): void {
    if (typeof volume === 'number') {
      this.bgmVolume = Math.max(0, Math.min(1, volume));
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.bgmTimer !== null && this.currentBgmStyle === style) {
      this.applyBgmMasterGain();
      return;
    }

    this.stopBgm();
    this.currentBgmStyle = style;
    const track = BGM_TRACKS[style] || BGM_TRACKS.game_show_upbeat;
    const masterGain = this.getBgmMasterGain(ctx);
    this.applyBgmMasterGain();
    this.bgmStep = 0;

    const tick = () => {
      if (!this.ctx || this.ctx.state === 'suspended') return;
      const now = this.ctx.currentTime;
      const step = this.bgmStep;
      this.bgmStep += 1;
      const stepDur = track.stepMs / 1000;

      // 1. Percussion groove
      const stepInBar = step % 8;
      if (track.hasKick && (stepInBar === 0 || stepInBar === 4 || (style === 'arcade_energy' && stepInBar === 6))) {
        this.triggerKick(this.ctx, masterGain, now);
      }
      if (track.hasSnare && (stepInBar === 2 || stepInBar === 6)) {
        this.triggerSnare(this.ctx, masterGain, now);
      }
      if (track.hasHat && step % 2 === 1) {
        this.triggerHat(this.ctx, masterGain, now, stepInBar === 3 || stepInBar === 7);
      }

      // 2. Bassline
      const bassFreq = track.bassNotes[step % track.bassNotes.length];
      if (bassFreq > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = track.bassWave;
        osc.frequency.setValueAtTime(bassFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(track.bassGain, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.45);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + stepDur * 1.5);
      }

      // 3. Harmonic chord stabs on beat 1 & off-beat bounce
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
        const barIndex = Math.floor(step / 8) % track.chordProgression.length;
        const chord = track.chordProgression[barIndex];
        chord.forEach((freq) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(track.chordGain, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + stepDur * 1.2);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(now);
          osc.stop(now + stepDur * 1.25);
        });
      }

      // 4. Catchy Lead Melody
      const leadFreq = track.melodyNotes[step % track.melodyNotes.length];
      if (leadFreq > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = track.leadWave;
        osc.frequency.setValueAtTime(leadFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(track.leadGain, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.35);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + stepDur * 1.4);
      }
    };

    tick();
    this.bgmTimer = window.setInterval(tick, track.stepMs);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.currentBgmStyle = null;
  }

  public playSpinTick(style: SpinSoundStyle = 'classic_tick'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (style === 'classic_tick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(900, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.035);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (style === 'woodblock') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(1500, now + 0.04);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  public playStopWin(style: StopSoundStyle = 'fanfare'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (style === 'fanfare') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.09;
        const dur = idx === notes.length - 1 ? 0.55 : 0.16;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } else if (style === 'bell') {
      const partials = [880, 1318.5, 1760];
      partials.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.16 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.85);
      });
    } else {
      const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.7);
      });
    }
  }

  public playCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playWrong(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(165, now + 0.22);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playTimerTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1040, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playTimerDone(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 698.46, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.14;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }
}

export const soundEngine = new SoundEngine();
