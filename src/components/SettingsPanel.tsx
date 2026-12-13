import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  AlarmConfig,
  AlertTextSize,
  DEFAULT_ALARM_CONFIG,
  DEFAULT_INITIAL_VOLUMES,
  ScreenColorMode,
  SirenWaveform,
  VolumeChannels,
} from '../types/alarm';

interface SettingsPanelProps {
  config: AlarmConfig;
  initialVolumes: VolumeChannels;
  onChangeConfig: (next: AlarmConfig) => void;
  onChangeInitialVolumes: (next: VolumeChannels) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  config,
  initialVolumes,
  onChangeConfig,
  onChangeInitialVolumes,
}) => {
  const update = <K extends keyof AlarmConfig>(key: K, value: AlarmConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  const colorModes: { id: ScreenColorMode; label: string }[] = [
    { id: 'red-white', label: 'Rouge / Blanc' },
    { id: 'red-black', label: 'Rouge / Noir' },
    { id: 'white-black', label: 'Blanc / Noir' },
    { id: 'solid-red', label: 'Rouge fixe' },
  ];

  const waveforms: { id: SirenWaveform; label: string }[] = [
    { id: 'sawtooth', label: 'Dents de scie' },
    { id: 'square', label: 'Carré' },
    { id: 'sine', label: 'Sinusoïde' },
  ];

  const textSizes: { id: AlertTextSize; label: string }[] = [
    { id: 'large', label: 'Grand' },
    { id: 'xlarge', label: 'Très grand' },
    { id: 'fullscreen', label: 'Plein écran' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Paramètres de l&apos;application
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Toutes les fréquences, couleurs et règles de volume sont appliquées en direct et incluses dans l&apos;export Android.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onChangeConfig(DEFAULT_ALARM_CONFIG);
            onChangeInitialVolumes(DEFAULT_INITIAL_VOLUMES);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Réinitialiser</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Screen Flash & "Alerte" Display */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Écran &amp; Affichage « {config.alertText || 'Alerte'} »
            </h3>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-300">
              <input
                type="checkbox"
                checked={config.screenFlashEnabled}
                onChange={(e) => update('screenFlashEnabled', e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>Clignotement actif</span>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>Fréquence du flash écran</span>
              <span className="font-mono tabular-nums font-bold text-red-400">
                {config.screenFlashHz} Hz
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={config.screenFlashHz}
              onChange={(e) => update('screenFlashHz', Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-300">
              Alternance de couleurs intense
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {colorModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => update('screenColorMode', m.id)}
                  className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    config.screenColorMode === m.id
                      ? 'bg-red-600 text-white'
                      : 'border border-zinc-800 bg-[#0B0D11] text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-zinc-800/80 pt-4">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-sm text-zinc-200">
              <span>Afficher en grand sur l&apos;écran</span>
              <input
                type="checkbox"
                checked={config.showAlertText}
                onChange={(e) => update('showAlertText', e.target.checked)}
                className="h-5 w-5 accent-red-600"
              />
            </label>

            {config.showAlertText && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="alert-text-input" className="block text-xs text-zinc-400">
                    Message affiché
                  </label>
                  <input
                    id="alert-text-input"
                    type="text"
                    value={config.alertText}
                    onChange={(e) => update('alertText', e.target.value)}
                    placeholder="Alerte"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-semibold text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="block text-xs text-zinc-400">Taille du texte</span>
                  <div className="mt-1.5 flex gap-1.5">
                    {textSizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => update('alertTextSize', s.id)}
                        className={`min-h-[44px] flex-1 rounded-xl px-2 text-xs font-semibold whitespace-nowrap ${
                          config.alertTextSize === s.id
                            ? 'bg-red-600 text-white'
                            : 'border border-zinc-800 bg-[#0B0D11] text-zinc-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-sm text-zinc-200">
              <span>Luminosité maximale &amp; écran maintenu allumé</span>
              <input
                type="checkbox"
                checked={config.screenMaxBrightness}
                onChange={(e) => update('screenMaxBrightness', e.target.checked)}
                className="h-5 w-5 accent-red-600"
              />
            </label>
          </div>
        </section>

        {/* 2. Siren 800-7000 Hz & Camera Torch */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Sirène acoustique &amp; Flash LED
            </h3>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-300">
              <input
                type="checkbox"
                checked={config.sirenEnabled}
                onChange={(e) => update('sirenEnabled', e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>Sirène active</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Fréquence basse</span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {config.sirenMinHz} Hz
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={2500}
                step={50}
                value={config.sirenMinHz}
                onChange={(e) => update('sirenMinHz', Number(e.target.value))}
                className="mt-2 h-2 w-full cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Fréquence haute</span>
                <span className="font-mono tabular-nums font-bold text-red-400">
                  {config.sirenMaxHz} Hz
                </span>
              </div>
              <input
                type="range"
                min={3000}
                max={10000}
                step={100}
                value={config.sirenMaxHz}
                onChange={(e) => update('sirenMaxHz', Number(e.target.value))}
                className="mt-2 h-2 w-full cursor-pointer"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Durée du cycle de balayage</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {config.sirenSweepDurationSec.toFixed(1)} s
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={3.5}
              step={0.1}
              value={config.sirenSweepDurationSec}
              onChange={(e) => update('sirenSweepDurationSec', Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-300">Forme d&apos;onde</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {waveforms.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => update('sirenWaveform', w.id)}
                  className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                    config.sirenWaveform === w.id
                      ? 'bg-red-600 text-white'
                      : 'border border-zinc-800 bg-[#0B0D11] text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Torch */}
          <div className="space-y-3 border-t border-zinc-800/80 pt-4">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-sm font-medium text-zinc-200">
              <span>Clignotement flash appareil photo</span>
              <input
                type="checkbox"
                checked={config.torchEnabled}
                onChange={(e) => update('torchEnabled', e.target.checked)}
                className="h-5 w-5 accent-red-600"
              />
            </label>

            {config.torchEnabled && (
              <>
                <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-xs text-zinc-300">
                  <span>Synchroniser sur la fréquence de l&apos;écran ({config.screenFlashHz} Hz)</span>
                  <input
                    type="checkbox"
                    checked={config.syncTorchWithScreen}
                    onChange={(e) => update('syncTorchWithScreen', e.target.checked)}
                    className="h-4 w-4 accent-red-600"
                  />
                </label>

                {!config.syncTorchWithScreen && (
                  <div>
                    <div className="flex justify-between text-xs text-zinc-300">
                      <span>Fréquence flash caméra</span>
                      <span className="font-mono tabular-nums font-bold text-red-400">
                        {config.torchFlashHz} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={15}
                      step={0.5}
                      value={config.torchFlashHz}
                      onChange={(e) => update('torchFlashHz', Number(e.target.value))}
                      className="mt-2 h-2 w-full cursor-pointer"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* 3. Volumes & Silent Mode Override */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold text-white">
              Contournement silencieux &amp; restauration
            </h3>
            <p className="text-xs text-zinc-400">
              Comportement appliqué lors du déclenchement et de l&apos;acquittement.
            </p>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between pt-2 text-sm text-zinc-200">
              <span>Désactiver provisoirement les réglages de volume et tout mettre à 100%</span>
              <input
                type="checkbox"
                checked={config.forceMaxVolume}
                onChange={(e) => update('forceMaxVolume', e.target.checked)}
                className="h-5 w-5 shrink-0 accent-red-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-sm text-zinc-200">
              <span>Forcer le fonctionnement même en mode silencieux / NPD</span>
              <input
                type="checkbox"
                checked={config.bypassSilentMode}
                onChange={(e) => update('bypassSilentMode', e.target.checked)}
                className="h-5 w-5 shrink-0 accent-red-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-sm text-zinc-200">
              <span>Restaurer les volumes initiaux dès l&apos;acquittement</span>
              <input
                type="checkbox"
                checked={config.restoreVolumeOnAck}
                onChange={(e) => update('restoreVolumeOnAck', e.target.checked)}
                className="h-5 w-5 shrink-0 accent-red-600"
              />
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">
                Simulation de vos volumes initiaux avant alerte
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={initialVolumes.silentMode}
                  onChange={(e) =>
                    onChangeInitialVolumes({ ...initialVolumes, silentMode: e.target.checked })
                  }
                  className="h-4 w-4 accent-red-600"
                />
                <span>Mode silencieux actif</span>
              </label>
            </div>

            {(
              [
                ['alarm', 'Alarme'],
                ['ring', 'Sonnerie'],
                ['media', 'Média'],
                ['notification', 'Notifications'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-4 text-zinc-400">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={initialVolumes[key]}
                  onChange={(e) =>
                    onChangeInitialVolumes({
                      ...initialVolumes,
                      [key]: Number(e.target.value),
                    })
                  }
                  className="col-span-6 h-1.5 cursor-pointer"
                />
                <span className="col-span-2 text-right font-mono tabular-nums text-zinc-200">
                  {initialVolumes[key]}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
