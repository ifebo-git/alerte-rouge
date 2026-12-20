import React, { useState } from 'react';
import { ArrowLeft, Flashlight, Monitor, Play, RotateCcw, Smartphone, Volume2 } from 'lucide-react';
import {
  ALARM_ORDER,
  ALARM_THEMES,
  AlarmConfig,
  AlarmId,
  AUTO_ACK_OPTIONS,
  createDefaultAlarmConfig,
  DEFAULT_INITIAL_VOLUMES,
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
  VolumeChannels,
} from '../types/alarm';
import { textToMorseDisplay } from '../utils/morseCode';

interface SettingsPanelProps {
  selectedAlarmId: AlarmId;
  config: AlarmConfig;
  initialVolumes: VolumeChannels;
  onSelectAlarm: (id: AlarmId) => void;
  onChangeConfig: (next: AlarmConfig) => void;
  onChangeInitialVolumes: (next: VolumeChannels) => void;
  onTriggerAlarm: (id: AlarmId) => void;
  onBack: () => void;
}

type CategoryTab = 'screen' | 'siren' | 'vibration' | 'flash';

const selectClass =
  'mt-1.5 min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-medium text-white focus:outline-none focus:ring-2';

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  selectedAlarmId,
  config,
  initialVolumes,
  onSelectAlarm,
  onChangeConfig,
  onChangeInitialVolumes,
  onTriggerAlarm,
  onBack,
}) => {
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('screen');
  const theme = ALARM_THEMES[selectedAlarmId];

  const update = <K extends keyof AlarmConfig>(key: K, value: AlarmConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  const handleMinHzChange = (nextMin: number) => {
    let nextMax = config.sirenMaxHz;
    if (nextMax <= nextMin) {
      const higherOption = SIREN_FREQ_OPTIONS.find((f) => f > nextMin);
      nextMax = higherOption ?? 7000;
    }
    onChangeConfig({
      ...config,
      sirenMinHz: nextMin,
      sirenMaxHz: nextMax,
    });
  };

  const validMaxOptions = SIREN_FREQ_OPTIONS.filter((f) => f > config.sirenMinHz);

  const categoryButtons: { id: CategoryTab; label: string; icon: React.ReactNode }[] = [
    { id: 'screen', label: 'Écran', icon: <Monitor className="h-4 w-4" /> },
    { id: 'siren', label: 'Sirène', icon: <Volume2 className="h-4 w-4" /> },
    { id: 'vibration', label: 'Vibreur', icon: <Smartphone className="h-4 w-4" /> },
    { id: 'flash', label: 'Flash', icon: <Flashlight className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Header secondaire : Retour + Alarme sélectionnée + Tester / Réinitialiser */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-[#12151C] p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-bold text-white hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour</span>
          </button>

          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold truncate" style={{ color: theme.hex }}>
              Paramètres · {theme.label}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Alarme à paramétrer"
            value={selectedAlarmId}
            onChange={(e) => onSelectAlarm(e.target.value as AlarmId)}
            style={{ borderColor: theme.hex }}
            className="min-h-[44px] rounded-xl border-2 bg-[#0B0D11] px-3 text-sm font-bold text-white focus:outline-none"
          >
            {ALARM_ORDER.map((id) => (
              <option key={id} value={id}>
                {ALARM_THEMES[id].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              onChangeConfig(createDefaultAlarmConfig(selectedAlarmId));
              onChangeInitialVolumes(DEFAULT_INITIAL_VOLUMES);
            }}
            style={{ borderColor: theme.hex, color: theme.hex }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border bg-[#0B0D11] px-3.5 text-xs font-bold hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Réinitialiser</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerAlarm(selectedAlarmId)}
            style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Tester</span>
          </button>
        </div>
      </div>

      {/* Délai acquittement automatique (10 s à 5 min) */}
      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-7">
            <label htmlFor="auto-ack-seconds" className="block text-sm font-bold text-white">
              Délai acquittement automatique
            </label>
            <p className="mt-0.5 text-xs text-zinc-400">
              Acquitte l&apos;alarme automatiquement (10 s à 5 min) si personne n&apos;appuie sur acquitter.
            </p>
          </div>
          <div className="sm:col-span-5">
            <select
              id="auto-ack-seconds"
              value={config.autoAckSeconds}
              onChange={(e) => update('autoAckSeconds', Number(e.target.value))}
              style={{ borderColor: theme.borderHex }}
              className="min-h-[48px] w-full rounded-xl border bg-[#0B0D11] px-3.5 text-sm font-medium text-white focus:outline-none focus:ring-2"
            >
              {AUTO_ACK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4 Boutons de catégorie : Écran, Sirène, Vibreur, Flash */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {categoryButtons.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              style={
                active
                  ? { backgroundColor: theme.hex, color: theme.textOnAccent, borderColor: theme.hex }
                  : { backgroundColor: '#12151C', color: theme.hex, borderColor: theme.borderHex }
              }
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              {cat.icon}
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sous-écran 1 : ÉCRAN */}
      {activeCategory === 'screen' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
            Écran — {theme.label}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="screen-enabled" className="block text-xs font-medium text-zinc-300">
                Clignotement écran
              </label>
              <select
                id="screen-enabled"
                value={config.screenFlashEnabled ? 'on' : 'off'}
                onChange={(e) => update('screenFlashEnabled', e.target.value === 'on')}
                className={selectClass}
              >
                <option value="on">Activé</option>
                <option value="off">Désactivé</option>
              </select>
            </div>

            <div>
              <label htmlFor="screen-hz" className="block text-xs font-medium text-zinc-300">
                Fréquence alternance couleur
              </label>
              <select
                id="screen-hz"
                value={config.screenMorseEnabled ? -1 : config.screenFlashHz}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val === -1) {
                    onChangeConfig({ ...config, screenMorseEnabled: true });
                  } else {
                    onChangeConfig({
                      ...config,
                      screenMorseEnabled: false,
                      screenFlashHz: val,
                    });
                  }
                }}
                disabled={!config.screenFlashEnabled}
                className={selectClass}
              >
                {SCREEN_HZ_OPTIONS.map((hz) => (
                  <option key={hz} value={hz}>
                    {hz} Hz
                  </option>
                ))}
                <option value={-1}>Code Morse (message)</option>
              </select>
            </div>

            <div>
              <label htmlFor="morse-dot-ms" className="block text-xs font-medium text-zinc-300">
                Vitesse du code Morse
              </label>
              <select
                id="morse-dot-ms"
                value={config.morseDotMs}
                onChange={(e) => update('morseDotMs', Number(e.target.value))}
                className={selectClass}
              >
                {MORSE_DOT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="screen-color-mode" className="block text-xs font-medium text-zinc-300">
                Alternance couleur ({theme.shortLabel})
              </label>
              <select
                id="screen-color-mode"
                value={config.screenColorMode}
                onChange={(e) => update('screenColorMode', e.target.value as ScreenColorMode)}
                className={selectClass}
              >
                <option value="color-white">{theme.shortLabel} / Blanc</option>
                <option value="color-black">{theme.shortLabel} / Noir</option>
                <option value="solid-color">{theme.shortLabel} fixe</option>
              </select>
            </div>

            <div>
              <label htmlFor="screen-brightness" className="block text-xs font-medium text-zinc-300">
                Luminosité maximale
              </label>
              <select
                id="screen-brightness"
                value={config.screenMaxBrightness ? 'on' : 'off'}
                onChange={(e) => update('screenMaxBrightness', e.target.value === 'on')}
                className={selectClass}
              >
                <option value="on">Activée (100% + écran allumé)</option>
                <option value="off">Normale</option>
              </select>
            </div>

            <div>
              <label htmlFor="show-alert-text" className="block text-xs font-medium text-zinc-300">
                Affichage du message
              </label>
              <select
                id="show-alert-text"
                value={config.showAlertText ? 'on' : 'off'}
                onChange={(e) => update('showAlertText', e.target.value === 'on')}
                className={selectClass}
              >
                <option value="on">Affiché</option>
                <option value="off">Masqué</option>
              </select>
            </div>

            <div>
              <label htmlFor="alert-text-input" className="block text-xs font-medium text-zinc-300">
                Message affiché personnalisable
              </label>
              <input
                id="alert-text-input"
                type="text"
                value={config.alertText}
                onChange={(e) => update('alertText', e.target.value)}
                placeholder={theme.defaultMessage}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-semibold text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="text-orientation" className="block text-xs font-medium text-zinc-300">
                Orientation texte
              </label>
              <select
                id="text-orientation"
                value={config.textOrientation}
                onChange={(e) => update('textOrientation', e.target.value as TextOrientation)}
                className={selectClass}
              >
                <option value="0">Normal (0°)</option>
                <option value="180">Inversé (180°)</option>
                <option value="-90">Vertical gauche (-90°)</option>
                <option value="90">Vertical droite (+90°)</option>
              </select>
            </div>

            <div>
              <label htmlFor="text-fit-mode" className="block text-xs font-medium text-zinc-300">
                Taille du texte
              </label>
              <select
                id="text-fit-mode"
                value={config.textFitMode}
                onChange={(e) => update('textFitMode', e.target.value as TextFitMode)}
                className={selectClass}
              >
                <option value="single-line">Taille adaptée sur 1 ligne</option>
                <option value="multi-line">Plusieurs lignes sans scission de mot</option>
              </select>
            </div>
          </div>

          {/* Aperçu Code Morse du message */}
          <div className="rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">
              Aperçu code Morse du message (« {config.alertText || theme.defaultMessage} »)
            </p>
            <p
              className="mt-1 font-mono text-sm font-bold tracking-widest break-words"
              style={{ color: theme.hex }}
            >
              {textToMorseDisplay(config.alertText || theme.defaultMessage) || '··· ——— ···'}
            </p>
          </div>
        </section>
      )}

      {/* Sous-écran 2 : SIRÈNE */}
      {activeCategory === 'siren' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
            <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
              Sirène (50 Hz – 7000 Hz) — {theme.label}
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="siren-enabled" className="block text-xs font-medium text-zinc-300">
                  Sirène sonore
                </label>
                <select
                  id="siren-enabled"
                  value={config.sirenEnabled ? 'on' : 'off'}
                  onChange={(e) => update('sirenEnabled', e.target.value === 'on')}
                  className={selectClass}
                >
                  <option value="on">Activée</option>
                  <option value="off">Désactivée</option>
                </select>
              </div>

              <div>
                <label htmlFor="siren-mode" className="block text-xs font-medium text-zinc-300">
                  Mode sirène
                </label>
                <select
                  id="siren-mode"
                  value={config.sirenMorseEnabled ? 'morse' : 'sweep'}
                  onChange={(e) => update('sirenMorseEnabled', e.target.value === 'morse')}
                  disabled={!config.sirenEnabled}
                  className={selectClass}
                >
                  <option value="sweep">Fréquence alternée (normale)</option>
                  <option value="morse">Code Morse (fréquence haute uniquement)</option>
                </select>
              </div>

              <div>
                <label htmlFor="siren-waveform" className="block text-xs font-medium text-zinc-300">
                  Forme du signal sonore
                </label>
                <select
                  id="siren-waveform"
                  value={config.sirenWaveform}
                  onChange={(e) => update('sirenWaveform', e.target.value as SirenWaveform)}
                  disabled={!config.sirenEnabled || config.sirenMorseEnabled}
                  className={selectClass}
                >
                  <option value="sawtooth-up">Dent de scie croissante</option>
                  <option value="sawtooth-down">Dent de scie décroissante</option>
                  <option value="triangle">Triangle</option>
                  <option value="square">Carré</option>
                  <option value="sine">Sinusoïdale</option>
                  <option value="random">Aléatoire</option>
                </select>
              </div>

              <div>
                <label htmlFor="siren-min-hz" className="block text-xs font-medium text-zinc-300">
                  Fréquence basse (50–6500 Hz)
                </label>
                <select
                  id="siren-min-hz"
                  value={config.sirenMinHz}
                  onChange={(e) => handleMinHzChange(Number(e.target.value))}
                  disabled={!config.sirenEnabled || config.sirenMorseEnabled}
                  className={selectClass}
                >
                  {SIREN_FREQ_OPTIONS.filter((f) => f < 7000).map((f) => (
                    <option key={f} value={f}>
                      {f} Hz
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="siren-max-hz" className="block text-xs font-medium text-zinc-300">
                  {config.sirenMorseEnabled
                    ? 'Fréquence d’émission Morse (haute)'
                    : `Fréquence haute (> ${config.sirenMinHz} Hz, max 7000)`}
                </label>
                <select
                  id="siren-max-hz"
                  value={config.sirenMaxHz}
                  onChange={(e) => update('sirenMaxHz', Number(e.target.value))}
                  disabled={!config.sirenEnabled}
                  className={selectClass}
                >
                  {validMaxOptions.map((f) => (
                    <option key={f} value={f}>
                      {f} Hz
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="siren-duration" className="block text-xs font-medium text-zinc-300">
                  Durée de l&apos;alternance (0.4s – 10s)
                </label>
                <select
                  id="siren-duration"
                  value={config.sirenSweepDurationSec}
                  onChange={(e) => update('sirenSweepDurationSec', Number(e.target.value))}
                  disabled={!config.sirenEnabled || config.sirenMorseEnabled}
                  className={selectClass}
                >
                  {SIREN_DURATION_OPTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec.toFixed(1)} s
                    </option>
                  ))}
                </select>
              </div>

              {config.sirenMorseEnabled && (
                <div>
                  <label htmlFor="siren-morse-speed" className="block text-xs font-medium text-zinc-300">
                    Vitesse du code Morse (partagée)
                  </label>
                  <select
                    id="siren-morse-speed"
                    value={config.morseDotMs}
                    onChange={(e) => update('morseDotMs', Number(e.target.value))}
                    disabled={!config.sirenEnabled}
                    className={selectClass}
                  >
                    {MORSE_DOT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="siren-volume" className="block text-xs font-medium text-zinc-300">
                  Volume de la sirène
                </label>
                <select
                  id="siren-volume"
                  value={config.sirenVolume}
                  onChange={(e) => update('sirenVolume', Number(e.target.value))}
                  className={selectClass}
                >
                  {SIREN_VOLUME_OPTIONS.map((vol) => (
                    <option key={vol} value={vol}>
                      {vol} %
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="force-max-vol" className="block text-xs font-medium text-zinc-300">
                  Volumes système pendant l&apos;alerte
                </label>
                <select
                  id="force-max-vol"
                  value={config.forceMaxVolume ? 'max' : 'keep'}
                  onChange={(e) => update('forceMaxVolume', e.target.value === 'max')}
                  className={selectClass}
                >
                  <option value="max">Tout forcer à 100% MAX</option>
                  <option value="keep">Conserver volumes actuels</option>
                </select>
              </div>

              <div>
                <label htmlFor="bypass-silent" className="block text-xs font-medium text-zinc-300">
                  Mode silencieux / NPD
                </label>
                <select
                  id="bypass-silent"
                  value={config.bypassSilentMode ? 'force' : 'respect'}
                  onChange={(e) => update('bypassSilentMode', e.target.value === 'force')}
                  className={selectClass}
                >
                  <option value="force">Forcer même en silencieux</option>
                  <option value="respect">Respecter le mode silencieux</option>
                </select>
              </div>

              <div>
                <label htmlFor="restore-vol" className="block text-xs font-medium text-zinc-300">
                  Restauration à l&apos;acquittement
                </label>
                <select
                  id="restore-vol"
                  value={config.restoreVolumeOnAck ? 'restore' : 'keep'}
                  onChange={(e) => update('restoreVolumeOnAck', e.target.value === 'restore')}
                  className={selectClass}
                >
                  <option value="restore">Restaurer les volumes initiaux</option>
                  <option value="keep">Ne pas restaurer</option>
                </select>
              </div>
            </div>

            {config.sirenMorseEnabled && (
              <div className="rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-3.5">
                <p className="text-[11px] font-semibold text-zinc-400">
                  Séquence Morse émise à {config.sirenMaxHz} Hz (« {config.alertText || theme.defaultMessage} »)
                </p>
                <p
                  className="mt-1 font-mono text-sm font-bold tracking-widest break-words"
                  style={{ color: theme.hex }}
                >
                  {textToMorseDisplay(config.alertText || theme.defaultMessage) || '··· ——— ···'}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6">
            <h3 className="font-display text-base font-bold text-white">
              Simulation des volumes initiaux du téléphone (test web)
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-5">
              <div>
                <label htmlFor="sim-silent" className="block text-xs text-zinc-400">
                  Mode silencieux initial
                </label>
                <select
                  id="sim-silent"
                  value={initialVolumes.silentMode ? 'on' : 'off'}
                  onChange={(e) =>
                    onChangeInitialVolumes({
                      ...initialVolumes,
                      silentMode: e.target.value === 'on',
                    })
                  }
                  className={selectClass}
                >
                  <option value="on">Silencieux activé</option>
                  <option value="off">Normal</option>
                </select>
              </div>

              {(
                [
                  ['alarm', 'Alarme'],
                  ['ring', 'Sonnerie'],
                  ['media', 'Média'],
                  ['notification', 'Notifications'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label htmlFor={`sim-${key}`} className="block text-xs text-zinc-400">
                    Volume {label}
                  </label>
                  <select
                    id={`sim-${key}`}
                    value={initialVolumes[key]}
                    onChange={(e) =>
                      onChangeInitialVolumes({
                        ...initialVolumes,
                        [key]: Number(e.target.value),
                      })
                    }
                    className={selectClass}
                  >
                    {[0, 15, 25, 35, 50, 75, 100].map((v) => (
                      <option key={v} value={v}>
                        {v}%
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Sous-écran 3 : VIBREUR */}
      {activeCategory === 'vibration' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
            Vibreur — {theme.label}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vib-enabled" className="block text-xs font-medium text-zinc-300">
                Activer le vibreur
              </label>
              <select
                id="vib-enabled"
                value={config.vibrationEnabled ? 'on' : 'off'}
                onChange={(e) => update('vibrationEnabled', e.target.value === 'on')}
                className={selectClass}
              >
                <option value="on">Activé</option>
                <option value="off">Désactivé</option>
              </select>
            </div>

            <div>
              <label htmlFor="vib-type" className="block text-xs font-medium text-zinc-300">
                Type de vibration
              </label>
              <select
                id="vib-type"
                value={config.vibrationType}
                onChange={(e) => update('vibrationType', e.target.value as VibrationType)}
                disabled={!config.vibrationEnabled}
                className={selectClass}
              >
                <option value="continuous">Continu</option>
                <option value="pulse-fast">Pulsations rapides</option>
                <option value="pulse-slow">Pulsations lentes</option>
                <option value="sos">SOS (· · · — — — · · ·)</option>
                <option value="double-beat">Double battement</option>
                <option value="morse">Code Morse (message)</option>
              </select>
            </div>

            {config.vibrationType === 'morse' && (
              <div className="sm:col-span-2">
                <label htmlFor="vib-morse-speed" className="block text-xs font-medium text-zinc-300">
                  Vitesse du code Morse (partagée)
                </label>
                <select
                  id="vib-morse-speed"
                  value={config.morseDotMs}
                  onChange={(e) => update('morseDotMs', Number(e.target.value))}
                  disabled={!config.vibrationEnabled}
                  className={selectClass}
                >
                  {MORSE_DOT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {config.vibrationType === 'morse' && (
            <div className="rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-3.5">
              <p className="text-[11px] font-semibold text-zinc-400">
                Séquence Morse vibrée (« {config.alertText || theme.defaultMessage} »)
              </p>
              <p
                className="mt-1 font-mono text-sm font-bold tracking-widest break-words"
                style={{ color: theme.hex }}
              >
                {textToMorseDisplay(config.alertText || theme.defaultMessage) || '··· ——— ···'}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Sous-écran 4 : FLASH APPAREIL PHOTO */}
      {activeCategory === 'flash' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
            Flash appareil photo — {theme.label}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="torch-enabled" className="block text-xs font-medium text-zinc-300">
                Flash LED
              </label>
              <select
                id="torch-enabled"
                value={config.torchEnabled ? 'on' : 'off'}
                onChange={(e) => update('torchEnabled', e.target.value === 'on')}
                className={selectClass}
              >
                <option value="on">Activé</option>
                <option value="off">Désactivé</option>
              </select>
            </div>

            <div>
              <label htmlFor="torch-sync" className="block text-xs font-medium text-zinc-300">
                Synchro avec écran
              </label>
              <select
                id="torch-sync"
                value={config.syncTorchWithScreen ? 'yes' : 'no'}
                onChange={(e) => update('syncTorchWithScreen', e.target.value === 'yes')}
                disabled={!config.torchEnabled}
                className={selectClass}
              >
                <option value="yes">
                  {config.screenMorseEnabled
                    ? 'Oui (suit le Code Morse écran)'
                    : `Oui (${config.screenFlashHz} Hz)`}
                </option>
                <option value="no">Non (dédiée)</option>
              </select>
            </div>

            <div>
              <label htmlFor="torch-hz" className="block text-xs font-medium text-zinc-300">
                Fréquence flash
              </label>
              <select
                id="torch-hz"
                value={
                  config.syncTorchWithScreen
                    ? config.screenMorseEnabled
                      ? -1
                      : config.screenFlashHz
                    : config.torchMorseEnabled
                      ? -1
                      : config.torchFlashHz
                }
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val === -1) {
                    onChangeConfig({ ...config, torchMorseEnabled: true });
                  } else {
                    onChangeConfig({
                      ...config,
                      torchMorseEnabled: false,
                      torchFlashHz: val,
                    });
                  }
                }}
                disabled={!config.torchEnabled || config.syncTorchWithScreen}
                className={selectClass}
              >
                {TORCH_HZ_OPTIONS.map((hz) => (
                  <option key={hz} value={hz}>
                    {hz} Hz
                  </option>
                ))}
                <option value={-1}>Code Morse (message)</option>
              </select>
            </div>

            <div>
              <label htmlFor="torch-morse-speed" className="block text-xs font-medium text-zinc-300">
                Vitesse du code Morse (partagée)
              </label>
              <select
                id="torch-morse-speed"
                value={config.morseDotMs}
                onChange={(e) => update('morseDotMs', Number(e.target.value))}
                disabled={!config.torchEnabled}
                className={selectClass}
              >
                {MORSE_DOT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(config.torchMorseEnabled ||
            (config.syncTorchWithScreen && config.screenMorseEnabled)) && (
            <div className="rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-3.5">
              <p className="text-[11px] font-semibold text-zinc-400">
                Séquence Morse émise par le flash (« {config.alertText || theme.defaultMessage} »)
              </p>
              <p
                className="mt-1 font-mono text-sm font-bold tracking-widest break-words"
                style={{ color: theme.hex }}
              >
                {textToMorseDisplay(config.alertText || theme.defaultMessage) || '··· ——— ···'}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
