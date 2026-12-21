import {
  ALARM_ORDER,
  ALARM_THEMES,
  AlarmConfig,
  AlarmId,
  AUTO_ACK_OPTIONS,
  MORSE_DOT_OPTIONS,
  SCREEN_HZ_OPTIONS,
  ScreenColorMode,
  SIREN_DURATION_OPTIONS,
  SIREN_FREQ_OPTIONS,
  SIREN_VOLUME_OPTIONS,
  SirenWaveform,
  TextFitMode,
  TextOrientation,
  TORCH_HZ_OPTIONS,
  VibrationType,
} from '../types/alarm';
import { normalizeTextForMorse } from './morseCode';

const COLOR_MODES: ScreenColorMode[] = ['color-white', 'color-black', 'solid-color'];
const ORIENTATIONS: TextOrientation[] = ['0', '180', '-90', '90'];
const FIT_MODES: TextFitMode[] = ['single-line', 'multi-line'];
const WAVEFORMS: SirenWaveform[] = [
  'sawtooth-up',
  'sawtooth-down',
  'triangle',
  'square',
  'sine',
  'random',
];
const VIBRATIONS: VibrationType[] = [
  'continuous',
  'pulse-fast',
  'pulse-slow',
  'sos',
  'double-beat',
  'morse',
];

const AUTO_ACK_VALUES = AUTO_ACK_OPTIONS.map((o) => o.value);
const MORSE_DOT_VALUES = MORSE_DOT_OPTIONS.map((o) => o.value);
const MIN_HZ_VALUES = SIREN_FREQ_OPTIONS.filter((f) => f < 7000);
const BASE36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const ALARM_CODE_LENGTH = 14;

function closestNumberIndex(values: number[], target: number): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < values.length; i++) {
    const diff = Math.abs(values[i] - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function computeChecksum(payload: bigint): number {
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const byte = Number((payload >> BigInt(i * 8)) & 0xffn);
    sum = (sum + byte * (i + 1) + 0x5a) & 0xff;
  }
  return sum;
}

function toBase36Fixed(value: bigint, length: number): string {
  let v = value;
  let out = '';
  for (let i = 0; i < length; i++) {
    const rem = Number(v % 36n);
    out = BASE36[rem] + out;
    v = v / 36n;
  }
  return out;
}

function fromBase36(text: string): bigint | null {
  let acc = 0n;
  for (let i = 0; i < text.length; i++) {
    const idx = BASE36.indexOf(text[i]);
    if (idx < 0) return null;
    acc = acc * 36n + BigInt(idx);
  }
  return acc;
}

/**
 * Encodes an alarm profile (29 parameters) into a strictly Morse-safe
 * 13-character alphanumeric code ([0-9A-Z]{13}).
 * If the alert message differs from the alarm's default message, appends
 * a space followed by the normalized uppercase Morse-safe message.
 */
export function encodeAlarmCode(alarmId: AlarmId, config: AlarmConfig): string {
  const defaultNorm = normalizeTextForMorse(ALARM_THEMES[alarmId].defaultMessage);
  const customNorm = normalizeTextForMorse(config.alertText || '');
  const hasCustomMsg = customNorm.length > 0 && customNorm !== defaultNorm;

  const minIdx = closestNumberIndex(MIN_HZ_VALUES, config.sirenMinHz);
  const maxIdx = closestNumberIndex(SIREN_FREQ_OPTIONS, config.sirenMaxHz);
  const colorIdx = Math.max(0, COLOR_MODES.indexOf(config.screenColorMode));
  const orientIdx = Math.max(0, ORIENTATIONS.indexOf(config.textOrientation));
  const fitIdx = Math.max(0, FIT_MODES.indexOf(config.textFitMode));
  const waveIdx = Math.max(0, WAVEFORMS.indexOf(config.sirenWaveform));
  const vibIdx = Math.max(0, VIBRATIONS.indexOf(config.vibrationType));

  let payload = 0n;
  const push = (val: number, bits: number) => {
    const mask = (1n << BigInt(bits)) - 1n;
    payload = (payload << BigInt(bits)) | (BigInt(val) & mask);
  };

  push(Math.max(0, ALARM_ORDER.indexOf(alarmId)), 4); // 4
  push(config.active ? 1 : 0, 1); // 5
  push(closestNumberIndex(AUTO_ACK_VALUES, config.autoAckSeconds), 4); // 9
  push(config.screenFlashEnabled ? 1 : 0, 1); // 10
  push(colorIdx, 2); // 12
  push(closestNumberIndex(SCREEN_HZ_OPTIONS, config.screenFlashHz), 4); // 16
  push(config.screenMorseEnabled ? 1 : 0, 1); // 17
  push(config.screenMaxBrightness ? 1 : 0, 1); // 18
  push(config.showAlertText ? 1 : 0, 1); // 19
  push(orientIdx, 2); // 21
  push(fitIdx, 1); // 22
  push(config.sirenEnabled ? 1 : 0, 1); // 23
  push(config.sirenMorseEnabled ? 1 : 0, 1); // 24
  push(waveIdx, 3); // 27
  push(minIdx, 5); // 32
  push(maxIdx, 5); // 37
  push(closestNumberIndex(SIREN_DURATION_OPTIONS, config.sirenSweepDurationSec), 4); // 41
  push(closestNumberIndex(SIREN_VOLUME_OPTIONS, config.sirenVolume), 4); // 45
  push(config.forceMaxVolume ? 1 : 0, 1); // 46
  push(config.bypassSilentMode ? 1 : 0, 1); // 47
  push(config.restoreVolumeOnAck ? 1 : 0, 1); // 48
  push(config.vibrationEnabled ? 1 : 0, 1); // 49
  push(vibIdx, 3); // 52
  push(config.torchEnabled ? 1 : 0, 1); // 53
  push(config.syncTorchWithScreen ? 1 : 0, 1); // 54
  push(closestNumberIndex(TORCH_HZ_OPTIONS, config.torchFlashHz), 4); // 58
  push(config.torchMorseEnabled ? 1 : 0, 1); // 59
  push(closestNumberIndex(MORSE_DOT_VALUES, config.morseDotMs), 3); // 62
  push(hasCustomMsg ? 1 : 0, 1); // 63

  const checksum = computeChecksum(payload);
  const full = (payload << 8n) | BigInt(checksum);
  const baseCode = toBase36Fixed(full, ALARM_CODE_LENGTH);

  return hasCustomMsg ? `${baseCode} ${customNorm}` : baseCode;
}

export interface DecodedAlarmResult {
  alarmId: AlarmId;
  config: AlarmConfig;
}

export type DecodeAlarmOutcome =
  | { ok: true; value: DecodedAlarmResult }
  | { ok: false; error: string };

/**
 * Decodes a Morse-safe alarm code produced by encodeAlarmCode (or Android AlarmCodec.kt).
 */
export function decodeAlarmCode(rawInput: string): DecodeAlarmOutcome {
  const cleaned = rawInput
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) {
    return { ok: false, error: 'Code vide. Collez un code d’alarme à 14 caractères.' };
  }

  const spaceIdx = cleaned.indexOf(' ');
  const codePart = spaceIdx >= 0 ? cleaned.slice(0, spaceIdx) : cleaned;
  const msgPart = spaceIdx >= 0 ? normalizeTextForMorse(cleaned.slice(spaceIdx + 1)) : '';

  if (codePart.length !== ALARM_CODE_LENGTH) {
    return {
      ok: false,
      error: `Longueur invalide (${codePart.length} car. au lieu de ${ALARM_CODE_LENGTH}).`,
    };
  }

  const full = fromBase36(codePart);
  if (full === null) {
    return {
      ok: false,
      error: 'Caractères invalides. Utilisez uniquement A–Z et 0–9.',
    };
  }

  const checksum = Number(full & 0xffn);
  let payload = full >> 8n;

  if (computeChecksum(payload) !== checksum) {
    return { ok: false, error: 'Code invalide ou corrompu (somme de contrôle incorrecte).' };
  }

  const pop = (bits: number): number => {
    const mask = (1n << BigInt(bits)) - 1n;
    const val = Number(payload & mask);
    payload = payload >> BigInt(bits);
    return val;
  };

  // Unpack in exact reverse order
  const hasCustomMsg = pop(1) === 1;
  const morseDotIdx = pop(3);
  const torchMorseEnabled = pop(1) === 1;
  const torchHzIdx = pop(4);
  const syncTorchWithScreen = pop(1) === 1;
  const torchEnabled = pop(1) === 1;
  const vibIdx = pop(3);
  const vibrationEnabled = pop(1) === 1;
  const restoreVolumeOnAck = pop(1) === 1;
  const bypassSilentMode = pop(1) === 1;
  const forceMaxVolume = pop(1) === 1;
  const sirenVolIdx = pop(4);
  const sirenDurIdx = pop(4);
  const maxHzIdx = pop(5);
  const minHzIdx = pop(5);
  const waveIdx = pop(3);
  const sirenMorseEnabled = pop(1) === 1;
  const sirenEnabled = pop(1) === 1;
  const fitIdx = pop(1);
  const orientIdx = pop(2);
  const showAlertText = pop(1) === 1;
  const screenMaxBrightness = pop(1) === 1;
  const screenMorseEnabled = pop(1) === 1;
  const screenHzIdx = pop(4);
  const colorIdx = pop(2);
  const screenFlashEnabled = pop(1) === 1;
  const autoAckIdx = pop(4);
  const active = pop(1) === 1;
  const alarmIdx = pop(4);

  if (
    alarmIdx >= ALARM_ORDER.length ||
    autoAckIdx >= AUTO_ACK_VALUES.length ||
    colorIdx >= COLOR_MODES.length ||
    screenHzIdx >= SCREEN_HZ_OPTIONS.length ||
    orientIdx >= ORIENTATIONS.length ||
    fitIdx >= FIT_MODES.length ||
    waveIdx >= WAVEFORMS.length ||
    minHzIdx >= MIN_HZ_VALUES.length ||
    maxHzIdx >= SIREN_FREQ_OPTIONS.length ||
    sirenDurIdx >= SIREN_DURATION_OPTIONS.length ||
    sirenVolIdx >= SIREN_VOLUME_OPTIONS.length ||
    vibIdx >= VIBRATIONS.length ||
    torchHzIdx >= TORCH_HZ_OPTIONS.length ||
    morseDotIdx >= MORSE_DOT_VALUES.length
  ) {
    return { ok: false, error: 'Code hors limites pour cette version.' };
  }

  const alarmId = ALARM_ORDER[alarmIdx];
  const minHz = MIN_HZ_VALUES[minHzIdx];
  const rawMaxHz = SIREN_FREQ_OPTIONS[maxHzIdx];
  const maxHz = rawMaxHz > minHz ? rawMaxHz : Math.min(7000, minHz + 100);
  const alertText =
    hasCustomMsg && msgPart.length > 0 ? msgPart : ALARM_THEMES[alarmId].defaultMessage;

  return {
    ok: true,
    value: {
      alarmId,
      config: {
        active,
        screenFlashEnabled,
        screenFlashHz: SCREEN_HZ_OPTIONS[screenHzIdx],
        screenColorMode: COLOR_MODES[colorIdx],
        screenMaxBrightness,
        showAlertText,
        alertText,
        textOrientation: ORIENTATIONS[orientIdx],
        textFitMode: FIT_MODES[fitIdx],
        sirenEnabled,
        sirenMinHz: minHz,
        sirenMaxHz: maxHz,
        sirenSweepDurationSec: SIREN_DURATION_OPTIONS[sirenDurIdx],
        sirenWaveform: WAVEFORMS[waveIdx],
        sirenVolume: SIREN_VOLUME_OPTIONS[sirenVolIdx],
        forceMaxVolume,
        restoreVolumeOnAck,
        bypassSilentMode,
        vibrationEnabled,
        vibrationType: VIBRATIONS[vibIdx],
        torchEnabled,
        torchFlashHz: TORCH_HZ_OPTIONS[torchHzIdx],
        syncTorchWithScreen,
        screenMorseEnabled,
        torchMorseEnabled,
        sirenMorseEnabled,
        morseDotMs: MORSE_DOT_VALUES[morseDotIdx],
        autoAckSeconds: AUTO_ACK_VALUES[autoAckIdx],
      },
    },
  };
}
