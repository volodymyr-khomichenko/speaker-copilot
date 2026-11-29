import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Presentation } from "../lib/types";
import { totalDuration } from "../lib/types";
import { fmtLong } from "../lib/time";
import { parseTalkBackup } from "../lib/storage";

interface Props {
  presentations: Presentation[];
  account?: ReactNode;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImport: (talks: Presentation[]) => void;
}

/** Whole days from today to the event date; null when no date is set. */
function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** Final live score of a talk (latest rated live run), e.g. "4.50". */
function liveScore(p: Presentation): string | null {
  const live = (p.runs ?? [])
    .filter((r) => r.mode === "live")
    .sort((a, b) => b.endedAt - a.endedAt);
  for (const r of live) {
    const vals = Object.values(r.ratings).filter((v) => v > 0);
    if (vals.length)
      return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
  }
  return null;
}

function countdown(d: number): { text: string; tone: string } {
  if (d > 1) return { text: `in ${d} days`, tone: d <= 7 ? "text-onair" : "text-dim" };
  if (d === 1) return { text: "tomorrow", tone: "text-onair" };
  if (d === 0) return { text: "today!", tone: "text-sos" };
  return { text: `${-d} days ago`, tone: "text-dim" };
}

export function PresentationList({
  presentations,
  account,
  onCreate,
  onEdit,
  onOpen,
  onDelete,
  onExport,
  onImport
}: Props) {
  // Two-tap delete: first tap arms the button, second tap deletes.
  const [armedId, setArmedId] = useState<string | null>(null);
  const [backupNote, setBackupNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!armedId) return;
    const t = setTimeout(() => setArmedId(null), 3000);
    return () => clearTimeout(t);
  }, [armedId]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <header className="mb-7 pt-2 text-center">
        {/* Logo mark — same stopwatch as the app icon. */}
        <svg
          viewBox="0 0 512 512"
          className="mx-auto h-16 w-16 rounded-[22%] shadow-lg shadow-onair/20"
          aria-hidden
        >
          <rect width="512" height="512" rx="112" fill="#0A0B0D" />
          <circle cx="256" cy="200" r="118" fill="none" stroke="#4D9FFF" strokeWidth="30" />
          <line x1="256" y1="200" x2="256" y2="122" stroke="#F5F7FA" strokeWidth="26" strokeLinecap="round" />
          <line x1="256" y1="200" x2="316" y2="236" stroke="#F5F7FA" strokeWidth="26" strokeLinecap="round" />
          <circle cx="256" cy="200" r="16" fill="#4D9FFF" />
          <rect x="136" y="372" width="240" height="66" rx="33" fill="#4D9FFF" />
          <circle cx="176" cy="405" r="14" fill="#0A0B0D" />
          <rect x="206" y="393" width="140" height="24" rx="12" fill="#0A0B0D" />
        </svg>
        <h1 className="display mt-3 text-2xl font-extrabold tracking-tight">
          Speaker <span className="text-onair">Copilot</span>
        </h1>
        <p className="mt-0.5 flex items-center justify-center gap-2 text-sm text-dim">
          <span className="lamp" aria-hidden />
          Your copilot on stage. Timing first.
        </p>
        {account}
      </header>

      {presentations.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="display mb-2 text-lg font-bold">No talks yet</p>
          <p className="mb-6 max-w-xs text-dim">
            Create your first talk, split it into timed sections, and let the
            copilot run it on stage.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {presentations.map((p) => {
          const total = totalDuration(p);
          const days = daysUntil(p.eventDate);
          const isPast = days !== null && days < 0;
          const score = liveScore(p);
          const canRun = p.sections.length > 0 && total > 0;
          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-4 ${
                isPast
                  ? "border-line bg-panel-2/70"
                  : "border-onair/40 bg-panel"
              }`}
            >
              <div className="mb-3">
                {days !== null && (
                  <span
                    className={`display mb-1.5 inline-block rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${
                      isPast
                        ? "bg-qna/15 text-qna"
                        : "bg-onair/15 text-onair"
                    }`}
                  >
                    {isPast
                      ? `✓ Completed${score ? ` · ★ ${score}` : ""}`
                      : "Upcoming"}
                  </span>
                )}
                <div
                  className={`display text-lg font-bold leading-tight ${
                    isPast ? "text-dim" : ""
                  }`}
                >
                  {p.name || "Untitled talk"}
                </div>
                <div className="mt-0.5 text-sm text-dim">
                  {p.sections.length} sections · {fmtLong(total)}
                </div>
                {days !== null && (
                  <div className="mt-1 text-sm">
                    <span className="text-dim">
                      Talk day:{" "}
                      {new Date(`${p.eventDate}T00:00:00`).toLocaleDateString(
                        "en-GB",
                        { day: "numeric", month: "short" }
                      )}
                    </span>{" "}
                    <span className={`font-semibold ${countdown(days).tone}`}>
                      · {countdown(days).text}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => onOpen(p.id)}
                  disabled={!canRun}
                  className={`display flex-1 rounded-xl py-3 font-bold disabled:opacity-40 ${
                    isPast
                      ? "border border-line bg-panel text-dim"
                      : "bg-onair text-stage"
                  }`}
                >
                  Open talk
                </button>
                <button
                  onClick={() => onEdit(p.id)}
                  className="rounded-xl border border-line bg-panel-2 px-4 py-3 font-semibold"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (armedId === p.id) {
                      onDelete(p.id);
                      setArmedId(null);
                    } else setArmedId(p.id);
                  }}
                  aria-label="Delete talk"
                  className={`rounded-xl border px-4 py-3 ${
                    armedId === p.id
                      ? "border-onair bg-panel-2 text-onair"
                      : "border-line bg-panel-2 text-dim"
                  }`}
                >
                  {armedId === p.id ? "Sure?" : "✕"}
                </button>
              </div>

            </div>
          );
        })}
      </div>

      <button
        onClick={onCreate}
        className="display mt-6 rounded-2xl border-2 border-dashed border-line py-4 text-lg font-bold text-dim hover:text-ink"
      >
        + New talk
      </button>

      <div className="mt-3 flex items-center justify-center gap-4 text-sm">
        <button
          type="button"
          onClick={onExport}
          disabled={presentations.length === 0}
          className="font-semibold text-onair underline underline-offset-2 disabled:opacity-40"
        >
          Export backup
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="font-semibold text-dim underline underline-offset-2"
        >
          Import
        </button>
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
      </div>
      {backupNote ? <p className="mt-2 text-center text-xs text-dim">{backupNote}</p> : null}

      <footer className="mt-auto pt-8 text-center text-xs text-dim">
        © {new Date().getFullYear()} Speaker Copilot · built by{" "}
        <a
          href="https://khomichenko.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-onair underline underline-offset-2"
        >
          Volodymyr Khomichenko
        </a>
        <span className="mt-1 block">v{__APP_VERSION__}</span>
      </footer>
    </div>
  );
}
