import { useRef, useState, type ReactNode } from "react";
import type { Presentation } from "../lib/types";
import { parseTalkBackup } from "../lib/storage";
import {
  loadTalkDefaults,
  saveTalkDefaults,
  type TalkDefaults
} from "../lib/talkDefaults";

interface Props {
  account?: ReactNode;
  soundOn: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onExport: () => void;
  canExport: boolean;
  onImport: (talks: Presentation[]) => void;
}

export function Settings({
  account,
  soundOn,
  onToggleSound,
  onBack,
  onExport,
  canExport,
  onImport
}: Props) {
  const [defaults, setDefaults] = useState<TalkDefaults>(loadTalkDefaults);
  const [backupNote, setBackupNote] = useState("");
  const [targetStr, setTargetStr] = useState(String(loadTalkDefaults().readyTarget));
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (next: Partial<TalkDefaults>) => {
    const saved = { ...defaults, ...next };
    setDefaults(saved);
    saveTalkDefaults(saved);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <header className="mb-6 flex items-center justify-between">
        <button type="button" onClick={onBack} className="text-dim">
          ← Back
        </button>
        <h1 className="display text-lg font-extrabold">Settings</h1>
        <span className="w-12" />
      </header>

      <section className="mb-6">
        <h2 className="display mb-2 text-sm font-semibold uppercase tracking-wider text-dim">
          New talks
        </h2>
        <p className="mb-3 text-sm text-dim">
          Used the next time you create a talk. Talks you already have stay as they are.
        </p>
        <div className="space-y-3">
          <label className="block rounded-2xl border border-line bg-panel p-4">
            <span className="mb-1 block text-sm text-dim">Total time</span>
            <span className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={String(defaults.totalMinutes)}
                onChange={(e) =>
                  patch({
                    totalMinutes: Math.min(
                      240,
                      Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)
                    )
                  })
                }
                className="digits w-24 rounded-lg border border-line bg-panel-2 px-3 py-2 text-center text-xl font-extrabold outline-none focus:border-onair"
              />
              <span className="text-dim">minutes</span>
            </span>
          </label>

          <div className="rounded-2xl border border-line bg-panel p-4">
            <p className="mb-2 text-sm text-dim">Warning before a section ends</p>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 0, label: "Off" },
                { value: 15, label: "15s" },
                { value: 30, label: "30s" },
                { value: 60, label: "60s" }
              ].map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  onClick={() => patch({ warningSeconds: choice.value })}
                  className={`rounded-lg border px-3 py-2 text-sm font-bold ${
                    defaults.warningSeconds === choice.value
                      ? "border-onair bg-onair/10 text-onair"
                      : "border-line bg-panel-2 text-dim"
                  }`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block rounded-2xl border border-line bg-panel p-4">
            <span className="mb-1 block text-sm text-dim">Test runs goal</span>
            <input
              type="text"
              inputMode="numeric"
              value={String(defaults.testRunGoal)}
              onChange={(e) =>
                patch({
                  testRunGoal: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0)
                })
              }
              className="digits w-24 rounded-lg border border-line bg-panel-2 px-3 py-2 text-center text-xl font-extrabold outline-none focus:border-onair"
            />
          </label>

          <label className="block rounded-2xl border border-line bg-panel p-4">
            <span className="mb-1 block text-sm text-dim">Readiness target</span>
            <span className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={targetStr}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9.,]/g, "");
                  const firstSep = raw.search(/[.,]/);
                  const cleaned =
                    firstSep === -1
                      ? raw
                      : raw.slice(0, firstSep + 1) + raw.slice(firstSep + 1).replace(/[.,]/g, "");
                  setTargetStr(cleaned);
                }}
                onBlur={() => {
                  const v = Number(targetStr.replace(",", "."));
                  const next = Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : 4;
                  setTargetStr(String(next));
                  patch({ readyTarget: next });
                }}
                className="digits w-24 rounded-lg border border-line bg-panel-2 px-3 py-2 text-center text-xl font-extrabold outline-none focus:border-onair"
              />
              <span className="text-sm text-dim">average ★ of 5</span>
            </span>
          </label>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="display mb-2 text-sm font-semibold uppercase tracking-wider text-dim">
          Signals
        </h2>
        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundOn}
          className={`w-full rounded-2xl border px-4 py-4 text-left font-bold ${
            soundOn ? "border-onair/50 bg-panel text-onair" : "border-line bg-panel text-dim"
          }`}
        >
          {soundOn ? "Sound on" : "Sound off"}
        </button>
      </section>

      {account ? (
        <section className="mb-6">
          <h2 className="display mb-2 text-sm font-semibold uppercase tracking-wider text-dim">
            Account
          </h2>
          {account}
        </section>
      ) : null}

      <section className="mb-6">
        <h2 className="display mb-2 text-sm font-semibold uppercase tracking-wider text-dim">
          Backup
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onExport}
            disabled={!canExport}
            className="display flex-1 rounded-xl border border-line bg-panel py-3 font-bold disabled:opacity-40"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="display flex-1 rounded-xl border border-line bg-panel py-3 font-bold"
          >
            Import
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const talks = parseTalkBackup(String(reader.result ?? ""));
              if (!talks) {
                setBackupNote("Couldn't read that file. Nothing was changed.");
                return;
              }
              onImport(talks);
              setBackupNote(
                talks.length === 1 ? "Imported 1 talk." : `Imported ${talks.length} talks.`
              );
            };
            reader.readAsText(file);
          }}
        />
        {backupNote ? <p className="mt-2 text-sm text-dim">{backupNote}</p> : null}
      </section>

      <footer className="mt-auto pt-8 text-center text-xs text-dim">
        <a
          href="https://khomichenko.com/privacy-policy/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-onair underline underline-offset-2"
        >
          Privacy
        </a>
        <span className="mt-1 block">v{__APP_VERSION__}</span>
      </footer>
    </div>
  );
}
