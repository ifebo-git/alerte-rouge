import { SirenWaveform } from '../types/alarm';

export class SirenEngine {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private rafId: number | null = null;
  private running = false;
  private startTime = 0;

  private minHz = 800;
  private maxHz = 7000;
  private sweepSec = 1.4;
  private waveform: SirenWaveform = 'sawtooth';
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

    this.minHz = Math.max(100, options.minHz);
    this.maxHz = Math.max(this.minHz + 100, options.maxHz);
    this.sweepSec = Math.max(0.25, options.sweepDurationSec);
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

    // Compressor prevents digital clipping when maxing output
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-4, this.ctx.currentTime);
    compressor.knee.setValueAtTime(8, this.ctx.currentTime);
    compressor.ratio.setValueAtTime(8, this.ctx.currentTime);

    this.oscPrimary = this.ctx.createOscillator();
    this.oscPrimary.type = this.waveform;
    this.oscPrimary.frequency.setValueAtTime(this.minHz, this.ctx.currentTime);

    // Secondary octave/presence oscillator for penetrating acoustic cut-through
    this.oscHarmonic = this.ctx.createOscillator();
    this.oscHarmonic.type = 'sine';
    this.oscHarmonic.frequency.setValueAtTime(this.minHz, this.ctx.currentTime);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.28, this.ctx.currentTime);

    this.oscPrimary.connect(this.gainNode);
    this.oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(this.gainNode);

    this.gainNode.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.oscPrimary.start();
    this.oscHarmonic.start();

    this.running = true;
    this.startTime = performance.now();

    const tick = (now: number) => {
      if (!this.running || !this.ctx || !this.oscPrimary || !this.oscHarmonic) return;

      const elapsed = (now - this.startTime) / 1000;
      const cyclePos = (elapsed % this.sweepSec) / this.sweepSec;
      // Continuous triangular sweep 800 Hz -> 7000 Hz -> 800 Hz without interruption
      const triangle = cyclePos < 0.5 ? cyclePos * 2 : 2 - cyclePos * 2;
      const currentHz = Math.round(this.minHz + (this.maxHz - this.minHz) * triangle);

      this.oscPrimary.frequency.setTargetAtTime(currentHz, this.ctx.currentTime, 0.012);
      this.oscHarmonic.frequency.setTargetAtTime(
        Math.min(12000, currentHz * 1.015),
        this.ctx.currentTime,
        0.012
      );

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
      this.oscHarmonic?.stop();
      this.oscPrimary?.disconnect();
      this.oscHarmonic?.disconnect();
      this.gainNode?.disconnect();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors on already stopped contexts
    }

    this.oscPrimary = null;
    this.oscHarmonic = null;
    this.gainNode = null;
    this.ctx = null;
  }
}
