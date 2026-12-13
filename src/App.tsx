/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Code2, Settings, Zap } from 'lucide-react';
import { AlarmControlDeck } from './components/AlarmControlDeck';
import { AlarmLogo } from './components/AlarmLogo';
import { AndroidProjectPanel } from './components/AndroidProjectPanel';
import { FullscreenAlarmOverlay } from './components/FullscreenAlarmOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SamsungRoutinesPanel } from './components/SamsungRoutinesPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  AlarmConfig,
  DEFAULT_ALARM_CONFIG,
  DEFAULT_INITIAL_VOLUMES,
  HardwareLiveState,
  VolumeChannels,
} from './types/alarm';
import { SirenEngine } from './utils/sirenEngine';
import { TorchEngine } from './utils/torchEngine';
import {
  acquireScreenWakeLock,
  exitAppFullscreen,
  releaseScreenWakeLock,
  requestAppFullscreen,
} from './utils/wakeLock';

type TabId = 'alarm' | 'settings' | 'routines' | 'android';

const CONFIG_STORAGE_KEY = 'alerte_rouge_config_v1';
const VOLUMES_STORAGE_KEY = 'alerte_rouge_volumes_v1';

function loadStoredConfig(): AlarmConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_ALARM_CONFIG;
    return { ...DEFAULT_ALARM_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ALARM_CONFIG;
  }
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
  const [config, setConfig] = useState<AlarmConfig>(loadStoredConfig);
  const [initialVolumes, setInitialVolumes] = useState<VolumeChannels>(loadStoredVolumes);
  const [lastRestoredAt, setLastRestoredAt] = useState<number | null>(null);

  const [hardware, setHardware] = useState<HardwareLiveState>({
    isActive: false,
    startedAt: null,
    currentSirenHz: config.sirenMinHz,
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
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const screenTimerRef = useRef<number | null>(null);
  const volumeSnapshotRef = useRef<VolumeChannels>(initialVolumes);

  // Persist user settings
  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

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

    sirenRef.current?.stop();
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

  const triggerAlarm = useCallback(async () => {
    // Snapshot current volumes before overriding to 100%
    volumeSnapshotRef.current = { ...initialVolumes };

    if (!sirenRef.current) sirenRef.current = new SirenEngine();
    if (!torchRef.current) torchRef.current = new TorchEngine();

    if (screenTimerRef.current !== null) {
      clearInterval(screenTimerRef.current);
      screenTimerRef.current = null;
    }

    // 1. Start 800-7000 Hz continuous siren
    if (config.sirenEnabled) {
      sirenRef.current.start(
        {
          minHz: config.sirenMinHz,
          maxHz: config.sirenMaxHz,
          sweepDurationSec: config.sirenSweepDurationSec,
          waveform: config.sirenWaveform,
          volume: 1.0,
        },
        (hz) => {
          setHardware((prev) => (prev.isActive ? { ...prev, currentSirenHz: hz } : prev));
        }
      );
    }

    // 2. Start screen strobe timer
    if (config.screenFlashEnabled && config.screenColorMode !== 'solid-red') {
      const safeHz = Math.max(0.5, Math.min(20, config.screenFlashHz));
      const halfPeriodMs = Math.max(25, Math.round(500 / safeHz));
      screenTimerRef.current = window.setInterval(() => {
        setHardware((prev) => ({ ...prev, screenPhase: !prev.screenPhase }));
      }, halfPeriodMs);
    }

    // 3. Acquire WakeLock + Fullscreen if enabled
    let wlActive = false;
    let fsActive = false;
    if (config.screenMaxBrightness) {
      wakeLockRef.current = await acquireScreenWakeLock();
      wlActive = Boolean(wakeLockRef.current);
      fsActive = await requestAppFullscreen();
    }

    setHardware({
      isActive: true,
      startedAt: Date.now(),
      currentSirenHz: config.sirenMinHz,
      screenPhase: true,
      torchPhase: false,
      torchHardwareSupported: null,
      torchError: null,
      wakeLockActive: wlActive,
      fullscreenActive: fsActive,
    });

    // 4. Start camera flash strobe
    if (config.torchEnabled) {
      const torchHz = config.syncTorchWithScreen
        ? config.screenFlashHz
        : config.torchFlashHz;
      const res = await torchRef.current.start(torchHz, (torchOn) => {
        setHardware((prev) => (prev.isActive ? { ...prev, torchPhase: torchOn } : prev));
      });
      setHardware((prev) => ({
        ...prev,
        torchHardwareSupported: res.supported,
        torchError: res.error,
      }));
    }
  }, [config, initialVolumes]);

  const handleAcknowledge = useCallback(() => {
    void stopAllHardware(config.restoreVolumeOnAck);
  }, [config.restoreVolumeOnAck, stopAllHardware]);

  // Support launching directly via Samsung Routines URL shortcut (?routine=trigger)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('routine') === 'trigger' ||
      window.location.hash === '#alerte'
    ) {
      void triggerAlarm();
    }
    return () => {
      void stopAllHardware(false);
    };
    // Only evaluate deep link on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Compute live displayed volumes (forced to 100% during alarm, restored after)
  const effectiveVolumes: VolumeChannels =
    hardware.isActive && config.forceMaxVolume
      ? {
          alarm: 100,
          ring: 100,
          media: 100,
          notification: 100,
          silentMode: config.bypassSilentMode ? false : initialVolumes.silentMode,
        }
      : initialVolumes;

  const navItems: { id: TabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'alarm', label: 'Alarme', shortLabel: 'Alarme', icon: <BellRing className="h-5 w-5" /> },
    { id: 'settings', label: 'Paramètres', shortLabel: 'Réglages', icon: <Settings className="h-5 w-5" /> },
    { id: 'routines', label: 'Routines Samsung', shortLabel: 'Routines', icon: <Zap className="h-5 w-5" /> },
    { id: 'android', label: 'Projet Android', shortLabel: 'Android', icon: <Code2 className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D11] text-slate-100 pb-20 md:pb-8">
      {/* Top Bar Contract: Zone 1 Brand | Zone 2 Nav Links | Zone 3 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('alarm')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-lg"
          >
            <AlarmLogo size={34} />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Alerte Rouge
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-red-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {isInstallable || isIOS ? (
              <PWAInstallButton />
            ) : (
              <button
                type="button"
                onClick={() => void triggerAlarm()}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-red-500 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                Déclencher
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'alarm' && (
          <AlarmControlDeck
            config={config}
            hardware={hardware}
            initialVolumes={initialVolumes}
            effectiveVolumes={effectiveVolumes}
            lastRestoredAt={lastRestoredAt}
            onTriggerAlarm={() => void triggerAlarm()}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenRoutines={() => setActiveTab('routines')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            config={config}
            initialVolumes={initialVolumes}
            onChangeConfig={setConfig}
            onChangeInitialVolumes={setInitialVolumes}
          />
        )}

        {activeTab === 'routines' && (
          <SamsungRoutinesPanel onSimulateRoutineLaunch={() => void triggerAlarm()} />
        )}

        {activeTab === 'android' && <AndroidProjectPanel config={config} />}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation, <= 15% aggregate sticky height) */}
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
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-200'
                }`}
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

      {/* Fullscreen Intense Strobe + Siren + Acknowledge Overlay */}
      <FullscreenAlarmOverlay
        config={config}
        hardware={hardware}
        onAcknowledge={handleAcknowledge}
      />

      <OfflineIndicator />
    </div>
  );
}
