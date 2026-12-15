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
  private lastSetHz = -1;

  private minHz = 800;
  private maxHz = 7000;
  private sweepSec = 1.4;
  private waveform: SirenWaveform = 'sawtooth-up';
  private volume = 1.0;

  private onFrequencyUpdate?: (hz: number) => void;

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
    const rawVol = Math.max(0.05, Math.min(1.0, options.volume ?? 1.0));
    this.volume = Math.pow(rawVol, 1.5);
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
    this.gainNode.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.gainNode.gain.linearRampToValueAtTime(
      this.volume,
      this.ctx.currentTime + 0.02
    );

    // Onde sinusoïdale pure pour une fréquence claire et nette sans saturation
    this.oscPrimary = this.ctx.createOscillator();
    this.oscPrimary.type = 'sine';
    this.oscPrimary.frequency.setValueAtTime(this.minHz, this.ctx.currentTime);

    this.oscPrimary.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);
    this.oscPrimary.start();

    this.running = true;
    this.startTime = performance.now();
    this.lastRandomJump = 0;
    this.randomTargetHz = Math.round((this.minHz + this.maxHz) / 2);
    this.lastSetHz = -1;

    const tick = (now: number) => {
      if (!this.running || !this.ctx || !this.oscPrimary) return;

      const elapsed = (now - this.startTime) / 1000;
      const cyclePos = (elapsed % this.sweepSec) / this.sweepSec;
      let currentHz: number;

      if (this.waveform === 'square') {
        // Signal carré : uniquement 2 tons nets (fréquence basse et fréquence haute)
        currentHz = cyclePos < 0.5 ? this.minHz : this.maxHz;
      } else if (this.waveform === 'random') {
        const stepMs = Math.max(90, Math.min(800, (this.sweepSec * 1000) / 6));
        if (now - this.lastRandomJump >= stepMs) {
          this.lastRandomJump = now;
          this.randomTargetHz = Math.round(
            this.minHz + Math.random() * (this.maxHz - this.minHz)
          );
        }
        currentHz = this.randomTargetHz;
      } else if (this.waveform === 'sawtooth-up') {
        currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * cyclePos);
      } else if (this.waveform === 'sawtooth-down') {
        currentHz = Math.round(this.maxHz - (this.maxHz - this.minHz) * cyclePos);
      } else if (this.waveform === 'sine') {
        const sineMod = 0.5 - 0.5 * Math.cos(Math.PI * 2 * cyclePos);
        currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * sineMod);
      } else {
        // Triangle : montée puis descente linéaire
        const triangle = cyclePos < 0.5 ? cyclePos * 2 : 2 - cyclePos * 2;
        currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * triangle);
      }

      if (this.waveform === 'square' || this.waveform === 'random') {
        if (currentHz !== this.lastSetHz) {
          this.oscPrimary.frequency.setValueAtTime(currentHz, this.ctx.currentTime);
          this.lastSetHz = currentHz;
        }
      } else {
        this.oscPrimary.frequency.setTargetAtTime(currentHz, this.ctx.currentTime, 0.008);
      }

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
        this.gainNode.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.01);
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
