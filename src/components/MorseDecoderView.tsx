import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, RotateCcw, SunMedium } from 'lucide-react';
import { ALARM_THEMES, AlarmId, MORSE_DOT_OPTIONS } from '../types/alarm';
import {
  DecoderSensitivity,
  DecoderSnapshot,
  MorseOpticalDecoder,
} from '../utils/morseCode';

interface MorseDecoderViewProps {
  selectedAlarmId: AlarmId;
  onBack: () => void;
}

const INITIAL_SNAPSHOT: DecoderSnapshot = {
  brightness: 0,
  minBrightness: 0,
  maxBrightness: 0,
  thresholdOn: 0,
  thresholdOff: 0,
  isLightOn: false,
  hasContrast: false,
  estimatedDotMs: 200,
  currentSymbols: '',
  currentDisplaySymbols: '',
  currentCandidateLetter: '',
  tokens: [],
  decodedText: '',
};

const selectClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-medium text-white focus:outline-none focus:ring-2';

export const MorseDecoderView: React.FC<MorseDecoderViewProps> = ({
  selectedAlarmId,
  onBack,
}) => {
  const theme = ALARM_THEMES[selectedAlarmId];

  const [isRunning, setIsRunning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState<DecoderSensitivity>('auto');
  const [speedSetting, setSpeedSetting] = useState<number>(0); // 0 = Auto
  const [snapshot, setSnapshot] = useState<DecoderSnapshot>(INITIAL_SNAPSHOT);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const decoderRef = useRef<MorseOpticalDecoder>(new MorseOpticalDecoder());
  const lastUiPushRef = useRef<number>(0);

  useEffect(() => {
    decoderRef.current.configure({
      sensitivity,
      fixedDotMs: speedSetting > 0 ? speedSetting : null,
    });
  }, [sensitivity, speedSetting]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsRunning(false);
  }, []);

  const analyzeFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const w = 64;
        const h = 48;
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);

        // Central 24% target ROI
        const rx = Math.floor(w * 0.38);
        const ry = Math.floor(h * 0.38);
        const rw = Math.floor(w * 0.24);
        const rh = Math.floor(h * 0.24);
        const img = ctx.getImageData(rx, ry, rw, rh).data;

        let sum = 0;
        const pxCount = img.length / 4;
        for (let i = 0; i < img.length; i += 4) {
          sum += 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
        }
        const avgLum = pxCount > 0 ? sum / pxCount : 0;
        const now = performance.now();
        const nextSnap = decoderRef.current.feedSample(avgLum, now);

        if (now - lastUiPushRef.current > 45) {
          lastUiPushRef.current = now;
          setSnapshot(nextSnap);
        }
      }
    }

    rafRef.current = requestAnimationFrame(analyzeFrame);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("L'API caméra n'est pas disponible sur ce navigateur.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      decoderRef.current.configure({
        sensitivity,
        fixedDotMs: speedSetting > 0 ? speedSetting : null,
      });
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(analyzeFrame);
    } catch {
      setCameraError(
        "Impossible d'accéder à la caméra. Vérifiez la permission caméra de votre navigateur."
      );
      stopCamera();
    }
  }, [analyzeFrame, sensitivity, speedSetting, stopCamera]);

  const handleClear = () => {
    decoderRef.current.reset();
    setSnapshot(INITIAL_SNAPSHOT);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const visibleTokens = snapshot.tokens.filter((t) => !t.isSpace || t.letter === ' ');
  const brightnessPct = Math.max(0, Math.min(100, (snapshot.brightness / 255) * 100));
  const thresholdPct = Math.max(0, Math.min(100, (snapshot.thresholdOn / 255) * 100));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-[#12151C] p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onBack();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-bold text-white hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour</span>
          </button>

          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold truncate" style={{ color: theme.hex }}>
              Décodeur lumineux (Morse)
            </h2>
            <p className="text-xs text-zinc-400">
              Pointez la caméra vers les flashs pour afficher chaque symbole et la lettre correspondante.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleClear}
            style={{ borderColor: theme.hex, color: theme.hex }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border bg-[#0B0D11] px-3.5 text-xs font-bold hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Effacer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isRunning) stopCamera();
              else void startCamera();
            }}
            style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            {isRunning ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            <span>{isRunning ? 'Arrêter' : 'Démarrer la caméra'}</span>
          </button>
        </div>
      </div>

      {/* Main grid: Camera + Controls | Decoded output */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Camera preview & live brightness */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-4 sm:p-5 space-y-4 lg:col-span-6">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-800 bg-[#07090D]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${isRunning ? 'opacity-100' : 'opacity-20'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Target reticle */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                style={{
                  borderColor: snapshot.isLightOn ? theme.hex : 'rgba(255,255,255,0.75)',
                  boxShadow: snapshot.isLightOn ? `0 0 28px ${theme.hex}` : 'none',
                }}
                className="h-24 w-24 rounded-2xl border-2 border-dashed transition-all duration-75"
              />
            </div>

            {!isRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                <Camera className="h-9 w-9 text-zinc-500" />
                <p className="text-sm font-medium text-zinc-300">
                  Caméra en pause. Appuyez sur « Démarrer la caméra » pour analyser les flashs lumineux.
                </p>
              </div>
            )}

            {isRunning && (
              <div
                style={{
                  backgroundColor: snapshot.isLightOn ? theme.hex : 'rgba(11,13,17,0.82)',
                  color: snapshot.isLightOn ? theme.textOnAccent : '#E2E8F0',
                }}
                className="absolute left-3 top-3 rounded-lg px-3 py-1.5 text-xs font-extrabold tracking-wide"
              >
                {snapshot.isLightOn ? 'FLASH DÉTECTÉ' : 'EN ATTENTE'}
              </div>
            )}
          </div>

          {cameraError && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs font-medium text-red-200">
              {cameraError}
            </p>
          )}

          {/* Brightness meter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                <SunMedium className="h-4 w-4" style={{ color: theme.hex }} />
                <span>Luminosité zone cible</span>
              </span>
              <span className="font-mono tabular-nums text-zinc-400">
                {snapshot.brightness}/255 · Vitesse ~{snapshot.estimatedDotMs} ms/point
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${brightnessPct}%`,
                  backgroundColor: snapshot.isLightOn ? theme.hex : '#94A3B8',
                }}
              />
              {snapshot.hasContrast && (
                <div
                  className="absolute bottom-0 top-0 w-0.5 bg-white"
                  style={{ left: `${thresholdPct}%` }}
                />
              )}
            </div>
          </div>

          {/* Settings dropdowns */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="morse-sensitivity" className="block text-xs font-medium text-zinc-300">
                Sensibilité détection flash
              </label>
              <select
                id="morse-sensitivity"
                value={sensitivity}
                onChange={(e) => setSensitivity(e.target.value as DecoderSensitivity)}
                className={selectClass}
              >
                <option value="auto">Automatique (recommandé)</option>
                <option value="high">Élevée (source faible)</option>
                <option value="medium">Moyenne (équilibrée)</option>
                <option value="low">Basse (flash puissant uniquement)</option>
              </select>
            </div>

            <div>
              <label htmlFor="morse-decoder-speed" className="block text-xs font-medium text-zinc-300">
                Vitesse Morse attendue
              </label>
              <select
                id="morse-decoder-speed"
                value={speedSetting}
                onChange={(e) => setSpeedSetting(Number(e.target.value))}
                className={selectClass}
              >
                <option value={0}>Automatique (adaptative)</option>
                {MORSE_DOT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Live symbolization + Decoded message */}
        <section className="flex flex-col gap-5 lg:col-span-6">
          {/* Active letter in progress */}
          <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-5">
            <p className="text-xs font-semibold text-zinc-400">
              Flash en cours → Lettre estimée
            </p>
            <div className="mt-3 flex min-h-[84px] items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#0B0D11] px-5 py-4">
              <div className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.2em] text-white">
                {snapshot.currentDisplaySymbols || '—'}
              </div>
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-display text-3xl font-extrabold"
                style={{
                  backgroundColor: snapshot.currentCandidateLetter ? theme.hex : '#1E2430',
                  color: snapshot.currentCandidateLetter ? theme.textOnAccent : '#64748B',
                }}
              >
                {snapshot.currentCandidateLetter || '·'}
              </div>
            </div>
          </div>

          {/* Decoded full message */}
          <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-5">
            <p className="text-xs font-semibold text-zinc-400">Message décodé</p>
            <div className="mt-2.5 min-h-[72px] rounded-xl border border-zinc-800 bg-[#0B0D11] p-4 font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-white break-words">
              {snapshot.decodedText.trim() || (
                <span className="text-base font-medium tracking-normal text-zinc-500">
                  En attente de flashs lumineux...
                </span>
              )}
            </div>
          </div>

          {/* Symbol-to-letter cards */}
          <div className="flex-1 rounded-2xl border border-zinc-800/90 bg-[#12151C] p-5">
            <p className="text-xs font-semibold text-zinc-400">
              Symbolisation des flashs détectés (flash → lettre)
            </p>
            <div className="mt-3 flex min-h-[120px] flex-wrap content-start gap-2.5">
              {visibleTokens.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Chaque séquence de flashs détectée (· court, — long) apparaîtra ici avec sa lettre correspondante.
                </p>
              ) : (
                visibleTokens.map((tok) =>
                  tok.isSpace ? (
                    <div
                      key={tok.id}
                      className="flex h-16 items-center justify-center rounded-xl border border-dashed border-zinc-700 px-3 text-xs font-bold text-zinc-500"
                    >
                      ESPACE
                    </div>
                  ) : (
                    <div
                      key={tok.id}
                      style={{ borderColor: theme.borderHex }}
                      className="flex h-16 min-w-[66px] flex-col items-center justify-center rounded-xl border bg-[#0B0D11] px-2.5"
                    >
                      <span
                        className="font-display text-xl font-extrabold leading-none"
                        style={{ color: theme.hex }}
                      >
                        {tok.letter}
                      </span>
                      <span className="mt-1 font-mono text-xs font-bold tracking-widest text-zinc-200">
                        {tok.displaySymbols}
                      </span>
                    </div>
                  )
                )
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
