/** A forward jump on the plan. It moves the script clock and takes no real time. */
export interface SkipMark {
  /** Virtual seconds from the start, where the jump begins. */
  virtualAt: number;
  /** Virtual seconds skipped. */
  delta: number;
}

export interface ClockInput {
  startedAt: number;
  now: number;
  /** Set while paused. The clock is frozen at this timestamp. */
  pausedAt: number | null;
  /** Milliseconds already spent in earlier pauses. */
  pausedAccumMs: number;
  skips: SkipMark[];
  durations: number[];
}

export interface ClockSample {
  /** Wall-clock seconds the talk has been running. Pauses removed, skips ignored. */
  actualElapsed: number;
  /** Position in the planned script. Skips move this forward. */
  virtualElapsed: number;
  index: number;
  overtime: boolean;
  sectionElapsed: number;
  sectionRemaining: number;
  totalRemaining: number;
  overtimeSeconds: number;
  sectionProgress: number;
  totalProgress: number;
}

export interface SectionTiming {
  name: string;
  planned: number;
  actual: number;
}

export interface TimingReport {
  plannedTotal: number;
  /** Real speaking time. A skipped section does not add its full planned length. */
  actualTotal: number;
  sections: SectionTiming[];
}

export function actualElapsedSeconds(input: {
  startedAt: number;
  now: number;
  pausedAt: number | null;
  pausedAccumMs: number;
}): number {
  const frozen = input.pausedAt ?? input.now;
  return Math.max(0, (frozen - input.startedAt - input.pausedAccumMs) / 1000);
}

export function boundariesOf(durations: number[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const d of durations) {
    acc += Math.max(0, d);
    out.push(acc);
  }
  return out;
}

export function virtualElapsedSeconds(actual: number, skips: SkipMark[]): number {
  const extra = skips.reduce((sum, s) => sum + Math.max(0, s.delta), 0);
  return Math.max(0, actual) + extra;
}

/**
 * Actual seconds that correspond to a virtual script position.
 * Time inside a skip interval counts as zero.
 */
export function actualAtVirtual(virtual: number, skips: SkipMark[]): number {
  const sorted = skips
    .filter((s) => s.delta > 0)
    .slice()
    .sort((a, b) => a.virtualAt - b.virtualAt);
  let removed = 0;
  for (const s of sorted) {
    if (virtual <= s.virtualAt) break;
    const end = s.virtualAt + s.delta;
    removed += virtual >= end ? s.delta : virtual - s.virtualAt;
  }
  return Math.max(0, virtual - removed);
}

export function clockSample(input: ClockInput): ClockSample {
  const durations = input.durations;
  const total = durations.reduce((sum, d) => sum + Math.max(0, d), 0);
  const actualElapsed = actualElapsedSeconds(input);
  const virtualElapsed = virtualElapsedSeconds(actualElapsed, input.skips);
  const boundaries = boundariesOf(durations);
  if (durations.length === 0) {
    return {
      actualElapsed,
      virtualElapsed,
      index: 0,
      overtime: false,
      sectionElapsed: 0,
      sectionRemaining: 0,
      totalRemaining: 0,
      overtimeSeconds: 0,
      sectionProgress: 0,
      totalProgress: 0
    };
  }
  let index = boundaries.findIndex((b) => virtualElapsed < b);
  const overtime = index === -1;
  if (overtime) index = durations.length - 1;
  const sectionStart = index === 0 ? 0 : boundaries[index - 1];
  const sectionElapsed = virtualElapsed - sectionStart;
  const duration = Math.max(0, durations[index]);
  return {
    actualElapsed,
    virtualElapsed,
    index,
    overtime,
    sectionElapsed,
    sectionRemaining: Math.max(0, duration - sectionElapsed),
    totalRemaining: Math.max(0, total - virtualElapsed),
    overtimeSeconds: Math.max(0, virtualElapsed - total),
    sectionProgress: Math.min(1, sectionElapsed / Math.max(1, duration)),
    totalProgress: Math.min(1, virtualElapsed / Math.max(1, total))
  };
}

/** Per-section real time. The last section keeps overtime. Skips add nothing. */
export function sectionActuals(
  durations: number[],
  actualElapsed: number,
  skips: SkipMark[]
): number[] {
  const virtual = virtualElapsedSeconds(actualElapsed, skips);
  const boundaries = boundariesOf(durations);
  return durations.map((_, i) => {
    const start = i === 0 ? 0 : boundaries[i - 1];
    const isLast = i === durations.length - 1;
    if (virtual <= start) return 0;
    const end = isLast ? virtual : Math.min(virtual, boundaries[i]);
    const actual = actualAtVirtual(end, skips) - actualAtVirtual(start, skips);
    return Math.max(0, Math.round(actual));
  });
}

export function buildTimingReport(input: {
  names: string[];
  durations: number[];
  actualElapsed: number;
  skips: SkipMark[];
}): TimingReport {
  const planned = input.durations.map((d) => Math.max(0, Math.round(d)));
  const actuals = sectionActuals(input.durations, input.actualElapsed, input.skips);
  return {
    plannedTotal: planned.reduce((a, b) => a + b, 0),
    actualTotal: Math.round(Math.max(0, input.actualElapsed)),
    sections: input.durations.map((_, i) => ({
      name: input.names[i] ?? "",
      planned: planned[i] ?? 0,
      actual: actuals[i] ?? 0
    }))
  };
}

/** True once, including the final section. warningSeconds <= 0 turns it off. */
export function shouldWarn(input: {
  overtime: boolean;
  sectionRemaining: number;
  warningSeconds: number;
  alreadyWarned: boolean;
}): boolean {
  if (input.alreadyWarned || input.overtime) return false;
  if (!(input.warningSeconds > 0)) return false;
  return input.sectionRemaining <= input.warningSeconds && input.sectionRemaining > 0;
}
