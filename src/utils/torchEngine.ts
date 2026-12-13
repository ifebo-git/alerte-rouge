export interface TorchStartResult {
  supported: boolean;
  error: string | null;
}

export class TorchEngine {
  private stream: MediaStream | null = null;
  private track: MediaStreamTrack | null = null;
  private timerId: number | null = null;
  private isOn = false;
  private supported = false;

  public async start(
    hz: number,
    onPhaseChange?: (torchOn: boolean) => void
  ): Promise<TorchStartResult> {
    await this.stop();

    const safeHz = Math.max(0.5, Math.min(20, hz));
    const halfPeriodMs = Math.max(25, Math.round(1000 / (safeHz * 2)));

    if (!navigator.mediaDevices?.getUserMedia) {
      this.startSimulatedLoop(halfPeriodMs, onPhaseChange);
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
        this.startSimulatedLoop(halfPeriodMs, onPhaseChange);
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
        this.timerId = window.setInterval(() => {
          this.isOn = !this.isOn;
          onPhaseChange?.(this.isOn);
          if (this.track) {
            void this.track
              .applyConstraints({
                advanced: [{ torch: this.isOn } as MediaTrackConstraintSet],
              })
              .catch(() => {
                // Ignore transient frame constraint errors during rapid strobing
              });
          }
        }, halfPeriodMs);

        return { supported: true, error: null };
      } else {
        // Release camera if torch capability isn't exposed by browser/device
        this.releaseStream();
        this.startSimulatedLoop(halfPeriodMs, onPhaseChange);
        return {
          supported: false,
          error: "Flash LED (torch) non exposé par cet appareil/navigateur — utilisez l'APK Android natif.",
        };
      }
    } catch {
      this.releaseStream();
      this.startSimulatedLoop(halfPeriodMs, onPhaseChange);
      return {
        supported: false,
        error: "Permission caméra refusée ou appareil sans flash LED (simulation active).",
      };
    }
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
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.isOn = false;
    this.releaseStream();
    this.supported = false;
  }
}
