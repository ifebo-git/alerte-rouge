import { VibrationType } from '../types/alarm';

const VIBRATION_PATTERNS: Record<VibrationType, number[]> = {
  continuous: [600, 40],
  'pulse-fast': [180, 120],
  'pulse-slow': [600, 400],
  sos: [150, 100, 150, 100, 150, 250, 400, 100, 400, 100, 400, 250, 150, 100, 150, 100, 150, 500],
  'double-beat': [160, 100, 160, 520],
};

export class VibrationEngine {
  private timerId: number | null = null;
  private running = false;

  public start(type: VibrationType): boolean {
    this.stop();

    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return false;
    }

    const pattern = VIBRATION_PATTERNS[type] ?? VIBRATION_PATTERNS['pulse-fast'];
    const totalDuration = pattern.reduce((acc, ms) => acc + ms, 0);

    this.running = true;
    const trigger = () => {
      if (!this.running) return;
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibration block
      }
    };

    trigger();
    this.timerId = window.setInterval(trigger, Math.max(250, totalDuration));
    return true;
  }

  public stop() {
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(0);
      }
    } catch {
      // Ignore
    }
  }
}
