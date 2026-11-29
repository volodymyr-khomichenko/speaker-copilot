const KEY = "scl:talk-defaults";

export interface TalkDefaults {
  totalMinutes: number;
  warningSeconds: number;
  testRunGoal: number;
  readyTarget: number;
}

export const FALLBACK_DEFAULTS: TalkDefaults = {
  totalMinutes: 20,
  warningSeconds: 30,
  testRunGoal: 10,
  readyTarget: 4
};

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function loadTalkDefaults(): TalkDefaults {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...FALLBACK_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<TalkDefaults>;
    const warning = parsed.warningSeconds;
    return {
      totalMinutes: clamp(Number(parsed.totalMinutes), 1, 240, FALLBACK_DEFAULTS.totalMinutes),
      warningSeconds: warning === 0 || warning === 15 || warning === 30 || warning === 60
        ? warning
        : FALLBACK_DEFAULTS.warningSeconds,
      testRunGoal: clamp(Number(parsed.testRunGoal), 0, 100, FALLBACK_DEFAULTS.testRunGoal),
      readyTarget: clamp(Number(parsed.readyTarget), 1, 5, FALLBACK_DEFAULTS.readyTarget)
    };
  } catch {
    return { ...FALLBACK_DEFAULTS };
  }
}

export function saveTalkDefaults(next: TalkDefaults): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* defaults stay in memory for this visit */
  }
}
