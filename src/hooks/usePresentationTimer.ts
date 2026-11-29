import { useEffect, useMemo, useRef, useState } from "react";
import type { Presentation, RunReport } from "../lib/types";
import type { CueKind } from "./useCues";
import type { ActiveSession } from "../lib/session";
import {
  buildTimingReport,
  clockSample,
  shouldWarn,
  type SkipMark
} from "../lib/timeline";

const TICK_MS = 200;

export interface TimerState {
  /** Virtual position in the script. This is what the stage clock shows. */
  elapsed: number;
  /** Real speaking time. Skips are not included. */
  actualElapsed: number;
  index: number;
  sectionElapsed: number;
  sectionRemaining: number;
  totalRemaining: number;
  overtime: boolean;
  overtimeSeconds: number;
  sectionProgress: number;
  totalProgress: number;
}

/**
 * Drives a live talk. The stage clock follows the script (virtual time).
 * Reports use wall-clock time with pauses removed, so a skip does not
 * count as minutes that were spoken.
 */
export function usePresentationTimer(
  presentation: Presentation,
  onCue: (kind: CueKind, nextIndex?: number) => void,
  restored: ActiveSession | null
) {
  const [startedAt] = useState(() => restored?.startedAt ?? Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pausedAt, setPausedAt] = useState<number | null>(restored?.pausedAt ?? null);
  const [pausedAccum, setPausedAccum] = useState(restored?.pausedAccumMs ?? 0);
  const [skips, setSkips] = useState<SkipMark[]>(restored?.skips ?? []);

  const durations = useMemo(
    () => presentation.sections.map((s) => s.duration),
    [presentation]
  );
  const names = useMemo(
    () => presentation.sections.map((s) => s.name),
    [presentation]
  );
  const warningSeconds = presentation.warningSeconds ?? 30;

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const sample = useMemo(
    () =>
      clockSample({
        startedAt,
        now: nowMs,
        pausedAt,
        pausedAccumMs: pausedAccum,
        skips,
        durations
      }),
    [startedAt, nowMs, pausedAt, pausedAccum, skips, durations]
  );

  const state: TimerState = {
    elapsed: sample.virtualElapsed,
    actualElapsed: sample.actualElapsed,
    index: sample.index,
    sectionElapsed: sample.sectionElapsed,
    sectionRemaining: sample.sectionRemaining,
    totalRemaining: sample.totalRemaining,
    overtime: sample.overtime,
    overtimeSeconds: sample.overtimeSeconds,
    sectionProgress: sample.sectionProgress,
    totalProgress: sample.totalProgress
  };

  const prevIndex = useRef(sample.index);
  const warnedFor = useRef(new Set<number>());
  const finishFired = useRef(sample.overtime);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      prevIndex.current = sample.index;
      finishFired.current = sample.overtime;
      return;
    }
    if (sample.index !== prevIndex.current && !sample.overtime) {
      prevIndex.current = sample.index;
      onCue("transition", sample.index);
    }
  }, [sample.index, sample.overtime, onCue]);

  useEffect(() => {
    if (
      shouldWarn({
        overtime: sample.overtime,
        sectionRemaining: sample.sectionRemaining,
        warningSeconds,
        alreadyWarned: warnedFor.current.has(sample.index)
      })
    ) {
      warnedFor.current.add(sample.index);
      onCue("warning");
    }
  }, [sample.sectionRemaining, sample.index, sample.overtime, warningSeconds, onCue]);

  useEffect(() => {
    if (sample.overtime && !finishFired.current) {
      finishFired.current = true;
      onCue("finish");
    }
  }, [sample.overtime, onCue]);

  const pause = () => setPausedAt((p) => p ?? Date.now());
  const resume = () =>
    setPausedAt((p) => {
      if (p !== null) setPausedAccum((a) => a + Date.now() - p);
      return null;
    });

  const skipSection = () => {
    if (sample.overtime || durations.length === 0) return;
    const delta = sample.sectionRemaining;
    if (delta <= 0) return;
    setSkips((list) => [...list, { virtualAt: sample.virtualElapsed, delta }]);
  };

  function buildReport(): RunReport {
    const timing = buildTimingReport({
      names,
      durations,
      actualElapsed: sample.actualElapsed,
      skips
    });
    return {
      presentationId: presentation.id,
      presentationName: presentation.name,
      startedAt,
      endedAt: Date.now(),
      plannedTotal: timing.plannedTotal,
      actualTotal: timing.actualTotal,
      sections: timing.sections
    };
  }

  return {
    state,
    paused: pausedAt !== null,
    pause,
    resume,
    skipSection,
    buildReport,
    startedAt,
    pausedAccumMs: pausedAccum,
    pausedAt,
    skips
  };
}
