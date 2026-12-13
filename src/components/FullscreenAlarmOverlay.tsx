import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flashlight, Volume2 } from 'lucide-react';
import { AlarmConfig, HardwareLiveState } from '../types/alarm';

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

  if (!hardware.isActive) return null;

  const phase = hardware.screenPhase;
  let bgClass = 'bg-red-600';
  let textClass = 'text-white';
  let ackBtnClass = 'bg-[#0B0D11] text-white border-2 border-white/80 hover:bg-zinc-900';

  if (config.screenFlashEnabled) {
    switch (config.screenColorMode) {
      case 'red-white':
        if (phase) {
          bgClass = 'bg-red-600';
          textClass = 'text-white';
          ackBtnClass = 'bg-[#0B0D11] text-white border-2 border-white hover:bg-zinc-900';
        } else {
          bgClass = 'bg-white';
          textClass = 'text-red-600';
          ackBtnClass = 'bg-red-600 text-white border-2 border-[#0B0D11] hover:bg-red-700';
        }
        break;
      case 'red-black':
        bgClass = phase ? 'bg-red-600' : 'bg-black';
        textClass = 'text-white';
        ackBtnClass = 'bg-white text-[#0B0D11] border-2 border-white hover:bg-zinc-200';
        break;
      case 'white-black':
        if (phase) {
          bgClass = 'bg-white';
          textClass = 'text-black';
          ackBtnClass = 'bg-black text-white border-2 border-black';
        } else {
          bgClass = 'bg-black';
          textClass = 'text-white';
          ackBtnClass = 'bg-white text-black border-2 border-white';
        }
        break;
      case 'solid-red':
        bgClass = 'bg-red-600';
        textClass = 'text-white';
        break;
    }
  } else {
    bgClass = 'bg-[#12151C]';
    textClass = 'text-red-500';
  }

  const sizeClass =
    config.alertTextSize === 'fullscreen'
      ? 'text-[clamp(3.75rem,17vw,10.5rem)]'
      : config.alertTextSize === 'xlarge'
        ? 'text-[clamp(3rem,12vw,7.5rem)]'
        : 'text-[clamp(2.25rem,8vw,5rem)]';

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Alarme active"
      className={`fixed inset-0 z-50 flex flex-col justify-between p-6 sm:p-10 transition-none select-none ${bgClass}`}
    >
      {/* Top live telemetry bar */}
      <div className={`flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm font-mono tabular-nums font-bold ${textClass}`}>
        <div className="flex items-center gap-3">
          <Volume2 className="h-5 w-5" />
          <span>
            {config.sirenEnabled
              ? `SIRÈNE ${hardware.currentSirenHz} Hz (${config.sirenMinHz}–${config.sirenMaxHz} Hz)`
              : 'SIRÈNE COUPÉE'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {config.torchEnabled && (
            <span className="inline-flex items-center gap-1.5">
              <Flashlight className="h-4 w-4" />
              <span>
                FLASH {hardware.torchPhase ? 'ON' : 'OFF'} ·{' '}
                {config.syncTorchWithScreen ? config.screenFlashHz : config.torchFlashHz} Hz
              </span>
            </span>
          )}
          <span>{mins}:{secs}</span>
        </div>
      </div>

      {/* Center Giant "Alerte" text */}
      <div className="flex flex-1 flex-col items-center justify-center text-center my-4">
        {config.showAlertText ? (
          <h1
            className={`font-display font-extrabold uppercase leading-none tracking-tight ${sizeClass} ${textClass}`}
          >
            {config.alertText || 'Alerte'}
          </h1>
        ) : (
          <div className={`font-display text-3xl font-bold uppercase tracking-wider ${textClass}`}>
            Alarme active
          </div>
        )}

        <p className={`mt-4 text-sm sm:text-base font-semibold opacity-90 ${textClass}`}>
          {config.forceMaxVolume
            ? 'Volumes forcés à 100% · Mode silencieux contourné'
            : 'Alarme déclenchée'}
          {config.restoreVolumeOnAck ? ' · Restauration auto à l’acquittement' : ''}
        </p>

        {hardware.torchError && config.torchEnabled && (
          <p className={`mt-2 max-w-md text-xs opacity-80 ${textClass}`}>
            {hardware.torchError}
          </p>
        )}
      </div>

      {/* Bottom Acknowledge CTA */}
      <div className="mx-auto w-full max-w-xl pb-safe">
        <button
          type="button"
          onClick={onAcknowledge}
          className={`flex min-h-[68px] w-full items-center justify-center gap-3 rounded-2xl px-6 py-4 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide shadow-2xl transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white ${ackBtnClass}`}
        >
          <CheckCircle2 className="h-7 w-7" />
          <span>Acquitter l&apos;alarme</span>
        </button>
      </div>
    </div>
  );
};
