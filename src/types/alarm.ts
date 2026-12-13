export type ScreenColorMode = 'red-white' | 'red-black' | 'white-black' | 'solid-red';
export type SirenWaveform = 'sawtooth' | 'sine' | 'square';
export type AlertTextSize = 'large' | 'xlarge' | 'fullscreen';

export interface AlarmConfig {
  // Audio siren settings (800 - 7000 Hz)
  sirenEnabled: boolean;
  sirenMinHz: number;
  sirenMaxHz: number;
  sirenSweepDurationSec: number;
  sirenWaveform: SirenWaveform;

  // Screen strobe settings
  screenFlashEnabled: boolean;
  screenColorMode: ScreenColorMode;
  screenFlashHz: number;
  screenMaxBrightness: boolean;

  // Camera torch flash settings
  torchEnabled: boolean;
  torchFlashHz: number;
  syncTorchWithScreen: boolean;

  // On-screen "Alerte" text settings
  showAlertText: boolean;
  alertText: string;
  alertTextSize: AlertTextSize;

  // Volume & Silent/DND override settings
  forceMaxVolume: boolean;
  restoreVolumeOnAck: boolean;
  bypassSilentMode: boolean;

  // Samsung Routines integration
  autoTriggerOnRoutineLaunch: boolean;
}

export interface VolumeChannels {
  alarm: number;       // 0-100
  ring: number;        // 0-100
  media: number;       // 0-100
  notification: number;// 0-100
  silentMode: boolean; // DND / Silencieux actif
}

export interface HardwareLiveState {
  isActive: boolean;
  startedAt: number | null;
  currentSirenHz: number;
  screenPhase: boolean;
  torchPhase: boolean;
  torchHardwareSupported: boolean | null;
  torchError: string | null;
  wakeLockActive: boolean;
  fullscreenActive: boolean;
}

export const DEFAULT_ALARM_CONFIG: AlarmConfig = {
  sirenEnabled: true,
  sirenMinHz: 800,
  sirenMaxHz: 7000,
  sirenSweepDurationSec: 1.4,
  sirenWaveform: 'sawtooth',

  screenFlashEnabled: true,
  screenColorMode: 'red-white',
  screenFlashHz: 6,
  screenMaxBrightness: true,

  torchEnabled: true,
  torchFlashHz: 5,
  syncTorchWithScreen: false,

  showAlertText: true,
  alertText: 'Alerte',
  alertTextSize: 'fullscreen',

  forceMaxVolume: true,
  restoreVolumeOnAck: true,
  bypassSilentMode: true,

  autoTriggerOnRoutineLaunch: true,
};

export const DEFAULT_INITIAL_VOLUMES: VolumeChannels = {
  alarm: 35,
  ring: 0,
  media: 25,
  notification: 0,
  silentMode: true,
};
