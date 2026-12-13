import { SirenWaveform } from '../types/alarm';

export class SirenEngine {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private rafId: number | null = null;
  private running = false;
  private startTime = 0;
  private lastRandomJump = 0;
  private randomTargetHz = 1000;

  private minHz = 800;
  private maxHz = 7000;
  private sweepSec = 1.4;
  private waveform: SirenWaveform = 'sawtooth-up';
  private volume = 1.0;

  private onFrequencyUpdate?: (hz: number) => void;

  private createInvertedSawtoothWave(ctx: AudioContext): PeriodicWave {
    const harmonics = 32;
    const real = new Float32Array(harmonics);
    const imag = new Float32Array(harmonics);
    real[0] = 0;
    imag[0] = 0;
    for (let n = 1; n < harmonics; n++) {
      // Negative Fourier sine coefficients invert sawtooth polarity (falling ramp)
      imag[n] = -(2 / (Math.PI * n)) * (n % 2 === 0 ? -1 : 1);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  public start(
    options: {
      minHz: number;
      maxHz: number;
      sweepDurationSec: number;
      waveform: SirenWaveform;
      volume?: number;
    },
    onFrequencyUpdate?: (hz: number) => void
  ) {
    this.stop();

    this.minHz = Math.max(50, Math.min(6950, options.minHz));
    this.maxHz = Math.max(this.minHz + 50, Math.min(7000, options.maxHz));
    this.sweepSec = Math.max(0.4, Math.min(10, options.sweepDurationSec));
    this.waveform = options.waveform;
    this.volume = options.volume ?? 1.0;
    this.onFrequencyUpdate = onFrequencyUpdate;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.gainNode.gain.exponentialRampToValueAtTime(
      Math.max(0.05, Math.min(1.0, this.volume)),
      this.ctx.currentTime + 0.04
    );

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-4, this.ctx.currentTime);
    compressor.knee.setValueAtTime(8, this.ctx.currentTime);
    compressor.ratio.setValueAtTime(8, this.ctx.currentTime);

    this.oscPrimary = this.ctx.createOscillator();
    if (this.waveform === 'sawtooth-up') {
      this.oscPrimary.type = 'sawtooth';
    } else if (this.waveform === 'sawtooth-down') {
      this.oscPrimary.setPeriodicWave(this.createInvertedSawtoothWave(this.ctx));
    } else if (this.waveform === 'triangle') {
      this.oscPrimary.type = 'triangle';
    } else if (this.waveform === 'square') {
      this.oscPrimary.type = 'square';
    } else if (this.waveform === 'sine') {
      this.oscPrimary.type = 'sine';
    } else {
      // Random waveform uses punchy square/sawtooth timbre
      this.oscPrimary.type = 'sawtooth';
    }

    this.oscPrimary.frequency.setValueAtTime(this.minHz, this.ctx.currentTime);
    this.oscPrimary.connect(this.gainNode);
    this.gainNode.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.oscPrimary.start();

    this.running = true;
    this.startTime = performance.now();
    this.lastRandomJump = 0;
    this.randomTargetHz = Math.round((this.minHz + this.maxHz) / 2);

    const tick = (now: number) => {
      if (!this.running || !this.ctx || !this.oscPrimary) return;

      const elapsed = (now - this.startTime) / 1000;
      const cyclePos = (elapsed % this.sweepSec) / this.sweepSec;
      let currentHz: number;

      if (this.waveform === 'random') {
        // Random frequency hops paced by sweep duration
        const stepMs = Math.max(65, Math.min(450, (this.sweepSec * 1000) / 8));
        if (now - this.lastRandomJump >= stepMs) {
          this.lastRandomJump = now;
          this.randomTargetHz = Math.round(
            this.minHz + Math.random() * (this.maxHz - this.minHz)
          );
        }
        currentHz = this.randomTargetHz;
      } else if (this.waveform === 'sawtooth-up') {
        // Rising ramp sweep
        currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * cyclePos);
      } else if (this.waveform === 'sawtooth-down') {
        // Falling ramp sweep
        currentHz = Math.round(this.maxHz - (this.maxHz - this.minHz) * cyclePos);
      } else {
        // Symmetric triangle sweep (low -> high -> low)
        const triangle = cyclePos < 0.5 ? cyclePos * 2 : 2 - cyclePos * 2;
        currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * triangle);
      }

      this.oscPrimary.frequency.setTargetAtTime(currentHz, this.ctx.currentTime, 0.012);

      if (this.onFrequencyUpdate) {
        this.onFrequencyUpdate(currentHz);
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    try {
      if (this.gainNode && this.ctx) {
        this.gainNode.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.015);
      }
      this.oscPrimary?.stop();
      this.oscPrimary?.disconnect();
      this.gainNode?.disconnect();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }

    this.oscPrimary = null;
    this.gainNode = null;
    this.ctx = null;
  }
}
