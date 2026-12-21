/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Code2, HelpCircle, Settings } from 'lucide-react';
import { AlarmControlDeck } from './components/AlarmControlDeck';
import { AlarmLogo } from './components/AlarmLogo';
import { AndroidProjectPanel } from './components/AndroidProjectPanel';
import { FullscreenAlarmOverlay } from './components/FullscreenAlarmOverlay';
import { MorseDecoderView } from './components/MorseDecoderView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SamsungRoutinesPanel } from './components/SamsungRoutinesPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  ALARM_ORDER,
  ALARM_THEMES,
  AlarmConfig,
  AlarmId,
  AlarmProfilesMap,
  createDefaultProfiles,
  DEFAULT_INITIAL_VOLUMES,
  HardwareLiveState,
  VolumeChannels,
} from './types/alarm';
import { decodeAlarmCode } from './utils/alarmCodec';
import { buildMorseSchedule } from './utils/morseCode';
import { SirenEngine } from './utils/sirenEngine';
import { TorchEngine } from './utils/torchEngine';
import { VibrationEngine } from './utils/vibrationEngine';
import {
  acquireScreenWakeLock,
  exitAppFullscreen,
  releaseScreenWakeLock,
  requestAppFullscreen,
} from './utils/wakeLock';

type TabId = 'alarm' | 'decoder' | 'settings' | 'guide' | 'android';

const PROFILES_STORAGE_KEY = 'alerte_rouge_profiles_v2';
const SELECTED_ALARM_KEY = 'alerte_rouge_selected_v2';
const VOLUMES_STORAGE_KEY = 'alerte_rouge_volumes_v1';

function loadStoredProfiles(): AlarmProfilesMap {
  const defaults = createDefaultProfiles();
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AlarmProfilesMap>;
    const merged = { ...defaults };
    for (const id of ALARM_ORDER) {
      if (parsed[id]) {
        merged[id] = { ...defaults[id], ...parsed[id] };
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

function loadSelectedAlarmId(): AlarmId {
  try {
    const raw = localStorage.getItem(SELECTED_ALARM_KEY) as AlarmId | null;
    if (raw && ALARM_ORDER.includes(raw)) return raw;
  } catch {
    // Ignore
  }
  return 'rouge';
}

function loadStoredVolumes(): VolumeChannels {
  try {
    const raw = localStorage.getItem(VOLUMES_STORAGE_KEY);
    if (!raw) return DEFAULT_INITIAL_VOLUMES;
    return { ...DEFAULT_INITIAL_VOLUMES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_INITIAL_VOLUMES;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('alarm');
  const [selectedAlarmId, setSelectedAlarmId] = useState<AlarmId>(loadSelectedAlarmId);
  const [profiles, setProfiles] = useState<AlarmProfilesMap>(loadStoredProfiles);
  const [initialVolumes, setInitialVolumes] = useState<VolumeChannels>(loadStoredVolumes);
  const [lastRestoredAt, setLastRestoredAt] = useState<number | null>(null);
  const [routineNotice, setRoutineNotice] = useState<string | null>(null);

  const activeAlarmIds = ALARM_ORDER.filter((id) => profiles[id].active);
  const activeConfig = profiles[selectedAlarmId];
  const theme = ALARM_THEMES[selectedAlarmId];

  const [hardware, setHardware] = useState<HardwareLiveState>({
    isActive: false,
    activeAlarmId: selectedAlarmId,
    startedAt: null,
    currentSirenHz: activeConfig.sirenMinHz,
    screenPhase: true,
    torchPhase: false,
    torchHardwareSupported: null,
    torchError: null,
    wakeLockActive: false,
    fullscreenActive: false,
  });

  const { isInstallable, isIOS } = usePWAInstall();

  const sirenRef = useRef<SirenEngine | null>(null);
  const torchRef = useRef<TorchEngine | null>(null);
  const vibrationRef = useRef<VibrationEngine | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const screenTimerRef = useRef<number | null>(null);
  const screenMorseTimeoutRef = useRef<number | null>(null);
  const volumeSnapshotRef = useRef<VolumeChannels>(initialVolumes);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(SELECTED_ALARM_KEY, selectedAlarmId);
    } catch {
      // Ignore
    }
  }, [selectedAlarmId]);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUMES_STORAGE_KEY, JSON.stringify(initialVolumes));
    } catch {
      // Ignore
    }
  }, [initialVolumes]);

  const stopAllHardware = useCallback(async (restoreVolumes: boolean) => {
    if (screenTimerRef.current !== null) {
      clearInterval(screenTimerRef.current);
      screenTimerRef.current = null;
    }
    if (screenMorseTimeoutRef.current !== null) {
      clearTimeout(screenMorseTimeoutRef.current);
      screenMorseTimeoutRef.current = null;
    }

    sirenRef.current?.stop();
    vibrationRef.current?.stop();
    await torchRef.current?.stop();
    await releaseScreenWakeLock(wakeLockRef.current);
    wakeLockRef.current = null;
    await exitAppFullscreen();

    if (restoreVolumes) {
      setLastRestoredAt(Date.now());
    }

    setHardware((prev) => ({
      ...prev,
      isActive: false,
      startedAt: null,
      screenPhase: true,
      torchPhase: false,
      wakeLockActive: false,
      fullscreenActive: false,
      torchError: null,
    }));
  }, []);

  const triggerAlarm = useCallback(
    async (alarmIdToTrigger?: AlarmId) => {
      const targetId = alarmIdToTrigger ?? selectedAlarmId;
      const cfg = profiles[targetId];
      setSelectedAlarmId(targetId);

      volumeSnapshotRef.current = { ...initialVolumes };

      if (!sirenRef.current) sirenRef.current = new SirenEngine();
      if (!torchRef.current) torchRef.current = new TorchEngine();
      if (!vibrationRef.current) vibrationRef.current = new VibrationEngine();

      if (screenTimerRef.current !== null) {
        clearInterval(screenTimerRef.current);
        screenTimerRef.current = null;
      }
      if (screenMorseTimeoutRef.current !== null) {
        clearTimeout(screenMorseTimeoutRef.current);
        screenMorseTimeoutRef.current = null;
      }

      const morseMessage = cfg.alertText || ALARM_THEMES[targetId].defaultMessage;
      const anyMorseEnabled =
        cfg.screenMorseEnabled ||
        cfg.torchMorseEnabled ||
        cfg.sirenMorseEnabled ||
        cfg.vibrationType === 'morse';
      const morseSchedule = anyMorseEnabled
        ? buildMorseSchedule(morseMessage, cfg.morseDotMs)
        : null;

      if (cfg.sirenEnabled) {
        if (cfg.sirenMorseEnabled && morseSchedule) {
          sirenRef.current.startMorse(
            {
              highHz: cfg.sirenMaxHz,
              volume: cfg.sirenVolume / 100,
              steps: morseSchedule,
            },
            (hz) => {
              setHardware((prev) => (prev.isActive ? { ...prev, currentSirenHz: hz } : prev));
            }
          );
        } else {
          sirenRef.current.start(
            {
              minHz: cfg.sirenMinHz,
              maxHz: cfg.sirenMaxHz,
              sweepDurationSec: cfg.sirenSweepDurationSec,
              waveform: cfg.sirenWaveform,
              volume: cfg.sirenVolume / 100,
            },
            (hz) => {
              setHardware((prev) => (prev.isActive ? { ...prev, currentSirenHz: hz } : prev));
            }
          );
        }
      }

      if (cfg.vibrationEnabled) {
        vibrationRef.current.start(cfg.vibrationType, morseSchedule ?? undefined);
      } else {
        vibrationRef.current.stop();
      }

      if (cfg.screenFlashEnabled) {
        if (cfg.screenMorseEnabled && morseSchedule) {
          let stepIdx = 0;
          const runScreenMorse = () => {
            const step = morseSchedule[stepIdx % morseSchedule.length];
            stepIdx += 1;
            setHardware((prev) => ({ ...prev, screenPhase: step.on }));
            screenMorseTimeoutRef.current = window.setTimeout(runScreenMorse, step.durationMs);
          };
          runScreenMorse();
        } else if (cfg.screenColorMode !== 'solid-color') {
          const safeHz = Math.max(0.5, Math.min(20, cfg.screenFlashHz));
          const halfPeriodMs = Math.max(25, Math.round(500 / safeHz));
          screenTimerRef.current = window.setInterval(() => {
            setHardware((prev) => ({ ...prev, screenPhase: !prev.screenPhase }));
          }, halfPeriodMs);
        }
      }

      let wlActive = false;
      let fsActive = false;
      if (cfg.screenMaxBrightness) {
        wakeLockRef.current = await acquireScreenWakeLock();
        wlActive = Boolean(wakeLockRef.current);
        fsActive = await requestAppFullscreen();
      }

      setHardware({
        isActive: true,
        activeAlarmId: targetId,
        startedAt: Date.now(),
        currentSirenHz: cfg.sirenMinHz,
        screenPhase: cfg.screenMorseEnabled && morseSchedule ? morseSchedule[0].on : true,
        torchPhase: false,
        torchHardwareSupported: null,
        torchError: null,
        wakeLockActive: wlActive,
        fullscreenActive: fsActive,
      });

      if (cfg.torchEnabled) {
        const useTorchMorse =
          cfg.torchMorseEnabled || (cfg.syncTorchWithScreen && cfg.screenMorseEnabled);
        if (useTorchMorse && morseSchedule) {
          const res = await torchRef.current.startMorse(morseSchedule, (torchOn) => {
            setHardware((prev) => (prev.isActive ? { ...prev, torchPhase: torchOn } : prev));
          });
          setHardware((prev) => ({
            ...prev,
            torchHardwareSupported: res.supported,
            torchError: res.error,
          }));
        } else {
          const torchHz = cfg.syncTorchWithScreen ? cfg.screenFlashHz : cfg.torchFlashHz;
          const res = await torchRef.current.start(torchHz, (torchOn) => {
            setHardware((prev) => (prev.isActive ? { ...prev, torchPhase: torchOn } : prev));
          });
          setHardware((prev) => ({
            ...prev,
            torchHardwareSupported: res.supported,
            torchError: res.error,
          }));
        }
      }
    },
    [profiles, selectedAlarmId, initialVolumes]
  );

  const handleAcknowledge = useCallback(() => {
    const runningCfg = profiles[hardware.activeAlarmId];
    void stopAllHardware(runningCfg.restoreVolumeOnAck);
  }, [hardware.activeAlarmId, profiles, stopAllHardware]);

  // Acquittement automatique si paramétré (10 s à 5 min)
  useEffect(() => {
    if (!hardware.isActive || !hardware.startedAt) return;
    const delaySec = profiles[hardware.activeAlarmId].autoAckSeconds;
    if (!delaySec || delaySec <= 0) return;

    const remainingMs = Math.max(0, hardware.startedAt + delaySec * 1000 - Date.now());
    const timer = window.setTimeout(() => {
      handleAcknowledge();
    }, remainingMs);

    return () => clearTimeout(timer);
  }, [hardware.isActive, hardware.startedAt, hardware.activeAlarmId, profiles, handleAcknowledge]);

  const handleUpdateSelectedConfig = useCallback(
    (next: AlarmConfig) => {
      setProfiles((prev) => ({
        ...prev,
        [selectedAlarmId]: next,
      }));
    },
    [selectedAlarmId]
  );

  const handleImportAlarm = useCallback((alarmId: AlarmId, next: AlarmConfig) => {
    setProfiles((prev) => ({
      ...prev,
      [alarmId]: next,
    }));
    setSelectedAlarmId(alarmId);
  }, []);

  // Si l'alarme sélectionnée est masquée et qu'on est sur la page principale, sélectionner la première alarme active
  useEffect(() => {
    if (activeTab === 'alarm' && !profiles[selectedAlarmId].active && activeAlarmIds.length > 0) {
      setSelectedAlarmId(activeAlarmIds[0]);
    }
  }, [activeTab, profiles, selectedAlarmId, activeAlarmIds]);

  // Support launching or configuring directly via Samsung Routines URL shortcut
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const routine = params.get('routine');
    const alarmParam = params.get('alarm') as AlarmId | null;
    const codeParam = params.get('code');
    const activeParam = params.get('active');
    const shouldTrigger = params.get('trigger') === '1';

    if (routine === 'configure' || codeParam) {
      if (codeParam) {
        const res = decodeAlarmCode(codeParam);
        if (res.ok) {
          const { alarmId, config: decoded } = res.value;
          setProfiles((prev) => ({ ...prev, [alarmId]: decoded }));
          setSelectedAlarmId(alarmId);
          setRoutineNotice(`${ALARM_THEMES[alarmId].label} paramétrée via Routine.`);
          if (shouldTrigger) {
            void triggerAlarm(alarmId);
          }
        } else {
          setRoutineNotice(`Routine invalide : ${res.error}`);
        }
      } else if (alarmParam && ALARM_ORDER.includes(alarmParam) && activeParam !== null) {
        const nextActive = activeParam === '1' || activeParam === 'true';
        setProfiles((prev) => ({
          ...prev,
          [alarmParam]: { ...prev[alarmParam], active: nextActive },
        }));
        setSelectedAlarmId(alarmParam);
        setRoutineNotice(
          `${ALARM_THEMES[alarmParam].label} ${nextActive ? 'activée' : 'masquée'} via Routine.`
        );
      }
    } else if (routine === 'trigger' || window.location.hash === '#alerte') {
      const target =
        alarmParam && ALARM_ORDER.includes(alarmParam) ? alarmParam : selectedAlarmId;
      void triggerAlarm(target);
    }
    return () => {
      void stopAllHardware(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runningConfig = profiles[hardware.activeAlarmId];
  const effectiveVolumes: VolumeChannels =
    hardware.isActive && runningConfig.forceMaxVolume
      ? {
          alarm: 100,
          ring: 100,
          media: 100,
          notification: 100,
          silentMode: runningConfig.bypassSilentMode ? false : initialVolumes.silentMode,
        }
      : initialVolumes;

  const navItems: { id: TabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'alarm', label: 'Alarme', shortLabel: 'Alarme', icon: <BellRing className="h-5 w-5" /> },
    { id: 'settings', label: 'Paramètres', shortLabel: 'Réglages', icon: <Settings className="h-5 w-5" /> },
    { id: 'guide', label: "Comment utiliser l'alerte", shortLabel: 'Routines', icon: <HelpCircle className="h-5 w-5" /> },
    { id: 'android', label: 'Projet Android', shortLabel: 'Android', icon: <Code2 className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D11] text-slate-100 pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('alarm')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none rounded-lg"
          >
            <AlarmLogo
              size={34}
              accentColor={theme.hex}
              exclamationColor={theme.textOnAccent}
            />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Alerte Rouge
            </span>
          </button>

          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  style={{ borderBottomColor: active ? theme.hex : 'transparent' }}
                  className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {isInstallable || isIOS ? (
              <PWAInstallButton />
            ) : (
              <button
                type="button"
                onClick={() => void triggerAlarm(selectedAlarmId)}
                style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-opacity hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                Déclencher
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {routineNotice && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-200">
            <span>{routineNotice}</span>
            <button
              type="button"
              onClick={() => setRoutineNotice(null)}
              className="rounded-lg border border-emerald-500/40 px-2.5 py-1 text-[11px] font-bold hover:bg-emerald-900/50"
            >
              OK
            </button>
          </div>
        )}

        {activeTab === 'alarm' && (
          <AlarmControlDeck
            selectedAlarmId={selectedAlarmId}
            activeAlarmIds={activeAlarmIds}
            config={activeConfig}
            hardware={hardware}
            initialVolumes={initialVolumes}
            effectiveVolumes={effectiveVolumes}
            lastRestoredAt={lastRestoredAt}
            onSelectAlarm={setSelectedAlarmId}
            onTriggerAlarm={(id) => void triggerAlarm(id)}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenGuide={() => setActiveTab('guide')}
            onOpenDecoder={() => setActiveTab('decoder')}
          />
        )}

        {activeTab === 'decoder' && (
          <MorseDecoderView
            selectedAlarmId={selectedAlarmId}
            onBack={() => setActiveTab('alarm')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            selectedAlarmId={selectedAlarmId}
            profiles={profiles}
            config={activeConfig}
            initialVolumes={initialVolumes}
            onSelectAlarm={setSelectedAlarmId}
            onChangeConfig={handleUpdateSelectedConfig}
            onImportAlarm={handleImportAlarm}
            onChangeInitialVolumes={setInitialVolumes}
            onTriggerAlarm={(id) => void triggerAlarm(id)}
            onBack={() => setActiveTab('alarm')}
          />
        )}

        {activeTab === 'guide' && (
          <SamsungRoutinesPanel
            selectedAlarmId={selectedAlarmId}
            config={activeConfig}
            onSimulateRoutineLaunch={(id) => void triggerAlarm(id)}
            onBack={() => setActiveTab('alarm')}
          />
        )}

        {activeTab === 'android' && <AndroidProjectPanel config={activeConfig} />}
      </main>

      <nav
        aria-label="Navigation mobile"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800/90 bg-[#0B0D11]/95 backdrop-blur-md md:hidden pb-safe"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                style={{ color: active ? theme.hex : '#94A3B8' }}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors"
              >
                {item.icon}
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <FullscreenAlarmOverlay
        config={profiles[hardware.activeAlarmId]}
        hardware={hardware}
        onAcknowledge={handleAcknowledge}
      />

      <OfflineIndicator />
    </div>
  );
}
