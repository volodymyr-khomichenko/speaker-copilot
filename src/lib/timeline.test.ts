import assert from "node:assert/strict";
import { test } from "node:test";
import {
  actualAtVirtual,
  buildTimingReport,
  clockSample,
  shouldWarn
} from "./timeline.ts";

const started = 1_000_000;

test("elapsed time excludes pauses", () => {
  const running = clockSample({
    startedAt: started,
    now: started + 25_000,
    pausedAt: null,
    pausedAccumMs: 10_000,
    skips: [],
    durations: [60, 60]
  });
  assert.equal(running.actualElapsed, 15);
  assert.equal(running.virtualElapsed, 15);

  const paused = clockSample({
    startedAt: started,
    now: started + 40_000,
    pausedAt: started + 10_000,
    pausedAccumMs: 0,
    skips: [],
    durations: [60, 60]
  });
  assert.equal(paused.actualElapsed, 10);
  assert.equal(paused.totalRemaining, 110);
});

test("a skipped section does not inflate the actual duration", () => {
  const report = buildTimingReport({
    names: ["Opening", "Main"],
    durations: [60, 60],
    actualElapsed: 10,
    skips: [{ virtualAt: 10, delta: 50 }]
  });
  assert.equal(report.actualTotal, 10);
  assert.deepEqual(
    report.sections.map((s) => s.actual),
    [10, 0]
  );
  assert.equal(
    report.sections.reduce((sum, s) => sum + s.actual, 0),
    report.actualTotal
  );
});

test("time after a skip is counted only in the section that was actually spoken", () => {
  const report = buildTimingReport({
    names: ["Opening", "Main", "Close"],
    durations: [60, 60, 60],
    actualElapsed: 30,
    skips: [{ virtualAt: 10, delta: 50 }]
  });
  assert.equal(report.actualTotal, 30);
  assert.deepEqual(
    report.sections.map((s) => s.actual),
    [10, 20, 0]
  );
});

test("overtime is real time past the plan, not skipped time", () => {
  const sample = clockSample({
    startedAt: started,
    now: started + 100_000,
    pausedAt: null,
    pausedAccumMs: 0,
    skips: [{ virtualAt: 10, delta: 50 }],
    durations: [60, 60]
  });
  assert.equal(sample.actualElapsed, 100);
  assert.equal(sample.virtualElapsed, 150);
  assert.equal(sample.overtime, true);
  assert.equal(sample.overtimeSeconds, 30);

  const report = buildTimingReport({
    names: ["Opening", "Main"],
    durations: [60, 60],
    actualElapsed: 100,
    skips: [{ virtualAt: 10, delta: 50 }]
  });
  assert.equal(report.actualTotal, 100);
  assert.deepEqual(
    report.sections.map((s) => s.actual),
    [10, 90]
  );
});

test("without skips, actual and virtual stay the same and unfinished sections are zero", () => {
  const report = buildTimingReport({
    names: ["A", "B"],
    durations: [60, 60],
    actualElapsed: 25,
    skips: []
  });
  assert.equal(report.actualTotal, 25);
  assert.deepEqual(
    report.sections.map((s) => s.actual),
    [25, 0]
  );
  assert.equal(actualAtVirtual(25, []), 25);
});

test("the 30 second warning includes the final section and can be turned off", () => {
  assert.equal(
    shouldWarn({
      overtime: false,
      sectionRemaining: 30,
      warningSeconds: 30,
      alreadyWarned: false
    }),
    true
  );
  assert.equal(
    shouldWarn({
      overtime: false,
      sectionRemaining: 30.1,
      warningSeconds: 30,
      alreadyWarned: false
    }),
    false
  );
  assert.equal(
    shouldWarn({
      overtime: false,
      sectionRemaining: 10,
      warningSeconds: 0,
      alreadyWarned: false
    }),
    false
  );
  assert.equal(
    shouldWarn({
      overtime: true,
      sectionRemaining: 10,
      warningSeconds: 30,
      alreadyWarned: false
    }),
    false
  );
  assert.equal(
    shouldWarn({
      overtime: false,
      sectionRemaining: 10,
      warningSeconds: 30,
      alreadyWarned: true
    }),
    false
  );
});
