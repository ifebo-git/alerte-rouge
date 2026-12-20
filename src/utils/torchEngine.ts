import { MorseStep } from './morseCode';

export interface TorchStartResult {
  supported: boolean;
  error: string | null;
}

export class TorchEngine {
  private stream: MediaStream | null = null;
  private track: MediaStreamTrack | null = null;
  private timerId: number | null = null;
  private timeoutId: number | null = null;
  private runId = 0;
  private isOn = false;
  private supported = false;

  public async start(
    hz: number,
    onPhaseChange?: (torchOn: boolean) => void
  ): Promise<TorchStartResult> {
    await this.stop();
    const myRunId = this.runId;

    const safeHz = Math.max(0.5, Math.min(20, hz));
    const halfPeriodMs = Math.max(25, Math.round(1000 / (safeHz * 2)));

    const init = await this.openTorchTrack();
    if (myRunId !== this.runId) {
      this.releaseStream();
      return { supported: false, error: null };
    }
    if (init.supported) {
      this.timerId = window.setInterval(() => {
        this.isOn = !this.isOn;
        onPhaseChange?.(this.isOn);
        this.applyHardwareTorch(this.isOn);
      }, halfPeriodMs);
      return init;
    }

    this.startSimulatedLoop(halfPeriodMs, onPhaseChange);
    return init;
  }

  public async startMorse(
    steps: MorseStep[],
    onPhaseChange?: (torchOn: boolean) => void
  ): Promise<TorchStartResult> {
    await this.stop();
    const myRunId = this.runId;
    if (!steps.length) {
      return { supported: false, error: null };
    }

    const init = await this.openTorchTrack();
    if (myRunId !== this.runId) {
      this.releaseStream();
      return { supported: false, error: null };
    }
    let idx = 0;

    const runStep = () => {
      if (myRunId !== this.runId) return;
      const step = steps[idx % steps.length];
      idx += 1;
      this.isOn = step.on;
      onPhaseChange?.(step.on);
      if (init.supported) {
        this.applyHardwareTorch(step.on);
      }
      this.timeoutId = window.setTimeout(runStep, step.durationMs);
    };

    runStep();
    return init;
  }

  private async openTorchTrack(): Promise<TorchStartResult> {
    if (!navigator.mediaDevices?.getUserMedia) {
      return {
        supported: false,
        error: "API caméra non disponible sur ce navigateur (simulation visuelle active).",
      };
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
        },
        audio: false,
      });

      const videoTracks = this.stream.getVideoTracks();
      if (!videoTracks.length) {
        this.releaseStream();
        return {
          supported: false,
          error: "Aucune caméra arrière détectée (simulation visuelle active).",
        };
      }

      this.track = videoTracks[0];
      const capabilities = this.track.getCapabilities
        ? (this.track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean })
        : {};

      if (capabilities.torch) {
        this.supported = true;
        return { supported: true, error: null };
      }

      this.releaseStream();
      return {
        supported: false,
        error: "Flash LED (torch) non exposé par cet appareil/navigateur — utilisez l'APK Android natif.",
      };
    } catch {
      this.releaseStream();
      return {
        supported: false,
        error: "Permission caméra refusée ou appareil sans flash LED (simulation active).",
      };
    }
  }

  private applyHardwareTorch(on: boolean) {
    if (!this.track || !this.supported) return;
    void this.track
      .applyConstraints({
        advanced: [{ torch: on } as MediaTrackConstraintSet],
      })
      .catch(() => {
        // Ignore transient frame constraint errors during rapid strobing
      });
  }

  private startSimulatedLoop(halfPeriodMs: number, onPhaseChange?: (torchOn: boolean) => void) {
    this.supported = false;
    this.isOn = true;
    onPhaseChange?.(true);
    this.timerId = window.setInterval(() => {
      this.isOn = !this.isOn;
      onPhaseChange?.(this.isOn);
    }, halfPeriodMs);
  }

  private releaseStream() {
    if (this.track && this.supported) {
      void this.track
        .applyConstraints({
          advanced: [{ torch: false } as MediaTrackConstraintSet],
        })
        .catch(() => {});
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
    }
    this.track = null;
    this.stream = null;
  }

  public async stop() {
    this.runId += 1;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.isOn = false;
    this.releaseStream();
    this.supported = false;
  }
}
