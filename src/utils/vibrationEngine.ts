import { VibrationType } from '../types/alarm';
import { MorseStep } from './morseCode';

const VIBRATION_PATTERNS: Record<Exclude<VibrationType, 'morse'>, number[]> = {
  continuous: [600, 40],
  'pulse-fast': [180, 120],
  'pulse-slow': [600, 400],
  sos: [150, 100, 150, 100, 150, 250, 400, 100, 400, 100, 400, 250, 150, 100, 150, 100, 150, 500],
  'double-beat': [160, 100, 160, 520],
};

export class VibrationEngine {
  private timerId: number | null = null;
  private running = false;

  public start(type: VibrationType, morseSteps?: MorseStep[]): boolean {
    if (type === 'morse' && morseSteps && morseSteps.length > 0) {
      return this.startMorse(morseSteps);
    }
    const pattern =
      type !== 'morse' ? VIBRATION_PATTERNS[type] : VIBRATION_PATTERNS['pulse-fast'];
    return this.startPattern(pattern);
  }

  public startMorse(steps: MorseStep[]): boolean {
    if (!steps.length) return false;
    const pattern = this.stepsToPattern(steps);
    if (!pattern.length) return false;
    return this.startPattern(pattern);
  }

  private stepsToPattern(steps: MorseStep[]): number[] {
    const pattern: number[] = [];
    let expectingOn = true;
    for (const step of steps) {
      if (step.on === expectingOn) {
        pattern.push(Math.max(10, Math.round(step.durationMs)));
        expectingOn = !expectingOn;
      } else if (pattern.length > 0) {
        pattern[pattern.length - 1] += Math.max(10, Math.round(step.durationMs));
      }
    }
    if (pattern.length % 2 === 1) {
      pattern.push(200);
    }
    return pattern;
  }

  private startPattern(pattern: number[]): boolean {
    this.stop();

    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return false;
    }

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
