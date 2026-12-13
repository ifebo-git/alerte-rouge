import React, { useEffect, useRef } from 'react';
import {
  BellOff,
  Flashlight,
  Monitor,
  Play,
  RotateCcw,
  Volume2,
  Zap,
} from 'lucide-react';
import { AlarmConfig, HardwareLiveState, VolumeChannels } from '../types/alarm';
import { AlarmLogo } from './AlarmLogo';

interface AlarmControlDeckProps {
  config: AlarmConfig;
  hardware: HardwareLiveState;
  initialVolumes: VolumeChannels;
  effectiveVolumes: VolumeChannels;
  lastRestoredAt: number | null;
  onTriggerAlarm: () => void;
  onOpenSettings: () => void;
  onOpenRoutines: () => void;
}

export const AlarmControlDeck: React.FC<AlarmControlDeckProps> = ({
  config,
  hardware,
  initialVolumes,
  effectiveVolumes,
  lastRestoredAt,
  onTriggerAlarm,
  onOpenSettings,
  onOpenRoutines,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw live acoustic sweep curve (800 - 7000 Hz)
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

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Sweep curve
      const amp = hardware.isActive ? h * 0.34 : h * 0.16;
      const normFreq = hardware.isActive
        ? (hardware.currentSirenHz - config.sirenMinHz) /
          Math.max(1, config.sirenMaxHz - config.sirenMinHz)
        : 0.35;
      const cycles = 2 + normFreq * 11;

      ctx.strokeStyle = hardware.isActive ? '#EF4444' : '#DC2626';
      ctx.lineWidth = hardware.isActive ? 2.5 : 1.75;
      ctx.beginPath();

      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const y = h / 2 + Math.sin(t * Math.PI * 2 * cycles + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      phase += hardware.isActive ? 0.28 : 0.04;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [hardware.isActive, hardware.currentSirenHz, config.sirenMinHz, config.sirenMaxHz]);

  const effectiveTorchHz = config.syncTorchWithScreen
    ? config.screenFlashHz
    : config.torchFlashHz;

  const volumeRows: { label: string; initial: number; current: number }[] = [
    { label: 'Alarme', initial: initialVolumes.alarm, current: effectiveVolumes.alarm },
    { label: 'Sonnerie', initial: initialVolumes.ring, current: effectiveVolumes.ring },
    { label: 'Média', initial: initialVolumes.media, current: effectiveVolumes.media },
    { label: 'Notifications', initial: initialVolumes.notification, current: effectiveVolumes.notification },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
      {/* Left Primary Focal Anchor: Trigger Deck */}
      <section className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 sm:p-8 lg:col-span-7">
        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <AlarmLogo size={56} className="shrink-0" />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Alarme d&apos;urgence
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                  Sirène {config.sirenMinHz}–{config.sirenMaxHz} Hz · Écran {config.screenFlashHz} Hz · Torche {effectiveTorchHz} Hz
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Acoustic Sweep Preview */}
          <div className="mt-6 rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="font-medium text-zinc-300">
                Signal sonore continu ({config.sirenWaveform === 'sawtooth' ? 'Dents de scie' : config.sirenWaveform === 'square' ? 'Carré' : 'Sinus'})
              </span>
              <span className="font-mono tabular-nums font-semibold text-red-400">
                {config.sirenEnabled
                  ? `${config.sirenMinHz} Hz → ${config.sirenMaxHz} Hz`
                  : 'Désactivé'}
              </span>
            </div>
            <canvas
              ref={canvasRef}
              width={560}
              height={88}
              className="mt-3 h-20 w-full rounded-lg"
            />
          </div>

          {/* Active Hardware Summary Grid */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3.5">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Monitor className="h-4 w-4 text-red-400" />
                <span>Écran</span>
              </div>
              <p className="mt-1.5 font-mono tabular-nums text-base font-bold text-white">
                {config.screenFlashEnabled ? `${config.screenFlashHz} Hz` : 'Inactif'}
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {config.screenColorMode === 'red-white'
                  ? 'Rouge / Blanc'
                  : config.screenColorMode === 'red-black'
                    ? 'Rouge / Noir'
                    : config.screenColorMode === 'white-black'
                      ? 'Blanc / Noir'
                      : 'Rouge continu'}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3.5">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Flashlight className="h-4 w-4 text-red-400" />
                <span>Flash caméra</span>
              </div>
              <p className="mt-1.5 font-mono tabular-nums text-base font-bold text-white">
                {config.torchEnabled ? `${effectiveTorchHz} Hz` : 'Inactif'}
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {config.syncTorchWithScreen ? 'Synchronisé écran' : 'Fréquence dédiée'}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/70 bg-[#0E1117] p-3.5">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <BellOff className="h-4 w-4 text-red-400" />
                <span>Mode silencieux</span>
              </div>
              <p className="mt-1.5 text-base font-bold text-white">
                {config.bypassSilentMode ? 'Forcé actif' : 'Respecté'}
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {config.showAlertText ? `Texte « ${config.alertText} »` : 'Texte masqué'}
              </p>
            </div>
          </div>
        </div>

        {/* Primary Action CTA */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onTriggerAlarm}
            className="flex min-h-[56px] flex-1 items-center justify-center gap-3 rounded-xl bg-red-600 px-6 py-3.5 font-display text-base sm:text-lg font-bold tracking-wide text-white shadow-lg shadow-red-950/40 transition-all hover:bg-red-500 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Déclencher l&apos;alarme</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex min-h-[56px] items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3.5 text-sm font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 hover:text-white whitespace-nowrap shrink-0"
          >
            Ajuster les paramètres
          </button>
        </div>
      </section>

      {/* Right Column: Volume Override & Restore Monitor + Routine Quick Launch */}
      <section className="flex flex-col justify-between gap-6 lg:col-span-5">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-5 w-5 text-red-500" />
              <h2 className="font-display text-lg font-bold text-white">
                Gestion des volumes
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

          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Avant déclenchement, l&apos;application mémorise vos niveaux puis pousse tous les canaux au maximum (même en mode silencieux). À l&apos;acquittement, tout revient à l&apos;initial.
          </p>

          <div className="mt-4 space-y-3">
            {volumeRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">{row.label}</span>
                  <span className="font-mono tabular-nums text-zinc-400">
                    Initial {row.initial}% · Actuel{' '}
                    <strong className={row.current === 100 && hardware.isActive ? 'text-red-400' : 'text-white'}>
                      {row.current}%
                    </strong>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      hardware.isActive && config.forceMaxVolume ? 'bg-red-500' : 'bg-zinc-300'
                    }`}
                    style={{ width: `${row.current}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-xs">
            <span className="text-zinc-400">Mode silencieux / NPD</span>
            <span className="font-semibold text-zinc-200">
              {hardware.isActive && config.bypassSilentMode
                ? 'Contourné pendant alerte'
                : effectiveVolumes.silentMode
                  ? 'Silencieux actif (préservé)'
                  : 'Normal'}
            </span>
          </div>

          {lastRestoredAt && !hardware.isActive && (
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Volumes initiaux restaurés après acquittement.</span>
            </div>
          )}
        </div>

        {/* Samsung Routines Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <Zap className="h-5 w-5 text-red-500" />
              <h2 className="font-display text-lg font-bold text-white">
                Samsung Modes &amp; Routines
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Déclenchez l&apos;alarme automatiquement depuis One UI (SMS, notification, bouton latéral ou scénario) sans confirmation intermédiaire.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenRoutines}
            className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-zinc-700 bg-[#0B0D11] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-red-500/60 hover:bg-zinc-900 whitespace-nowrap"
          >
            Configurer une routine Samsung
          </button>
        </div>
      </section>
    </div>
  );
};
