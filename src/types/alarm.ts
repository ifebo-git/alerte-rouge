export type AlarmId =
  | 'jaune'
  | 'orange'
  | 'rouge'
  | 'magenta'
  | 'bleue'
  | 'verte'
  | 'cyan'
  | 'violette'
  | 'rose'
  | 'blanche';

export type ScreenColorMode = 'color-white' | 'color-black' | 'solid-color';

export type TextOrientation = '0' | '180' | '-90' | '90';
export type TextFitMode = 'single-line' | 'multi-line';

export type SirenWaveform =
  | 'sawtooth-up'
  | 'sawtooth-down'
  | 'triangle'
  | 'square'
  | 'sine'
  | 'random';

export type VibrationType =
  | 'continuous'
  | 'pulse-fast'
  | 'pulse-slow'
  | 'sos'
  | 'double-beat'
  | 'morse';

export interface AlarmThemeMeta {
  id: AlarmId;
  label: string;
  shortLabel: string;
  hex: string;
  hoverHex: string;
  softBg: string;
  borderHex: string;
  textOnAccent: string;
  defaultMessage: string;
  defaultActive: boolean;
}

export const ALARM_THEMES: Record<AlarmId, AlarmThemeMeta> = {
  jaune: {
    id: 'jaune',
    label: 'Alarme Jaune',
    shortLabel: 'Jaune',
    hex: '#EAB308',
    hoverHex: '#CA8A04',
    softBg: 'rgba(234, 179, 8, 0.14)',
    borderHex: 'rgba(234, 179, 8, 0.45)',
    textOnAccent: '#0B0D11',
    defaultMessage: 'Alerte Jaune',
    defaultActive: true,
  },
  orange: {
    id: 'orange',
    label: 'Alarme Orange',
    shortLabel: 'Orange',
    hex: '#EA580C',
    hoverHex: '#C2410C',
    softBg: 'rgba(234, 88, 12, 0.14)',
    borderHex: 'rgba(234, 88, 12, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Orange',
    defaultActive: true,
  },
  rouge: {
    id: 'rouge',
    label: 'Alarme Rouge',
    shortLabel: 'Rouge',
    hex: '#DC2626',
    hoverHex: '#B91C1C',
    softBg: 'rgba(220, 38, 38, 0.14)',
    borderHex: 'rgba(220, 38, 38, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte',
    defaultActive: true,
  },
  magenta: {
    id: 'magenta',
    label: 'Alarme Magenta',
    shortLabel: 'Magenta',
    hex: '#C026D3',
    hoverHex: '#A21CAF',
    softBg: 'rgba(192, 38, 211, 0.14)',
    borderHex: 'rgba(192, 38, 211, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Magenta',
    defaultActive: true,
  },
  bleue: {
    id: 'bleue',
    label: 'Alarme Bleue',
    shortLabel: 'Bleue',
    hex: '#2563EB',
    hoverHex: '#1D4ED8',
    softBg: 'rgba(37, 99, 235, 0.14)',
    borderHex: 'rgba(37, 99, 235, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Bleue',
    defaultActive: true,
  },
  verte: {
    id: 'verte',
    label: 'Alarme Verte',
    shortLabel: 'Verte',
    hex: '#16A34A',
    hoverHex: '#15803D',
    softBg: 'rgba(22, 163, 74, 0.14)',
    borderHex: 'rgba(22, 163, 74, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Verte',
    defaultActive: false,
  },
  cyan: {
    id: 'cyan',
    label: 'Alarme Cyan',
    shortLabel: 'Cyan',
    hex: '#06B6D4',
    hoverHex: '#0891B2',
    softBg: 'rgba(6, 182, 212, 0.14)',
    borderHex: 'rgba(6, 182, 212, 0.45)',
    textOnAccent: '#0B0D11',
    defaultMessage: 'Alerte Cyan',
    defaultActive: false,
  },
  violette: {
    id: 'violette',
    label: 'Alarme Violette',
    shortLabel: 'Violette',
    hex: '#7C3AED',
    hoverHex: '#6D28D9',
    softBg: 'rgba(124, 58, 237, 0.14)',
    borderHex: 'rgba(124, 58, 237, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Violette',
    defaultActive: false,
  },
  rose: {
    id: 'rose',
    label: 'Alarme Rose',
    shortLabel: 'Rose',
    hex: '#EC4899',
    hoverHex: '#DB2777',
    softBg: 'rgba(236, 72, 153, 0.14)',
    borderHex: 'rgba(236, 72, 153, 0.45)',
    textOnAccent: '#FFFFFF',
    defaultMessage: 'Alerte Rose',
    defaultActive: false,
  },
  blanche: {
    id: 'blanche',
    label: 'Alarme Blanche',
    shortLabel: 'Blanche',
    hex: '#F8FAFC',
    hoverHex: '#E2E8F0',
    softBg: 'rgba(248, 250, 252, 0.12)',
    borderHex: 'rgba(248, 250, 252, 0.45)',
    textOnAccent: '#0B0D11',
    defaultMessage: 'Alerte Blanche',
    defaultActive: false,
  },
};

export const ALARM_ORDER: AlarmId[] = [
  'jaune',
  'orange',
  'rouge',
  'magenta',
  'bleue',
  'verte',
  'cyan',
  'violette',
  'rose',
  'blanche',
];

export interface AlarmConfig {
  // Visibilité sur la page principale
  active: boolean;

  // 1) Écran
  screenFlashEnabled: boolean;
  screenFlashHz: number;
  screenColorMode: ScreenColorMode;
  screenMaxBrightness: boolean;
  showAlertText: boolean;
  alertText: string;
  textOrientation: TextOrientation;
  textFitMode: TextFitMode;

  // 2) Sirène (50 Hz - 7000 Hz, 0.4s - 10s, 6 formes)
  sirenEnabled: boolean;
  sirenMinHz: number;
  sirenMaxHz: number;
  sirenSweepDurationSec: number;
  sirenWaveform: SirenWaveform;
  sirenVolume: number;

  // Volumes
  forceMaxVolume: boolean;
  restoreVolumeOnAck: boolean;
  bypassSilentMode: boolean;

  // 3) Vibreur
  vibrationEnabled: boolean;
  vibrationType: VibrationType;

  // 4) Flash appareil photo
  torchEnabled: boolean;
  torchFlashHz: number;
  syncTorchWithScreen: boolean;

  // Code Morse (basé sur le message d'alerte)
  screenMorseEnabled: boolean;
  torchMorseEnabled: boolean;
  sirenMorseEnabled: boolean;
  morseDotMs: number;

  // Acquittement automatique (0 = manuel, sinon 10s à 300s)
  autoAckSeconds: number;
}

export type AlarmProfilesMap = Record<AlarmId, AlarmConfig>;

export interface VolumeChannels {
  alarm: number;
  ring: number;
  media: number;
  notification: number;
  silentMode: boolean;
}

export interface HardwareLiveState {
  isActive: boolean;
  activeAlarmId: AlarmId;
  startedAt: number | null;
  currentSirenHz: number;
  screenPhase: boolean;
  torchPhase: boolean;
  torchHardwareSupported: boolean | null;
  torchError: string | null;
  wakeLockActive: boolean;
  fullscreenActive: boolean;
}

export function createDefaultAlarmConfig(id: AlarmId): AlarmConfig {
  const theme = ALARM_THEMES[id];
  return {
    active: theme.defaultActive,

    screenFlashEnabled: true,
    screenFlashHz: 6,
    screenColorMode: 'color-white',
    screenMaxBrightness: true,
    showAlertText: true,
    alertText: theme.defaultMessage,
    textOrientation: '0',
    textFitMode: 'single-line',

    sirenEnabled: true,
    sirenMinHz: 800,
    sirenMaxHz: 7000,
    sirenSweepDurationSec: 1.4,
    sirenWaveform: 'sawtooth-up',
    sirenVolume: 100,

    forceMaxVolume: true,
    restoreVolumeOnAck: true,
    bypassSilentMode: true,

    vibrationEnabled: true,
    vibrationType: 'pulse-fast',

    torchEnabled: true,
    torchFlashHz: 5,
    syncTorchWithScreen: false,

    screenMorseEnabled: false,
    torchMorseEnabled: false,
    sirenMorseEnabled: false,
    morseDotMs: 200,

    autoAckSeconds: 0,
  };
}

export function createDefaultProfiles(): AlarmProfilesMap {
  const map = {} as AlarmProfilesMap;
  for (const id of ALARM_ORDER) {
    map[id] = createDefaultAlarmConfig(id);
  }
  return map;
}

export const DEFAULT_INITIAL_VOLUMES: VolumeChannels = {
  alarm: 35,
  ring: 0,
  media: 25,
  notification: 0,
  silentMode: true,
};

// Dropdown option lists
export const SCREEN_HZ_OPTIONS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
export const TORCH_HZ_OPTIONS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
export const SIREN_FREQ_OPTIONS = [
  50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000,
];
export const SIREN_DURATION_OPTIONS = [0.4, 0.6, 0.8, 1.0, 1.4, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0];
export const SIREN_VOLUME_OPTIONS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
export const MORSE_DOT_OPTIONS: { value: number; label: string }[] = [
  { value: 80, label: 'Rapide (80 ms/point)' },
  { value: 120, label: 'Soutenu (120 ms/point)' },
  { value: 150, label: 'Standard (150 ms/point)' },
  { value: 200, label: 'Clair (200 ms/point)' },
  { value: 250, label: 'Modéré (250 ms/point)' },
  { value: 300, label: 'Lent (300 ms/point)' },
  { value: 400, label: 'Très lent (400 ms/point)' },
  { value: 500, label: 'Ultra lent (500 ms/point)' },
];
export const AUTO_ACK_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'Désactivé (manuel)' },
  { value: 10, label: '10 s' },
  { value: 15, label: '15 s' },
  { value: 20, label: '20 s' },
  { value: 30, label: '30 s' },
  { value: 45, label: '45 s' },
  { value: 60, label: '1 min (60 s)' },
  { value: 90, label: '1 min 30 s' },
  { value: 120, label: '2 min' },
  { value: 150, label: '2 min 30 s' },
  { value: 180, label: '3 min' },
  { value: 240, label: '4 min' },
  { value: 300, label: '5 min (300 s)' },
];
