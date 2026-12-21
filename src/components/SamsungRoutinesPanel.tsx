import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Heart, Play, SlidersHorizontal, Smartphone } from 'lucide-react';
import { ALARM_ORDER, ALARM_THEMES, AlarmConfig, AlarmId } from '../types/alarm';
import { encodeAlarmCode } from '../utils/alarmCodec';

interface SamsungRoutinesPanelProps {
  selectedAlarmId: AlarmId;
  config: AlarmConfig;
  onSimulateRoutineLaunch: (alarmId: AlarmId) => void;
  onBack: () => void;
}

export const SamsungRoutinesPanel: React.FC<SamsungRoutinesPanelProps> = ({
  selectedAlarmId,
  config,
  onSimulateRoutineLaunch,
  onBack,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [triggerAfterConfig, setTriggerAfterConfig] = useState(false);
  const theme = ALARM_THEMES[selectedAlarmId];

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://votre-app';

  const shortCode = useMemo(
    () => encodeAlarmCode(selectedAlarmId, config),
    [selectedAlarmId, config]
  );

  const encodedCode = encodeURIComponent(shortCode);
  const configureUri = `alerte-urgence://configure?code=${encodedCode}${
    triggerAfterConfig ? '&trigger=1' : ''
  }`;
  const configureWebUrl = `${origin}/?routine=configure&code=${encodedCode}${
    triggerAfterConfig ? '&trigger=1' : ''
  }`;

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-700 bg-[#12151C] px-3.5 text-sm font-bold text-white hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour</span>
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Comment utiliser l&apos;alerte (Samsung Routines)
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
              Déclenchez ou paramétrez les 10 alarmes automatiquement via code court ou lien URI.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSimulateRoutineLaunch(selectedAlarmId)}
          style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Tester {theme.label}</span>
        </button>
      </div>

      {/* Personal Note */}
      <section
        className="flex items-center gap-3 rounded-2xl border p-5"
        style={{ backgroundColor: theme.softBg, borderColor: theme.borderHex }}
      >
        <Heart className="h-6 w-6 shrink-0" style={{ color: theme.hex }} />
        <p className="font-display text-lg sm:text-xl font-bold text-white">
          Merci Papout&apos;
        </p>
      </section>

      {/* Commande Routine pour paramétrer une alarme */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5" style={{ color: theme.hex }} />
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Commande Routine : Paramétrer une alarme
              </h3>
              <p className="text-xs text-zinc-400">
                Reconfigurez automatiquement <strong>{theme.label}</strong> (tous ses paramètres) via
                son code court compatible Morse.
              </p>
            </div>
          </div>

          <select
            aria-label="Action après paramétrage"
            value={triggerAfterConfig ? 'trigger' : 'only'}
            onChange={(e) => setTriggerAfterConfig(e.target.value === 'trigger')}
            className="min-h-[40px] rounded-xl border border-zinc-700 bg-[#0B0D11] px-3 text-xs font-bold text-white"
          >
            <option value="only">Paramétrer seulement</option>
            <option value="trigger">Paramétrer et déclencher</option>
          </select>
        </div>

        <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0B0D11] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-zinc-400">
                Lien URI Android (action : <span className="font-mono text-zinc-200">com.alerte.urgence.ACTION_CONFIGURE_ALARM</span>)
              </div>
              <div className="mt-0.5 truncate font-mono text-xs font-bold text-white">
                {configureUri}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void copyValue('cfg-uri', configureUri)}
                style={{ backgroundColor: theme.hex, color: theme.textOnAccent }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-bold"
              >
                {copiedKey === 'cfg-uri' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copier URI</span>
              </button>
              <button
                type="button"
                onClick={() => void copyValue('cfg-web', configureWebUrl)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                {copiedKey === 'cfg-web' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>URL web</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Vous pouvez aussi activer ou masquer une alarme sur l&apos;accueil via{' '}
            <code className="font-mono text-zinc-200">
              alerte-urgence://configure?alarm={selectedAlarmId}&amp;active=1
            </code>{' '}
            (ou <code className="font-mono text-zinc-200">active=0</code>).
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Step-by-step Samsung Routines Guide */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5" style={{ color: theme.hex }} />
            <h3 className="font-display text-lg font-bold text-white">
              Étape par étape dans Samsung Modes et Routines
            </h3>
          </div>

          <ol className="space-y-3 text-sm text-zinc-300 leading-relaxed">
            <li>
              <strong className="text-white">1.</strong> Ouvrez d&apos;abord l&apos;application{' '}
              <strong>Alerte Rouge</strong> sur votre Samsung et appuyez sur{' '}
              <strong>Autoriser Mode Silencieux / Ne Pas Déranger</strong> (ainsi que la permission Caméra).
            </li>
            <li>
              <strong className="text-white">2.</strong> Configurez jusqu&apos;à{' '}
              <strong>10 alarmes</strong> et choisissez celles qui sont <strong>actives</strong> sur la page principale via l&apos;onglet <strong>Acquitt.</strong>.
            </li>
            <li>
              <strong className="text-white">3.</strong> Sur le téléphone, ouvrez{' '}
              <strong>Paramètres &gt; Modes et routines &gt; onglet Routines &gt; (+)</strong>.
            </li>
            <li>
              <strong className="text-white">4.</strong> Dans <strong>Si</strong>, choisissez votre déclencheur (SMS reçu avec un mot précis, appel manqué, notification, niveau batterie, bouton latéral…).
            </li>
            <li>
              <strong className="text-white">5.</strong> Dans <strong>Alors</strong>, choisissez{' '}
              <strong>Applications &gt; Ouvrir un lien</strong> pour coller un lien{' '}
              <code className="font-mono text-xs text-zinc-200">alerte-urgence://trigger?alarm=...</code> ou{' '}
              <code className="font-mono text-xs text-zinc-200">alerte-urgence://configure?code=...</code>.
            </li>
          </ol>
        </section>

        {/* Direct Deep Links & Quick Test per Color (all 10) */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            Commandes par alarme ({ALARM_ORDER.length} couleurs)
          </h3>

          <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {ALARM_ORDER.map((id) => {
              const item = ALARM_THEMES[id];
              const uri = `alerte-urgence://trigger?alarm=${id}`;
              const webUrl = `${origin}/?routine=trigger&alarm=${id}`;
              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#0B0D11] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold" style={{ color: item.hex }}>
                      Déclencher {item.label}
                    </div>
                    <div className="truncate font-mono text-[11px] text-zinc-400">{uri}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyValue(`uri-${id}`, uri)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                    >
                      {copiedKey === `uri-${id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>URI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void copyValue(`web-${id}`, webUrl)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                    >
                      {copiedKey === `web-${id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>URL</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSimulateRoutineLaunch(id)}
                      style={{ backgroundColor: item.hex, color: item.textOnAccent }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-bold"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Test</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
