import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Heart, Play, Smartphone } from 'lucide-react';
import { ALARM_ORDER, ALARM_THEMES, AlarmId } from '../types/alarm';

interface SamsungRoutinesPanelProps {
  selectedAlarmId: AlarmId;
  onSimulateRoutineLaunch: (alarmId: AlarmId) => void;
  onBack: () => void;
}

export const SamsungRoutinesPanel: React.FC<SamsungRoutinesPanelProps> = ({
  selectedAlarmId,
  onSimulateRoutineLaunch,
  onBack,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const theme = ALARM_THEMES[selectedAlarmId];

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://votre-app';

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
              Activez n&apos;importe quelle alarme (Bleue, Orange, Rouge, Magenta, Jaune) automatiquement.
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
              <strong className="text-white">1.</strong> Ouvrez d&apos;abord l&apos;application <strong>Alerte Rouge</strong> sur votre Samsung et appuyez sur <strong>Autoriser Mode Silencieux / Ne Pas Déranger</strong> (ainsi que la permission Caméra).
            </li>
            <li>
              <strong className="text-white">2.</strong> Réglez indépendamment chaque couleur d&apos;alarme (<strong>Jaune, Orange, Rouge, Magenta, Bleue</strong>) selon le scénario voulu.
            </li>
            <li>
              <strong className="text-white">3.</strong> Sur le téléphone, ouvrez <strong>Paramètres &gt; Modes et routines &gt; onglet Routines &gt; (+)</strong>.
            </li>
            <li>
              <strong className="text-white">4.</strong> Dans <strong>Si</strong>, choisissez votre déclencheur (SMS reçu avec un mot précis, appel manqué, notification, niveau batterie, bouton latéral…).
            </li>
            <li>
              <strong className="text-white">5.</strong> Dans <strong>Alors</strong>, choisissez <strong>Applications &gt; Ouvrir une application ou exécuter une action d&apos;application</strong>.
            </li>
            <li>
              <strong className="text-white">6.</strong> Touchez <strong>Alerte Rouge</strong> et sélectionnez la commande exacte souhaitée : <strong>Déclencher alarme Bleue</strong>, <strong>Orange</strong>, <strong>Rouge</strong>, <strong>Magenta</strong> ou <strong>Jaune</strong>.
            </li>
          </ol>
        </section>

        {/* Direct Deep Links & Quick Test per Color */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            Commandes par alarme &amp; liens directs
          </h3>
          <p className="text-xs text-zinc-400">
            Vous pouvez aussi utiliser les liens URI ci-dessous (Ouvrir un lien / URL) ou tester chaque couleur directement :
          </p>

          <div className="space-y-2.5">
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
