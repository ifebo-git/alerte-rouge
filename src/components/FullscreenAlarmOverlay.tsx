import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CheckCircle2, Flashlight, Smartphone, Volume2 } from 'lucide-react';
import { ALARM_THEMES, AlarmConfig, HardwareLiveState } from '../types/alarm';

interface FullscreenAlarmOverlayProps {
  config: AlarmConfig;
  hardware: HardwareLiveState;
  onAcknowledge: () => void;
}

export const FullscreenAlarmOverlay: React.FC<FullscreenAlarmOverlayProps> = ({
  config,
  hardware,
  onAcknowledge,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [fittedFontPx, setFittedFontPx] = useState(72);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hardware.isActive || !hardware.startedAt) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - (hardware.startedAt ?? Date.now())) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [hardware.isActive, hardware.startedAt]);

  const isSideways = config.textOrientation === '90' || config.textOrientation === '-90';

  // Fit text dynamically without breaking words or overflowing container
  useLayoutEffect(() => {
    if (!hardware.isActive || !config.showAlertText) return;

    const fit = () => {
      const box = boxRef.current;
      const textEl = textRef.current;
      if (!box || !textEl) return;

      const availW = Math.max(120, (isSideways ? box.clientHeight : box.clientWidth) - 24);
      const availH = Math.max(80, (isSideways ? box.clientWidth : box.clientHeight) - 24);

      textEl.style.width = config.textFitMode === 'single-line' ? 'auto' : `${availW}px`;

      let low = 12;
      let high = 320;
      let best = 16;

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        textEl.style.fontSize = `${mid}px`;
        const fitsW = textEl.scrollWidth <= availW;
        const fitsH = textEl.scrollHeight <= availH;
        if (fitsW && fitsH) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      setFittedFontPx(best);
      textEl.style.fontSize = `${best}px`;
    };

    fit();
    const ro = new ResizeObserver(fit);
    if (boxRef.current) ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [
    hardware.isActive,
    config.showAlertText,
    config.alertText,
    config.textFitMode,
    config.textOrientation,
    isSideways,
  ]);

  if (!hardware.isActive) return null;

  const theme = ALARM_THEMES[hardware.activeAlarmId];
  const phase = hardware.screenPhase;

  let bgStyle: string = theme.hex;
  let fgStyle: string = theme.textOnAccent;
  let ackBgStyle = '#0B0D11';
  let ackFgStyle = '#FFFFFF';
  let ackBorderStyle = '#FFFFFF';

  const onWhiteFg =
    theme.id === 'jaune' || theme.id === 'blanche' || theme.id === 'cyan'
      ? '#0B0D11'
      : theme.hex;

  if (config.screenFlashEnabled) {
    if (config.screenMorseEnabled) {
      if (config.screenColorMode === 'color-white') {
        if (phase) {
          // Flash lumineux ON
          bgStyle = '#FFFFFF';
          fgStyle = onWhiteFg;
          ackBgStyle = theme.hex;
          ackFgStyle = theme.textOnAccent;
          ackBorderStyle = '#0B0D11';
        } else {
          // Pause OFF
          bgStyle = theme.hex;
          fgStyle = theme.textOnAccent;
          ackBgStyle = '#0B0D11';
          ackFgStyle = '#FFFFFF';
          ackBorderStyle = '#FFFFFF';
        }
      } else {
        // color-black ou solid-color : ON = couleur alarme, OFF = noir
        if (phase) {
          bgStyle = theme.hex;
          fgStyle = theme.textOnAccent;
          ackBgStyle = '#0B0D11';
          ackFgStyle = '#FFFFFF';
          ackBorderStyle = '#FFFFFF';
        } else {
          bgStyle = '#000000';
          fgStyle = '#FFFFFF';
          ackBgStyle = theme.hex;
          ackFgStyle = theme.textOnAccent;
          ackBorderStyle = '#FFFFFF';
        }
      }
    } else if (config.screenColorMode === 'color-white') {
      if (phase) {
        bgStyle = theme.hex;
        fgStyle = theme.textOnAccent;
        ackBgStyle = '#0B0D11';
        ackFgStyle = '#FFFFFF';
        ackBorderStyle = '#FFFFFF';
      } else {
        bgStyle = '#FFFFFF';
        fgStyle = onWhiteFg;
        ackBgStyle = theme.hex;
        ackFgStyle = theme.textOnAccent;
        ackBorderStyle = '#0B0D11';
      }
    } else if (config.screenColorMode === 'color-black') {
      if (phase) {
        bgStyle = theme.hex;
        fgStyle = theme.textOnAccent;
        ackBgStyle = '#0B0D11';
        ackFgStyle = '#FFFFFF';
        ackBorderStyle = '#FFFFFF';
      } else {
        bgStyle = '#000000';
        fgStyle = '#FFFFFF';
        ackBgStyle = theme.hex;
        ackFgStyle = theme.textOnAccent;
        ackBorderStyle = '#FFFFFF';
      }
    }
  } else {
    bgStyle = '#12151C';
    fgStyle = theme.hex;
  }

  const effectiveTorchHz = config.syncTorchWithScreen
    ? config.screenFlashHz
    : config.torchFlashHz;
  const torchIsMorse =
    config.torchMorseEnabled || (config.syncTorchWithScreen && config.screenMorseEnabled);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const autoAckTotalSec = config.autoAckSeconds > 0 ? config.autoAckSeconds : 0;
  const autoAckRemSec = autoAckTotalSec > 0 ? Math.max(0, autoAckTotalSec - elapsedSec) : 0;
  const autoMins = String(Math.floor(autoAckRemSec / 60)).padStart(2, '0');
  const autoSecs = String(autoAckRemSec % 60).padStart(2, '0');
  const rotationDeg = Number(config.textOrientation);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={theme.label}
      style={{ backgroundColor: bgStyle, color: fgStyle }}
      className="fixed inset-0 z-50 flex flex-col justify-between p-5 sm:p-8 select-none"
    >
      {/* Top live status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 font-mono tabular-nums text-xs sm:text-sm font-bold">
        <div className="flex items-center gap-2.5">
          <Volume2 className="h-5 w-5" />
          <span>
            {config.sirenEnabled
              ? config.sirenMorseEnabled
                ? `SIRÈNE MORSE ${hardware.currentSirenHz > 0 ? `${hardware.currentSirenHz} Hz` : 'PAUSE'} (max ${config.sirenMaxHz} Hz)`
                : `SIRÈNE ${hardware.currentSirenHz} Hz (${config.sirenMinHz}–${config.sirenMaxHz} Hz)`
              : 'SIRÈNE COUPÉE'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {config.vibrationEnabled && (
            <span className="inline-flex items-center gap-1">
              <Smartphone className="h-4 w-4" />
              <span>{config.vibrationType === 'morse' ? 'VIB MORSE' : 'VIB'}</span>
            </span>
          )}
          {(config.screenMorseEnabled ||
            config.sirenMorseEnabled ||
            config.vibrationType === 'morse') && (
            <span>MORSE {config.morseDotMs}ms</span>
          )}
          {config.torchEnabled && (
            <span className="inline-flex items-center gap-1">
              <Flashlight className="h-4 w-4" />
              <span>
                {hardware.torchPhase ? 'ON' : 'OFF'} ·{' '}
                {torchIsMorse ? 'MORSE' : `${effectiveTorchHz} Hz`}
              </span>
            </span>
          )}
          <span>{mins}:{secs}</span>
        </div>
      </div>

      {/* Center Adaptive Text Area */}
      <div
        ref={boxRef}
        className="relative flex flex-1 items-center justify-center overflow-hidden my-3"
      >
        {config.showAlertText ? (
          <div
            ref={textRef}
            style={{
              fontSize: `${fittedFontPx}px`,
              transform: `rotate(${rotationDeg}deg)`,
              wordBreak: 'normal',
              overflowWrap: 'normal',
              hyphens: 'none',
            }}
            className={`shrink-0 font-display font-extrabold uppercase leading-[1.05] tracking-tight text-center ${
              config.textFitMode === 'single-line' ? 'whitespace-nowrap' : 'whitespace-normal'
            }`}
          >
            {config.alertText || theme.defaultMessage}
          </div>
        ) : (
          <div className="font-display text-3xl font-bold uppercase tracking-wider text-center">
            {theme.label}
          </div>
        )}
      </div>

      {/* Bottom Acknowledge CTA */}
      <div className="mx-auto w-full max-w-xl space-y-2 pb-safe">
        <p className="text-center text-xs font-semibold opacity-90">
          {theme.label}
          {config.forceMaxVolume ? ' · Volumes 100%' : ''}
          {config.bypassSilentMode ? ' · Mode silencieux contourné' : ''}
          {config.restoreVolumeOnAck ? ' · Restauration auto' : ''}
          {autoAckTotalSec > 0 ? ` · Acquittement auto ${autoMins}:${autoSecs}` : ''}
        </p>

        <button
          type="button"
          onClick={onAcknowledge}
          style={{
            backgroundColor: ackBgStyle,
            color: ackFgStyle,
            borderColor: ackBorderStyle,
          }}
          className="flex min-h-[68px] w-full items-center justify-center gap-3 rounded-2xl border-2 px-6 py-4 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide shadow-2xl transition-transform active:scale-[0.98]"
        >
          <CheckCircle2 className="h-7 w-7" />
          <span>
            Acquitter l&apos;alarme
            {autoAckTotalSec > 0 ? ` (${autoMins}:${autoSecs})` : ''}
          </span>
        </button>
      </div>
    </div>
  );
};
