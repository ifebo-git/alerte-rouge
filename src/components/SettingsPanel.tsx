import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ClipboardPaste,
  Copy,
  Flashlight,
  Monitor,
  Play,
  Radio,
  RotateCcw,
  Smartphone,
  Timer,
  Volume2,
} from 'lucide-react';
import {
  ALARM_ORDER,
  ALARM_THEMES,
  AlarmConfig,
  AlarmId,
  AlarmProfilesMap,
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
import { decodeAlarmCode, encodeAlarmCode } from '../utils/alarmCodec';
import { textToMorseDisplay } from '../utils/morseCode';

interface SettingsPanelProps {
  selectedAlarmId: AlarmId;
  profiles: AlarmProfilesMap;
  config: AlarmConfig;
  initialVolumes: VolumeChannels;
  onSelectAlarm: (id: AlarmId) => void;
  onChangeConfig: (next: AlarmConfig) => void;
  onImportAlarm: (id: AlarmId, next: AlarmConfig) => void;
  onChangeInitialVolumes: (next: VolumeChannels) => void;
  onTriggerAlarm: (id: AlarmId) => void;
  onBack: () => void;
}

type CategoryTab = 'screen' | 'siren' | 'vibration' | 'flash' | 'morse' | 'autoack' | 'transfer';

const selectClass =
  'mt-1.5 min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-medium text-white focus:outline-none focus:ring-2';

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  selectedAlarmId,
  profiles,
  config,
  initialVolumes,
  onSelectAlarm,
  onChangeConfig,
  onImportAlarm,
  onChangeInitialVolumes,
  onTriggerAlarm,
  onBack,
}) => {
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('screen');
  const [importInput, setImportInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeGuardMsg, setActiveGuardMsg] = useState<string | null>(null);
  const exportInputRef = useRef<HTMLInputElement | null>(null);

  const theme = ALARM_THEMES[selectedAlarmId];

  const update = <K extends keyof AlarmConfig>(key: K, value: AlarmConfig[K]) => {
    setActiveGuardMsg(null);
    onChangeConfig({ ...config, [key]: value });
  };

  const activeCount = useMemo(
    () => ALARM_ORDER.filter((id) => profiles[id].active).length,
    [profiles]
  );

  const handleToggleActive = (nextActive: boolean) => {
    if (!nextActive && config.active && activeCount <= 1) {
      setActiveGuardMsg('Au moins 1 alarme doit rester active sur la page principale.');
      return;
    }
    update('active', nextActive);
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
  const exportCode = useMemo(
    () => encodeAlarmCode(selectedAlarmId, config),
    [selectedAlarmId, config]
  );

  const handleCopyExportCode = async () => {
    try {
      await navigator.clipboard.writeText(exportCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      exportInputRef.current?.select();
    }
  };

  const handlePasteImportCode = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setImportInput(text.trim());
        setImportFeedback(null);
      }
    } catch {
      setImportFeedback({
        type: 'err',
        text: 'Collage automatique bloqué : collez manuellement dans le champ ci-dessus.',
      });
    }
  };

  const handleImportSubmit = () => {
    const result = decodeAlarmCode(importInput);
    if (!result.ok) {
      setImportFeedback({ type: 'err', text: result.error });
      return;
    }
    const { alarmId, config: decoded } = result.value;
    // Assure qu'au moins 1 alarme reste active
    const wouldLeaveZeroActive =
      !decoded.active &&
      ALARM_ORDER.filter((id) => (id === alarmId ? false : profiles[id].active)).length === 0;
    const finalConfig = wouldLeaveZeroActive ? { ...decoded, active: true } : decoded;
    onImportAlarm(alarmId, finalConfig);
    setImportFeedback({
      type: 'ok',
      text: `${ALARM_THEMES[alarmId].label} importée avec succès${
        wouldLeaveZeroActive ? ' (maintenue active).' : '.'
      }`,
    });
  };

  const torchIsMorse =
    config.torchMorseEnabled || (config.syncTorchWithScreen && config.screenMorseEnabled);

  const categoryButtons: { id: CategoryTab; label: string; icon: React.ReactNode }[] = [
    { id: 'screen', label: 'Écran', icon: <Monitor className="h-4 w-4" /> },
    { id: 'siren', label: 'Sirène', icon: <Volume2 className="h-4 w-4" /> },
    { id: 'vibration', label: 'Vibreur', icon: <Smartphone className="h-4 w-4" /> },
    { id: 'flash', label: 'Flash', icon: <Flashlight className="h-4 w-4" /> },
    { id: 'morse', label: 'Morse', icon: <Radio className="h-4 w-4" /> },
    { id: 'autoack', label: 'Acquitt.', icon: <Timer className="h-4 w-4" /> },
  ];

  const isTransferOpen = activeCategory === 'transfer';

  return (
    <div className="space-y-5">
      {/* Header secondaire : Retour + Alarme sélectionnée + Import/Export / Réinitialiser / Tester */}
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
            <h2
              className="font-display text-xl sm:text-2xl font-bold truncate"
              style={{ color: theme.hex }}
            >
              Paramètres · {theme.label}
            </h2>
            <p className="text-xs text-zinc-400">
              {activeCount} / {ALARM_ORDER.length} alarmes actives sur l&apos;accueil
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Alarme à paramétrer"
            value={selectedAlarmId}
            onChange={(e) => {
              setActiveGuardMsg(null);
              onSelectAlarm(e.target.value as AlarmId);
            }}
            style={{ borderColor: theme.hex }}
            className="min-h-[44px] rounded-xl border-2 bg-[#0B0D11] px-3 text-sm font-bold text-white focus:outline-none"
          >
            {ALARM_ORDER.map((id) => (
              <option key={id} value={id}>
                {ALARM_THEMES[id].label} ({profiles[id].active ? 'active' : 'masquée'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setActiveCategory(isTransferOpen ? 'screen' : 'transfer')}
            style={
              isTransferOpen
                ? { backgroundColor: theme.hex, color: theme.textOnAccent, borderColor: theme.hex }
                : { borderColor: theme.hex, color: theme.hex }
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border bg-[#0B0D11] px-3.5 text-xs font-bold hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>Import / Export</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveGuardMsg(null);
              const def = createDefaultAlarmConfig(selectedAlarmId);
              const wouldLeaveZeroActive =
                !def.active &&
                ALARM_ORDER.filter((id) => (id === selectedAlarmId ? false : profiles[id].active))
                  .length === 0;
              onChangeConfig(wouldLeaveZeroActive ? { ...def, active: true } : def);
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

      {/* 6 Boutons de catégorie : Écran, Sirène, Vibreur, Flash, Morse, Acquitt. */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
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
              className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border-2 px-2.5 py-2.5 text-xs sm:text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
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
          </div>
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

            <div className="sm:col-span-2">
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
          </div>
        </section>
      )}

      {/* Sous-écran 5 : MORSE (tous les paramètres Morse au même endroit) */}
      {activeCategory === 'morse' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
              Code Morse — {theme.label}
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Tous les réglages du code Morse sont regroupés ici. L&apos;activation se fait dans
              chaque onglet (Écran, Sirène, Vibreur, Flash).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <label htmlFor="morse-message-input" className="block text-xs font-medium text-zinc-300">
                Message encodé en Morse
              </label>
              <input
                id="morse-message-input"
                type="text"
                value={config.alertText}
                onChange={(e) => update('alertText', e.target.value)}
                placeholder={theme.defaultMessage}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#0B0D11] px-3.5 text-sm font-semibold text-white focus:outline-none"
              />
            </div>
          </div>

          {/* État d'activation par module */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Écran', active: config.screenFlashEnabled && config.screenMorseEnabled, tab: 'screen' as CategoryTab },
              { label: 'Sirène', active: config.sirenEnabled && config.sirenMorseEnabled, tab: 'siren' as CategoryTab },
              { label: 'Vibreur', active: config.vibrationEnabled && config.vibrationType === 'morse', tab: 'vibration' as CategoryTab },
              { label: 'Flash LED', active: config.torchEnabled && torchIsMorse, tab: 'flash' as CategoryTab },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveCategory(item.tab)}
                className="rounded-xl border border-zinc-800 bg-[#0B0D11] p-3 text-left transition-colors hover:border-zinc-600"
              >
                <div className="text-xs text-zinc-400">{item.label}</div>
                <div
                  className="mt-1 text-sm font-bold"
                  style={{ color: item.active ? theme.hex : '#64748B' }}
                >
                  {item.active ? 'Morse actif' : 'Inactif'}
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-[#0B0D11] p-4 space-y-2">
            <p className="text-xs font-semibold text-zinc-400">
              Aperçu code Morse du message (« {config.alertText || theme.defaultMessage} »)
            </p>
            <p
              className="font-mono text-sm sm:text-base font-bold tracking-widest break-words"
              style={{ color: theme.hex }}
            >
              {textToMorseDisplay(config.alertText || theme.defaultMessage) || '··· ——— ···'}
            </p>
          </div>
        </section>
      )}

      {/* Sous-écran 6 : ACQUITTEMENT AUTOMATIQUE & ACTIVATION PROFIL */}
      {activeCategory === 'autoack' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-5">
          <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
            Acquittement &amp; Activation — {theme.label}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="auto-ack-seconds" className="block text-xs font-medium text-zinc-300">
                Délai acquittement automatique (10 s à 5 min)
              </label>
              <select
                id="auto-ack-seconds"
                value={config.autoAckSeconds}
                onChange={(e) => update('autoAckSeconds', Number(e.target.value))}
                className={selectClass}
              >
                {AUTO_ACK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-zinc-400">
                Acquitte automatiquement l&apos;alarme si personne n&apos;appuie sur le bouton.
              </p>
            </div>

            <div>
              <label htmlFor="alarm-active-home" className="block text-xs font-medium text-zinc-300">
                Alarme affichée sur la page principale
              </label>
              <select
                id="alarm-active-home"
                value={config.active ? 'yes' : 'no'}
                onChange={(e) => handleToggleActive(e.target.value === 'yes')}
                className={selectClass}
              >
                <option value="yes">Active (visible sur l&apos;accueil)</option>
                <option value="no">Masquée (non affichée)</option>
              </select>
              <p className="mt-1.5 text-xs text-zinc-400">
                {activeCount} / {ALARM_ORDER.length} alarmes sont actuellement visibles sur l&apos;accueil.
              </p>
              {activeGuardMsg && (
                <p className="mt-1.5 text-xs font-semibold text-amber-400">{activeGuardMsg}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Sous-écran 7 : IMPORTER / EXPORTER (code ultra-court compatible Morse) */}
      {activeCategory === 'transfer' && (
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-6">
          <div>
            <h3 className="font-display text-lg font-bold" style={{ color: theme.hex }}>
              Importer / Exporter — Code court compatible Morse
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Tous les réglages de l&apos;alarme (29 paramètres + somme de contrôle) tiennent dans{' '}
              <strong>14 caractères</strong> (A–Z, 0–9), directement transmissibles en code Morse.
              Si le message est personnalisé, il est ajouté après un espace.
            </p>
          </div>

          {/* Export */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0B0D11] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="alarm-export-code" className="text-xs font-bold text-white">
                Exporter {theme.label} ({exportCode.length} caractères)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportInputRef.current?.select()}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Sélectionner
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyExportCode()}
                  style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold hover:opacity-90"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
            </div>

            <input
              ref={exportInputRef}
              id="alarm-export-code"
              type="text"
              readOnly
              value={exportCode}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#12151C] px-3.5 font-mono text-base font-bold tracking-wider text-white select-all focus:outline-none"
            />

            <div className="pt-1">
              <p className="text-[11px] font-semibold text-zinc-400">
                Transcription Morse du code d&apos;export :
              </p>
              <p
                className="mt-1 font-mono text-xs font-bold tracking-widest break-words"
                style={{ color: theme.hex }}
              >
                {textToMorseDisplay(exportCode)}
              </p>
            </div>
          </div>

          {/* Import */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0B0D11] p-4">
            <label htmlFor="alarm-import-code" className="block text-xs font-bold text-white">
              Importer un code d&apos;alarme
            </label>
            <input
              id="alarm-import-code"
              type="text"
              value={importInput}
              onChange={(e) => {
                setImportInput(e.target.value.toUpperCase());
                setImportFeedback(null);
              }}
              placeholder="Ex. 1A2B3C4D5E6F7G ou 1A2B3C4D5E6F7G MON MESSAGE"
              className="min-h-[48px] w-full rounded-xl border border-zinc-700 bg-[#12151C] px-3.5 font-mono text-sm font-bold tracking-wider text-white placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-500 focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handlePasteImportCode()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <ClipboardPaste className="h-4 w-4" />
                <span>Coller</span>
              </button>

              <button
                type="button"
                onClick={handleImportSubmit}
                style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs font-bold hover:opacity-90"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Importer ce code</span>
              </button>
            </div>

            {importFeedback && (
              <p
                className={`text-xs font-semibold ${
                  importFeedback.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {importFeedback.text}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
