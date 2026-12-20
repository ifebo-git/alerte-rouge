export interface MorseStep {
  on: boolean;
  durationMs: number;
}

export interface DecodedMorseToken {
  id: number;
  symbols: string; // e.g. ".-"
  displaySymbols: string; // e.g. "·—"
  letter: string; // e.g. "A" or "?" or " "
  isSpace?: boolean;
}

export type DecoderSensitivity = 'auto' | 'high' | 'medium' | 'low';

export const CHAR_TO_MORSE: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
};

export const MORSE_TO_CHAR: Record<string, string> = Object.entries(CHAR_TO_MORSE).reduce(
  (acc, [char, code]) => {
    acc[code] = char;
    return acc;
  },
  {} as Record<string, string>
);

export function formatMorseSymbols(symbols: string): string {
  return symbols.replace(/\./g, '·').replace(/-/g, '—');
}

export function normalizeTextForMorse(text: string): string {
  const normalized = text
    .replace(/œ/gi, 'OE')
    .replace(/æ/gi, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  return normalized
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function textToMorseDisplay(text: string): string {
  const clean = normalizeTextForMorse(text);
  if (!clean) return '';

  return clean
    .split(' ')
    .map((word) =>
      word
        .split('')
        .map((ch) => formatMorseSymbols(CHAR_TO_MORSE[ch] ?? ''))
        .filter(Boolean)
        .join(' ')
    )
    .filter(Boolean)
    .join('   /   ');
}

export function buildMorseSchedule(text: string, dotMs: number): MorseStep[] {
  const unit = Math.max(60, Math.min(800, Math.round(dotMs)));
  const clean = normalizeTextForMorse(text) || 'SOS';
  const words = clean.split(' ').filter(Boolean);
  const steps: MorseStep[] = [];

  words.forEach((word, wIdx) => {
    const letters = word.split('').filter((ch) => Boolean(CHAR_TO_MORSE[ch]));
    letters.forEach((ch, lIdx) => {
      const code = CHAR_TO_MORSE[ch];
      for (let sIdx = 0; sIdx < code.length; sIdx++) {
        const isDash = code[sIdx] === '-';
        steps.push({ on: true, durationMs: isDash ? unit * 3 : unit });
        if (sIdx < code.length - 1) {
          steps.push({ on: false, durationMs: unit });
        }
      }
      if (lIdx < letters.length - 1) {
        steps.push({ on: false, durationMs: unit * 3 });
      }
    });

    if (wIdx < words.length - 1) {
      steps.push({ on: false, durationMs: unit * 7 });
    }
  });

  if (steps.length === 0) {
    return buildMorseSchedule('SOS', unit);
  }

  // Pause before repeating the message
  steps.push({ on: false, durationMs: unit * 7 });
  return steps;
}

export function decodeMorseSymbols(symbols: string): string {
  if (!symbols) return '';
  return MORSE_TO_CHAR[symbols] ?? '?';
}

export interface DecoderSnapshot {
  brightness: number;
  minBrightness: number;
  maxBrightness: number;
  thresholdOn: number;
  thresholdOff: number;
  isLightOn: boolean;
  hasContrast: boolean;
  estimatedDotMs: number;
  currentSymbols: string;
  currentDisplaySymbols: string;
  currentCandidateLetter: string;
  tokens: DecodedMorseToken[];
  decodedText: string;
}

export class MorseOpticalDecoder {
  private samples: { t: number; v: number }[] = [];
  private isLightOn = false;
  private lastTransitionAt = 0;
  private spaceInsertedForCurrentGap = false;

  private pulseDurations: number[] = [];
  private fixedDotMs: number | null = null;
  private sensitivity: DecoderSensitivity = 'auto';
  private estimatedDotMs = 200;

  private currentSymbols = '';
  private tokens: DecodedMorseToken[] = [];
  private nextTokenId = 1;

  public configure(options: { sensitivity: DecoderSensitivity; fixedDotMs: number | null }) {
    this.sensitivity = options.sensitivity;
    this.fixedDotMs = options.fixedDotMs;
    if (options.fixedDotMs !== null) {
      this.estimatedDotMs = options.fixedDotMs;
    }
  }

  public reset() {
    this.samples = [];
    this.isLightOn = false;
    this.lastTransitionAt = 0;
    this.spaceInsertedForCurrentGap = false;
    this.pulseDurations = [];
    this.estimatedDotMs = this.fixedDotMs ?? 200;
    this.currentSymbols = '';
    this.tokens = [];
  }

  public feedSample(brightness: number, nowMs: number): DecoderSnapshot {
    const safeVal = Math.max(0, Math.min(255, brightness));
    if (this.lastTransitionAt === 0) {
      this.lastTransitionAt = nowMs;
    }

    this.samples.push({ t: nowMs, v: safeVal });
    const cutoff = nowMs - 4500;
    while (this.samples.length > 0 && this.samples[0].t < cutoff) {
      this.samples.shift();
    }

    let minB = 255;
    let maxB = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const v = this.samples[i].v;
      if (v < minB) minB = v;
      if (v > maxB) maxB = v;
    }

    const range = maxB - minB;
    const minRequiredRange =
      this.sensitivity === 'high'
        ? 14
        : this.sensitivity === 'medium'
          ? 26
          : this.sensitivity === 'low'
            ? 45
            : 22;
    const onRatio =
      this.sensitivity === 'high'
        ? 0.5
        : this.sensitivity === 'medium'
          ? 0.6
          : this.sensitivity === 'low'
            ? 0.68
            : 0.58;
    const offRatio =
      this.sensitivity === 'high'
        ? 0.32
        : this.sensitivity === 'medium'
          ? 0.4
          : this.sensitivity === 'low'
            ? 0.46
            : 0.38;

    const hasContrast = range >= minRequiredRange;
    const thresholdOn = minB + range * onRatio;
    const thresholdOff = minB + range * offRatio;

    const unit = this.fixedDotMs ?? this.estimatedDotMs;

    if (hasContrast) {
      if (!this.isLightOn && safeVal >= thresholdOn) {
        const offDur = nowMs - this.lastTransitionAt;
        if (this.currentSymbols.length > 0 && offDur >= unit * 2.1) {
          this.flushCurrentLetter();
        }
        if (
          this.tokens.length > 0 &&
          !this.spaceInsertedForCurrentGap &&
          offDur >= unit * 5.2 &&
          !this.tokens[this.tokens.length - 1].isSpace
        ) {
          this.tokens.push({
            id: this.nextTokenId++,
            symbols: ' ',
            displaySymbols: '␣',
            letter: ' ',
            isSpace: true,
          });
          this.spaceInsertedForCurrentGap = true;
        }
        this.isLightOn = true;
        this.lastTransitionAt = nowMs;
      } else if (this.isLightOn && safeVal <= thresholdOff) {
        const onDur = nowMs - this.lastTransitionAt;
        this.isLightOn = false;
        this.lastTransitionAt = nowMs;
        this.spaceInsertedForCurrentGap = false;

        if (onDur >= 35 && onDur <= 3500) {
          this.registerPulse(onDur);
        }
      }
    }

    // Auto-flush current letter if darkness persists
    if (!this.isLightOn) {
      const darkDur = nowMs - this.lastTransitionAt;
      if (this.currentSymbols.length > 0 && darkDur >= unit * 2.4) {
        this.flushCurrentLetter();
      }
      if (
        this.currentSymbols.length === 0 &&
        this.tokens.length > 0 &&
        !this.spaceInsertedForCurrentGap &&
        darkDur >= unit * 6.0 &&
        !this.tokens[this.tokens.length - 1].isSpace
      ) {
        this.tokens.push({
          id: this.nextTokenId++,
          symbols: ' ',
          displaySymbols: '␣',
          letter: ' ',
          isSpace: true,
        });
        this.spaceInsertedForCurrentGap = true;
      }
    }

    const decodedText = this.tokens.map((tk) => tk.letter).join('');

    return {
      brightness: Math.round(safeVal),
      minBrightness: Math.round(minB),
      maxBrightness: Math.round(maxB),
      thresholdOn: Math.round(thresholdOn),
      thresholdOff: Math.round(thresholdOff),
      isLightOn: this.isLightOn,
      hasContrast,
      estimatedDotMs: Math.round(this.fixedDotMs ?? this.estimatedDotMs),
      currentSymbols: this.currentSymbols,
      currentDisplaySymbols: formatMorseSymbols(this.currentSymbols),
      currentCandidateLetter: this.currentSymbols ? decodeMorseSymbols(this.currentSymbols) : '',
      tokens: [...this.tokens],
      decodedText,
    };
  }

  private registerPulse(onDur: number) {
    if (this.fixedDotMs === null) {
      this.pulseDurations.push(onDur);
      if (this.pulseDurations.length > 18) {
        this.pulseDurations.shift();
      }
      if (this.pulseDurations.length >= 2) {
        const sorted = [...this.pulseDurations].sort((a, b) => a - b);
        const shortest = sorted[0];
        const longest = sorted[sorted.length - 1];
        if (longest > shortest * 1.9) {
          // Bimodal: estimate dot duration from lower cluster
          const split = (shortest + longest) * 0.45;
          const dots = sorted.filter((d) => d <= split);
          if (dots.length > 0) {
            const avgDot = dots.reduce((a, b) => a + b, 0) / dots.length;
            this.estimatedDotMs = Math.max(70, Math.min(550, this.estimatedDotMs * 0.4 + avgDot * 0.6));
          }
        }
      }
    }

    const unit = this.fixedDotMs ?? this.estimatedDotMs;
    const isDash = onDur >= unit * 2.0;
    if (this.currentSymbols.length < 8) {
      this.currentSymbols += isDash ? '-' : '.';
    }
  }

  private flushCurrentLetter() {
    if (!this.currentSymbols) return;
    const symbols = this.currentSymbols;
    const letter = decodeMorseSymbols(symbols);
    this.tokens.push({
      id: this.nextTokenId++,
      symbols,
      displaySymbols: formatMorseSymbols(symbols),
      letter,
    });
    if (this.tokens.length > 120) {
      this.tokens.shift();
    }
    this.currentSymbols = '';
  }
}
