import React, { useState } from 'react';
import { Check, Copy, Play, Smartphone } from 'lucide-react';

interface SamsungRoutinesPanelProps {
  onSimulateRoutineLaunch: () => void;
}

export const SamsungRoutinesPanel: React.FC<SamsungRoutinesPanelProps> = ({
  onSimulateRoutineLaunch,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const webTriggerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?routine=trigger`
      : 'https://votre-app/?routine=trigger';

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
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Lancement via Samsung Modes et Routines
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Configurez One UI pour déclencher instantanément l&apos;alerte sonore et visuelle sur un événement système.
          </p>
        </div>

        <button
          type="button"
          onClick={onSimulateRoutineLaunch}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Tester le lancement Routine</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Native Android Samsung Routines Flow */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-red-500" />
            <h3 className="font-display text-lg font-bold text-white">
              01. Méthode Android natif (recommandée)
            </h3>
          </div>

          <ol className="space-y-3 text-sm text-zinc-300 leading-relaxed">
            <li>
              <strong className="text-white">1.</strong> Installez l&apos;APK compilé depuis l&apos;onglet <em>Projet Android</em> et accordez l&apos;accès <strong>Ne Pas Déranger</strong> ainsi que la <strong>Caméra</strong>.
            </li>
            <li>
              <strong className="text-white">2.</strong> Sur votre Samsung, ouvrez <strong>Paramètres &gt; Modes et routines &gt; onglet Routines &gt; (+)</strong>.
            </li>
            <li>
              <strong className="text-white">3.</strong> Dans <strong>Si</strong>, choisissez votre déclencheur (ex : <em>Notification reçue avec mot-clé</em>, <em>SMS reçu</em>, <em>Appel manqué</em>, <em>Double appui touche latérale</em>).
            </li>
            <li>
              <strong className="text-white">4.</strong> Dans <strong>Alors</strong>, touchez <strong>Applications &gt; Ouvrir une application ou exécuter une action d&apos;application</strong>.
            </li>
            <li>
              <strong className="text-white">5.</strong> Sélectionnez <strong>Alerte Rouge</strong> puis choisissez l&apos;action <strong>Déclencher alerte</strong> (ou utilisez le lien <code className="font-mono text-red-400">alerte-urgence://trigger</code>). L&apos;icône principale <strong>Alerte Rouge</strong> reste dédiée aux paramètres.
            </li>
          </ol>
        </section>

        {/* Intents, Deep Links & PWA Shortcut */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#12151C] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            02. Identifiants Intent, Deep Link &amp; Raccourci Web
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Utilisez ces cibles pour déclencher l&apos;alarme depuis une routine avancée, Tasker, MacroDroid ou un navigateur Samsung Internet.
          </p>

          <div className="space-y-3">
            {[
              {
                key: 'deeplink',
                label: 'Deep Link Android (URI)',
                value: 'alerte-urgence://trigger',
              },
              {
                key: 'intent',
                label: 'Action Intent Android',
                value: 'com.alerte.urgence.ACTION_TRIGGER_ALARM',
              },
              {
                key: 'weburl',
                label: 'URL directe PWA (Routine Web)',
                value: webTriggerUrl,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-zinc-800 bg-[#0B0D11] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => void copyValue(item.key, item.value)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                  >
                    {copiedKey === item.key ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 truncate font-mono text-xs text-red-400">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
