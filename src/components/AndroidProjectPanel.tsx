import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { AlarmConfig } from '../types/alarm';
import {
  downloadAndroidProjectZip,
  generateAndroidProjectFiles,
} from '../utils/androidProjectGenerator';

interface AndroidProjectPanelProps {
  config: AlarmConfig;
}

export const AndroidProjectPanel: React.FC<AndroidProjectPanelProps> = ({ config }) => {
  const files = useMemo(() => generateAndroidProjectFiles(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      await downloadAndroidProjectZip(config);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Projet Android Studio natif (Kotlin)
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Code Kotlin complet prêt à compiler en APK avec contournement matériel du mode silencieux, flash Camera2 et raccourci Samsung Routines.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadZip()}
          disabled={downloading}
          className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/30 transition-colors hover:bg-red-500 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Génération du ZIP...' : 'Télécharger le projet (.ZIP)'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#12151C] lg:grid-cols-12">
        {/* File Tree */}
        <aside className="border-b border-zinc-800/80 p-3 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="px-2 pb-2 text-xs font-semibold text-zinc-400">
            Fichiers générés ({files.length})
          </div>
          <div className="flex flex-col gap-1 max-h-[320px] lg:max-h-[540px] overflow-y-auto">
            {files.map((file) => {
              const shortName = file.path.split('/').pop() ?? file.path;
              const isSelected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-red-600/15 text-red-400 font-semibold border border-red-500/30'
                      : 'text-zinc-300 hover:bg-zinc-800/60 border border-transparent'
                  }`}
                >
                  <FileCode2 className="h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{shortName}</div>
                    <div className="truncate text-[11px] text-zinc-500">{file.path}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Source Code Viewer */}
        <div className="flex flex-col lg:col-span-8">
          {activeFile && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-bold text-white">
                    {activeFile.path}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">{activeFile.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyFile()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  {copied ? (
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

              <pre className="max-h-[500px] overflow-auto bg-[#0B0D11] p-5 font-mono text-xs leading-relaxed text-zinc-200">
                <code>{activeFile.content}</code>
              </pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
