import type { SkipMark } from "./timeline";

const KEY = "scl:active-session:v1";

export interface ActiveSession {
  version: 1;
  presentationId: string;
  mode: "test" | "live";
  startedAt: number;
  pausedAccumMs: number;
  pausedAt: number | null;
  skips: SkipMark[];
}

function valid(raw: unknown): raw is ActiveSession {
  if (!raw || typeof raw !== "object") return false;
  const s = raw as ActiveSession;
  return (
    s.version === 1 &&
    typeof s.presentationId === "string" &&
    (s.mode === "test" || s.mode === "live") &&
    typeof s.startedAt === "number" &&
    typeof s.pausedAccumMs === "number" &&
    (s.pausedAt === null || typeof s.pausedAt === "number") &&
    Array.isArray(s.skips)
  );
}

export function loadSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!valid(parsed)) return null;
    return {
      ...parsed,
      skips: parsed.skips.filter(
        (s) => s && typeof s.virtualAt === "number" && typeof s.delta === "number" && s.delta > 0
      )
    };
  } catch {
    return null;
  }
}

export function saveSession(session: ActiveSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* the in-memory clock still runs */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
