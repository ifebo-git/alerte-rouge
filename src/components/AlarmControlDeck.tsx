import React, { useEffect, useRef } from 'react';
import {
  BellOff,
  Camera,
  Flashlight,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ALARM_ORDER,
  ALARM_THEMES,
  AlarmConfig,
  AlarmId,
  HardwareLiveState,
  VolumeChannels,
} from '../types/alarm';
import { AlarmLogo } from './AlarmLogo';

interface AlarmControlDeckProps {
  selectedAlarmId: AlarmId;
  activeAlarmIds: AlarmId[];
  config: AlarmConfig;
  hardware: HardwareLiveState;
  initialVolumes: VolumeChannels;
  effectiveVolumes: VolumeChannels;
  lastRestoredAt: number | null;
  onSelectAlarm: (id: AlarmId) => void;
  onTriggerAlarm: (id: AlarmId) => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onOpenDecoder: () => void;
}

const WAVEFORM_LABELS: Record<AlarmConfig['sirenWaveform'], string> = {
  'sawtooth-up': 'Dent de scie croissante',
  'sawtooth-down': 'Dent de scie décroissante',
  triangle: 'Triangle',
  square: 'Carré',
  sine: 'Sinusoïdale',
  random: 'Aléatoire',
};

const VIBRATION_LABELS: Record<AlarmConfig['vibrationType'], string> = {
  continuous: 'Continu',
  'pulse-fast': 'Pulsations rapides',
  'pulse-slow': 'Pulsations lentes',
  sos: 'SOS',
  'double-beat': 'Double battement',
  morse: 'Code Morse',
};

export const AlarmControlDeck: React.FC<AlarmControlDeckProps> = ({
  selectedAlarmId,
  activeAlarmIds,
  config,
  hardware,
  initialVolumes,
  effectiveVolumes,
  lastRestoredAt,
  onSelectAlarm,
  onTriggerAlarm,
  onOpenSettings,
  onOpenGuide,
  onOpenDecoder,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const theme = ALARM_THEMES[selectedAlarmId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const amp = hardware.isActive ? h * 0.34 : h * 0.17;
      const normFreq = hardware.isActive
        ? (hardware.currentSirenHz - config.sirenMinHz) /
          Math.max(1, config.sirenMaxHz - config.sirenMinHz)
        : 0.35;
      const cycles = 2 + normFreq * 10;

      ctx.strokeStyle = theme.hex;
      ctx.lineWidth = hardware.isActive ? 2.5 : 1.75;
      ctx.beginPath();

      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const angle = t * Math.PI * 2 * cycles + phase;
        let val = Math.sin(angle);
        if (config.sirenWaveform === 'square') {
          val = val >= 0 ? 1 : -1;
        } else if (config.sirenWaveform === 'triangle') {
          val = (2 / Math.PI) * Math.asin(val);
        } else if (config.sirenWaveform === 'sawtooth-up') {
          val = ((angle / (Math.PI * 2)) % 1) * 2 - 1;
        } else if (config.sirenWaveform === 'sawtooth-down') {
          val = 1 - ((angle / (Math.PI * 2)) % 1) * 2;
        } else if (config.sirenWaveform === 'random') {
          val = Math.sin(angle * 1.7) * Math.cos(angle * 3.1);
        }
        const y = h / 2 - val * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      phase += hardware.isActive ? 0.25 : 0.04;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    hardware.isActive,
    hardware.currentSirenHz,
    config.sirenMinHz,
    config.sirenMaxHz,
    config.sirenWaveform,
    theme.hex,
  ]);

  const effectiveTorchHz = config.syncTorchWithScreen
    ? config.screenFlashHz
    : config.torchFlashHz;

  const volumeRows = [
    { label: 'Alarme', initial: initialVolumes.alarm, current: effectiveVolumes.alarm },
    { label: 'Sonnerie', initial: initialVolumes.ring, current: effectiveVolumes.ring },
    { label: 'Média', initial: initialVolumes.media, current: effectiveVolumes.media },
    { label: 'Notifications', initial: initialVolumes.notification, current: effectiveVolumes.notification },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Affichage Principal : Icône + 5 Couleurs + 3 Boutons Principaux */}
        <section className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#12151C] p-5 sm:p-8 lg:col-span-7">
          <div>
            <div className="flex items-center gap-4">
              <AlarmLogo
                size={64}
                accentColor={theme.hex}
                exclamationColor={theme.textOnAccent}
                className="shrink-0"
              />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {theme.label}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                  Sirène{' '}
                  {config.sirenMorseEnabled
                    ? `Morse ${config.sirenMaxHz} Hz`
                    : `${config.sirenMinHz}–${config.sirenMaxHz} Hz`}{' '}
                  · Écran{' '}
                  {config.screenMorseEnabled ? `Morse ${config.morseDotMs}ms` : `${config.screenFlashHz} Hz`} · Torche{' '}
                  {config.torchMorseEnabled || (config.syncTorchWithScreen && config.screenMorseEnabled)
                    ? 'Morse'
                    : `${effectiveTorchHz} Hz`}
                </p>
              </div>
            </div>

            {/* Boutons choix de la couleur de l'alerte (alarmes actives uniquement, max 10) */}
            <div className="mt-6">
              <p className="text-xs font-semibold text-zinc-300">
                Choix de la couleur de l&apos;alerte ({activeAlarmIds.length} active
                {activeAlarmIds.length > 1 ? 's' : ''})
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                {activeAlarmIds.map((id) => {
                  const item = ALARM_THEMES[id];
                  const selected = id === selectedAlarmId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectAlarm(id)}
                      style={
                        selected
                          ? {
                              backgroundColor: item.hex,
                              color: item.textOnAccent,
                              borderColor: item.hex,
                            }
                          : {
                              backgroundColor: '#0B0D11',
                              color: item.hex,
                              borderColor: item.borderHex,
                            }
                      }
                      className="flex min-h-[48px] items-center justify-center rounded-xl border-2 px-3 py-2 text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Boutons principaux : Déclencher alarme, Paramètres alarme, Comment utiliser alerte */}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => onTriggerAlarm(selectedAlarmId)}
                style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
                className="flex min-h-[58px] w-full items-center justify-center gap-3 rounded-xl px-6 py-3.5 font-display text-base sm:text-lg font-bold tracking-wide shadow-lg transition-opacity hover:opacity-95 active:scale-[0.98] whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Déclencher {theme.label}</span>
              </button>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  style={{ borderColor: theme.hex, color: theme.hex }}
                  className="flex min-h-[50px] items-center justify-center rounded-xl border-2 bg-[#0B0D11] px-4 py-2.5 text-sm font-bold transition-colors hover:bg-zinc-900 whitespace-nowrap"
                >
                  Paramètres alarme
                </button>

                <button
                  type="button"
                  onClick={onOpenGuide}
                  style={{ borderColor: theme.hex, color: theme.hex }}
                  className="flex min-h-[50px] items-center justify-center rounded-xl border-2 bg-[#0B0D11] px-4 py-2.5 text-sm font-bold transition-colors hover:bg-zinc-900 whitespace-nowrap"
                >
                  Comment utiliser alerte
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenDecoder}
                style={{ borderColor: theme.hex, color: theme.hex }}
                className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border-2 bg-[#0B0D11] px-4 py-2.5 text-sm font-bold transition-colors hover:bg-zinc-900 whitespace-nowrap"
              >
                <Camera className="h-4 w-4" />
                <span>Décodeur lumineux (Morse caméra)</span>
              </button>
            </div>
          </div>

          {/* 4 Modules Summary */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Monitor className="h-4 w-4" style={{ color: theme.hex }} />
                <span>Écran</span>
              </div>
              <p className="mt-1 font-mono tabular-nums text-sm font-bold text-white">
                {!config.screenFlashEnabled
                  ? 'Inactif'
                  : config.screenMorseEnabled
                    ? 'Morse'
                    : `${config.screenFlashHz} Hz`}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                {config.screenMorseEnabled
                  ? `${config.morseDotMs} ms/point`
                  : config.screenColorMode === 'color-white'
                    ? `${theme.shortLabel} / Blanc`
                    : config.screenColorMode === 'color-black'
                      ? `${theme.shortLabel} / Noir`
                      : `${theme.shortLabel} fixe`}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Flashlight className="h-4 w-4" style={{ color: theme.hex }} />
                <span>Flash LED</span>
              </div>
              <p className="mt-1 font-mono tabular-nums text-sm font-bold text-white">
                {!config.torchEnabled
                  ? 'Inactif'
                  : config.torchMorseEnabled ||
                      (config.syncTorchWithScreen && config.screenMorseEnabled)
                    ? 'Morse'
                    : `${effectiveTorchHz} Hz`}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                {config.syncTorchWithScreen ? 'Synchro écran' : config.torchMorseEnabled ? 'Code Morse' : 'Dédiée'}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Smartphone className="h-4 w-4" style={{ color: theme.hex }} />
                <span>Vibreur</span>
              </div>
              <p className="mt-1 text-sm font-bold text-white truncate">
                {config.vibrationEnabled ? 'Actif' : 'Inactif'}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                {VIBRATION_LABELS[config.vibrationType]}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <BellOff className="h-4 w-4" style={{ color: theme.hex }} />
                <span>Message</span>
              </div>
              <p className="mt-1 text-sm font-bold text-white truncate">
                {config.showAlertText ? config.alertText || theme.defaultMessage : 'Masqué'}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                {config.textOrientation}° · {config.textFitMode === 'single-line' ? '1 ligne' : 'Multi-lignes'}
              </p>
            </div>
          </div>
        </section>

        {/* Right Column: Waveform + Volumes */}
        <section className="flex flex-col justify-between gap-6 lg:col-span-5">
          <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="font-medium text-zinc-300">
                {config.sirenMorseEnabled
                  ? `Morse · ${config.sirenMaxHz} Hz`
                  : `Signal : ${WAVEFORM_LABELS[config.sirenWaveform]} · ${config.sirenSweepDurationSec} s`}
              </span>
              <span
                className="font-mono tabular-nums font-semibold"
                style={{ color: theme.hex }}
              >
                {config.sirenEnabled
                  ? config.sirenMorseEnabled
                    ? `Haute seule · ${config.sirenMaxHz} Hz`
                    : `${config.sirenMinHz} Hz → ${config.sirenMaxHz} Hz`
                  : 'Sirène coupée'}
              </span>
            </div>
            <canvas
              ref={canvasRef}
              width={560}
              height={84}
              className="mt-3 h-20 w-full rounded-lg bg-[#0B0D11]"
            />
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Volume2 className="h-5 w-5" style={{ color: theme.hex }} />
                <h2 className="font-display text-lg font-bold text-white">
                  Volumes &amp; Mode Silencieux
                </h2>
              </div>
              <span className="text-xs font-medium text-zinc-400">
                {hardware.isActive
                  ? 'Forcé 100%'
                  : lastRestoredAt
                    ? 'Restauré'
                    : 'Veille'}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {volumeRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">{row.label}</span>
                    <span className="font-mono tabular-nums text-zinc-400">
                      Initial {row.initial}% · Actuel{' '}
                      <strong className="text-white">{row.current}%</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full transition-all duration-200"
                      style={{
                        width: `${row.current}%`,
                        backgroundColor:
                          hardware.isActive && config.forceMaxVolume ? theme.hex : '#CBD5E1',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {lastRestoredAt && !hardware.isActive && (
              <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Volumes initiaux restaurés après acquittement.</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-[#12151C] p-5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Zap className="h-5 w-5 shrink-0" style={{ color: theme.hex }} />
              <p className="text-xs text-zinc-300 truncate">
                5 commandes Samsung Routines prêtes
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGuide}
              style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
              className="min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0"
            >
              Guide Routines
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
