import type { Presentation, SosNote } from "./types";
import { applyPercents, uid } from "./types";
import { isFactoryFutureTalk } from "./factoryDemo";
import { templateNotes } from "./cardTemplates";
import { loadTalkDefaults } from "./talkDefaults";
import {
  BACKUP_KEY,
  addTombstone,
  clearHold,
  demoIdsInitialized,
  forgetUntouchedDemo,
  loadTombstones,
  notifyLocalChange,
  recordUntouchedDemos,
  saveTombstones,
  setDirty
} from "./syncMeta";

const KEY = "scl:presentations:v1";
const SEED_VERSION_KEY = "scl:seed-version";

export const SAVE_ERROR =
  "Couldn't save on this device. The latest change is only in memory and will disappear if you reload. Export a backup.";

let saveError: string | null = null;

export function getSaveError(): string | null {
  return saveError;
}

function setSaveError(message: string | null): void {
  if (saveError === message) return;
  saveError = message;
  try {
    window.dispatchEvent(new Event("scl:save-error"));
  } catch {
    /* no window */
  }
}
/**
 * RELEASE MODE: this value is stable and must never be bumped again.
 * Devices still on a dev seed get one final reset to the demo talks;
 * after that, user data is never touched by releases.
 */
const SEED_VERSION = "release-1";

/** Older saved talks may lack totalTime/percent — patch them on load. */
function migrate(p: Presentation): Presentation {
  const total =
    p.totalTime || p.sections.reduce((a, s) => a + (s.duration || 0), 0) || 1200;
  const sections = p.sections.map((s) => ({
    ...s,
    percent:
      typeof s.percent === "number" && s.percent > 0
        ? s.percent
        : total > 0
          ? Math.round(((s.duration || 0) / total) * 1000) / 10
          : 0
  }));
  const sosNotes = (p.sosNotes ?? []).map((n) => ({
    ...n,
    deck: n.deck ?? ("sos" as const)
  }));
  return {
    ...p,
    totalTime: total,
    sections: applyPercents(total, sections),
    sosNotes,
    testRunGoal: p.testRunGoal ?? 10,
    testRunsDone: p.testRunsDone ?? 0,
    runs: p.runs ?? [],
    readyTarget: p.readyTarget ?? 4
  };
}

export function loadPresentations(): Presentation[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Presentation[]).map(migrate) : [];
  } catch {
    return [];
  }
}

export function savePresentations(list: Presentation[]): boolean {
  const json = JSON.stringify(list);
  try {
    localStorage.setItem(KEY, json);
    if (localStorage.getItem(KEY) !== json) {
      setSaveError(SAVE_ERROR);
      return false;
    }
    setSaveError(null);
    return true;
  } catch {
    setSaveError(SAVE_ERROR);
    return false;
  }
}

/** A real edit: dirty for sync, and a demo id stops being "untouched". */
function commitUserList(list: Presentation[]): void {
  clearHold();
  setDirty();
  savePresentations(list);
  notifyLocalChange();
}

export function upsertPresentation(p: Presentation): Presentation[] {
  forgetUntouchedDemo(p.id);
  const list = loadPresentations();
  const i = list.findIndex((x) => x.id === p.id);
  const next = i === -1 ? [p, ...list] : list.map((x) => (x.id === p.id ? p : x));
  commitUserList(next);
  return next;
}

export function deletePresentation(id: string): Presentation[] {
  forgetUntouchedDemo(id);
  addTombstone(id);
  const next = loadPresentations().filter((x) => x.id !== id);
  commitUserList(next);
  return next;
}

export interface TalkBackup {
  version: 1;
  exportedAt: string;
  presentations: Presentation[];
}

/** JSON backup of the talks currently on this device. */
export function talksBackup(list: Presentation[]): TalkBackup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    presentations: list
  };
}

/**
 * Read a backup file. Accepts the wrapped backup, a raw array, or one talk.
 * Returns null when nothing in the file is a valid talk.
 */
export function parseTalkBackup(raw: string): Presentation[] | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const items = Array.isArray(data)
    ? data
    : data &&
        typeof data === "object" &&
        Array.isArray((data as { presentations?: unknown }).presentations)
      ? (data as { presentations: unknown[] }).presentations
      : [data];
  const talks = items
    .map((item) => coercePresentation(item))
    .filter((p): p is Presentation => p !== null);
  return talks.length > 0 ? talks : null;
}

/**
 * Merge a backup into local talks. Same id: the later updatedAt wins.
 * Talks not in the file stay. An imported talk is no longer treated as deleted.
 */
export function importPresentations(incoming: Presentation[]): Presentation[] {
  const ids = new Set(incoming.map((p) => p.id));
  saveTombstones(loadTombstones().filter((t) => !ids.has(t.id)));
  for (const p of incoming) forgetUntouchedDemo(p.id);
  const byId = new Map(loadPresentations().map((p) => [p.id, p]));
  for (const p of incoming) {
    const prev = byId.get(p.id);
    if (!prev || p.updatedAt >= prev.updatedAt) byId.set(p.id, migrate(p));
  }
  const next = [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  commitUserList(next);
  return next;
}

/** Copy of local talks taken before a cloud snapshot replaces them. */
export function backupPresentations(): void {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw != null) localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    /* the cloud copy is still applied */
  }
}

/**
 * Write a cloud (or merged) list without marking it dirty.
 * Does not touch talk dates.
 */
export function replacePresentationsFromCloud(list: Presentation[]): {
  list: Presentation[];
  changed: boolean;
} {
  const cleaned = list.map((p) => migrate(p));
  const result = migrateDemoPresentations(cleaned);
  if (result.changed) {
    commitUserList(result.list);
    return { list: loadPresentations(), changed: true };
  }
  savePresentations(result.list);
  return { list: loadPresentations(), changed: false };
}

export function coercePresentation(raw: unknown): Presentation | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Presentation;
  if (typeof p.id !== "string" || !p.id || typeof p.updatedAt !== "number") return null;
  if (!Array.isArray(p.sections)) return null;
  try {
    return migrate(p);
  } catch {
    return null;
  }
}

/** Default split: Opening 15% / Main part 70% / Closing 15% of the saved default length. */
export function newPresentation(): Presentation {
  const now = Date.now();
  const defaults = loadTalkDefaults();
  const totalTime = defaults.totalMinutes * 60;
  const sections = applyPercents(totalTime, [
    { id: uid(), name: "Opening", percent: 15, duration: 0, notes: "" },
    { id: uid(), name: "Main part", percent: 70, duration: 0, notes: "" },
    { id: uid(), name: "Closing", percent: 15, duration: 0, notes: "" }
  ]);
  return {
    id: uid(),
    name: "",
    totalTime,
    testRunGoal: defaults.testRunGoal,
    testRunsDone: 0,
    readyTarget: defaults.readyTarget,
    warningSeconds: defaults.warningSeconds,
    sections,
    sosNotes: [],

    createdAt: now,
    updatedAt: now
  };
}

/** Demo run ratings in base-criteria order. */
function demoRatings(v: [number, number, number, number, number]) {
  return {
    "English pronunciation": v[0],
    "Clarity of delivery": v[1],
    Timing: v[2],
    Confidence: v[3],
    "Structure & flow": v[4]
  };
}

/** Live demo ratings: 5 base + 3 live-only criteria. */
function demoRatingsLive(
  v: [number, number, number, number, number, number, number, number]
) {
  return {
    ...demoRatings([v[0], v[1], v[2], v[3], v[4]]),
    "Goal achievement": v[5],
    "Audience engagement": v[6],
    "Q&A handling": v[7]
  };
}

const DEMO_NAME = "Demo Talk";
const FUTURE_DEMO_NAME = "Demo · Future Talk";
const PAST_DEMO_NAME = "Demo · Past Talk";
const DEMO_CONTENT_KEY = "scl:demo-content";
const DEMO_CONTENT = "business-20";
const DEMO_REVISION = 2;
const DEMO_NAMES = new Set([DEMO_NAME, FUTURE_DEMO_NAME, PAST_DEMO_NAME]);

function localDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function at(base: Date, daysBefore: number, hour: number, minute: number): number {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() - daysBefore);
  d.setHours(hour, minute, 12, 0);
  return d.getTime();
}

function demoCard(
  deck: "clue" | "sos" | "qna",
  category: string,
  title: string,
  text: string
): SosNote {
  return { id: uid(), deck, category, title, text };
}

/**
 * One stock example: a finished 20-minute quarterly business review.
 * Ten rehearsals, then the live session. Dates and scores are fixed
 * relative to "now" only when the talk is first created.
 */
function buildDemoTalk(): Presentation {
  const live = new Date();
  live.setDate(live.getDate() - 12);
  live.setHours(10, 40, 0, 0);
  const p = newPresentation();
  p.name = DEMO_NAME;
  p.eventDate = localDate(live.getTime());
  p.totalTime = 20 * 60;
  p.testRunGoal = 10;
  p.testRunsDone = 10;
  p.readyTarget = 4;
  p.warningSeconds = 30;
  p.demoRevision = 2;
  p.sections = applyPercents(p.totalTime, [
    {
      id: uid(),
      name: "Open",
      percent: 10,
      duration: 0,
      notes:
        "One sentence: pipeline is up, retention slipped. Then the agenda — results, the miss, the plan. Stop talking by 2:00."
    },
    {
      id: uid(),
      name: "Results",
      percent: 35,
      duration: 0,
      notes:
        "Three numbers only: pipeline +18%, win rate flat, cycle time down 6 days. One customer example. Do not read the chart."
    },
    {
      id: uid(),
      name: "The miss",
      percent: 20,
      duration: 0,
      notes:
        "Mid-market churn. The cause is onboarding, not price. Say that in the first line, then the lesson. No apology."
    },
    {
      id: uid(),
      name: "The plan",
      percent: 25,
      duration: 0,
      notes:
        "Two bets: fix onboarding in 60 days, and stop the two campaigns that did not pay back. The ask is approval, not a discussion."
    },
    {
      id: uid(),
      name: "Close",
      percent: 10,
      duration: 0,
      notes:
        "Repeat the three numbers and the ask. Stop. Invite one question, then sit down."
    }
  ]);
  const planned = p.sections.map((s) => s.duration);
  const names = p.sections.map((s) => s.name);
  const rehearsals: Array<{
    days: number;
    hour: number;
    minute: number;
    ratings: [number, number, number, number, number];
    actual: number;
    parts: number[];
    comment: string;
  }> = [
    {
      days: 27,
      hour: 8,
      minute: 15,
      ratings: [3, 4, 3, 3, 4],
      actual: 24 * 60 + 10,
      parts: [210, 640, 250, 230, 120],
      comment:
        "Stopped twice in the open. The pipeline story ran almost four minutes past its slot."
    },
    {
      days: 24,
      hour: 19,
      minute: 40,
      ratings: [4, 3, 3, 4, 4],
      actual: 22 * 60 + 35,
      parts: [150, 560, 250, 275, 120],
      comment:
        "Cut the founding anecdote. Still walked through every chart in Results."
    },
    {
      days: 22,
      hour: 7,
      minute: 5,
      ratings: [4, 4, 3, 4, 4],
      actual: 21 * 60 + 50,
      parts: [140, 500, 290, 270, 110],
      comment:
        "Shorter. The miss still sounded like an apology instead of a cause."
    },
    {
      days: 18,
      hour: 13,
      minute: 22,
      ratings: [4, 4, 4, 4, 4],
      actual: 20 * 60 + 48,
      parts: [130, 450, 240, 340, 88],
      comment: "The plan finally has a point. I got the ask out before the close."
    },
    {
      days: 16,
      hour: 21,
      minute: 10,
      ratings: [3, 4, 3, 4, 3],
      actual: 22 * 60 + 5,
      parts: [125, 430, 210, 410, 150],
      comment:
        "Tired evening run. Rushed the miss and stumbled on 'retention'. Put the example back and went long."
    },
    {
      days: 14,
      hour: 9,
      minute: 48,
      ratings: [4, 4, 4, 4, 5],
      actual: 21 * 60 + 15,
      parts: [125, 445, 245, 320, 140],
      comment:
        "Put the pause back before the plan. Timing is closer. The close is still soft."
    },
    {
      days: 11,
      hour: 16,
      minute: 5,
      ratings: [4, 5, 4, 3, 5],
      actual: 20 * 60 + 40,
      parts: [120, 430, 240, 330, 120],
      comment: "On time until the ask. I hedged the budget number and lost the room for a moment."
    },
    {
      days: 7,
      hour: 11,
      minute: 36,
      ratings: [5, 4, 5, 4, 5],
      actual: 20 * 60 + 18,
      parts: [118, 425, 238, 308, 129],
      comment: "First run that felt above the bar. Do not touch the opening."
    },
    {
      days: 4,
      hour: 18,
      minute: 12,
      ratings: [4, 4, 5, 5, 4],
      actual: 19 * 60 + 55,
      parts: [115, 410, 248, 295, 127],
      comment:
        "Clean until I blanked on the churn question. The card is there — use it."
    },
    {
      days: 2,
      hour: 8,
      minute: 55,
      ratings: [5, 5, 4, 5, 5],
      actual: 20 * 60 + 8,
      parts: [122, 422, 236, 304, 124],
      comment: "Locked. 20:08, and the close landed. This is the version I take on stage."
    }
  ];
  p.runs = rehearsals.map((r) => {
    const sum = r.parts.reduce((a, b) => a + b, 0);
    if (sum !== r.actual) throw new Error(`Demo rehearsal timing ${sum} != ${r.actual}`);
    if (r.parts.length !== names.length) throw new Error("Demo rehearsal is missing a section");
    return {
      id: uid(),
      mode: "test" as const,
      endedAt: at(live, r.days, r.hour, r.minute),
      plannedTotal: p.totalTime,
      actualTotal: r.actual,
      sections: names.map((name, i) => ({
        name,
        planned: planned[i] ?? 0,
        actual: r.parts[i] ?? 0
      })),
      ratings: demoRatings(r.ratings),
      comment: r.comment
    };
  });
  const liveParts = [118, 430, 236, 312, 130];
  const liveActual = 20 * 60 + 26;
  if (liveParts.reduce((a, b) => a + b, 0) !== liveActual) {
    throw new Error("Demo live timing does not add up");
  }
  const liveEnded = live.getTime();
  if (p.runs.some((r) => r.endedAt >= liveEnded)) {
    throw new Error("A demo rehearsal is not before the live session");
  }
  p.runs.unshift({
    id: uid(),
    mode: "live",
    endedAt: liveEnded,
    plannedTotal: p.totalTime,
    actualTotal: liveActual,
    sections: names.map((name, i) => ({
      name,
      planned: planned[i] ?? 0,
      actual: liveParts[i] ?? 0
    })),
    ratings: demoRatingsLive([5, 4, 5, 5, 5, 4, 5, 4]),
    comment:
      "Started on time. One budget question ran long, so I finished 26 seconds over. The room stayed with the plan."
  });
  p.sosNotes = [
    demoCard(
      "sos",
      "You Lost Your Train of Thought",
      "Back to the three numbers.",
      "Pipeline is up 18%, win rate is flat, cycle time is down 6 days."
    ),
    demoCard(
      "sos",
      "You Need a Few Seconds to Think",
      "Let me take that number again.",
      "I want the figure right before I say it."
    ),
    demoCard(
      "sos",
      "You Don't Have the Information",
      "I don't have the segment split here.",
      "I'll send the mid-market breakdown after the meeting."
    ),
    demoCard(
      "sos",
      "You're Running Out of Time",
      "I'll take the plan and the ask.",
      "Two bets, then the decision I need from you."
    ),
    demoCard(
      "sos",
      "Technical Issues",
      "The chart can wait.",
      "The three numbers are enough. I'll talk through them."
    ),
    demoCard(
      "sos",
      "Difficult or Unexpected Situation",
      "That's a fair challenge.",
      "Retention slipped. The cause is onboarding, and the plan starts there."
    ),
    demoCard(
      "clue",
      "Opening the Presentation",
      "Say the headline first.",
      "Pipeline is up. Retention slipped. Here is the agenda."
    ),
    demoCard(
      "clue",
      "Presenting Results",
      "Three numbers, then one story.",
      "Pipeline +18%. Win rate flat. Cycle time down 6 days. Northwind closed in 19 days."
    ),
    demoCard(
      "clue",
      "Moving Between Sections",
      "Bridge out of Results.",
      "Those are the wins. The number that did not move is retention."
    ),
    demoCard(
      "clue",
      "Discussing Challenges",
      "Name the cause.",
      "Mid-market churn is onboarding, not price. We waited too long for the first value."
    ),
    demoCard(
      "clue",
      "Looking Ahead",
      "The ask, in one line.",
      "Approve a 60-day onboarding fix, and stop the two campaigns that did not pay back."
    ),
    demoCard(
      "clue",
      "Closing the Presentation",
      "Land it and stop.",
      "Repeat the three numbers and the ask. Then invite one question."
    ),
    demoCard(
      "qna",
      "When You Know the Answer",
      "Why did pipeline grow?",
      "Outbound into the two segments that already close. Not more spend."
    ),
    demoCard(
      "qna",
      "When You Need a Moment to Think",
      "Give me a second on that cut.",
      "I want to be exact about which campaign we would stop."
    ),
    demoCard(
      "qna",
      "When You Don't Know the Answer",
      "I won't guess the region split.",
      "I'll check it and send it today."
    ),
    demoCard(
      "qna",
      "When the Question Is Challenging",
      "On the churn.",
      "We missed it for a quarter. The plan is the 60-day onboarding fix, not a discount."
    ),
    demoCard(
      "qna",
      "When You Want to Redirect",
      "Hold the tool question.",
      "The decision today is the plan, not the vendor."
    ),
    demoCard(
      "qna",
      "Closing an Answer",
      "Close the answer.",
      "That's the recommendation. Happy to go deeper after we take the decision."
    )
  ];
  return p;
}

/**
 * Remember the seeded sample so a later rename is treated as a real talk.
 * Once the key exists it is never rebuilt.
 */
function ensureUntouchedDemoIds(list: Presentation[]): void {
  if (demoIdsInitialized()) return;
  const ids = list
    .filter((p) => DEMO_NAMES.has(p.name) && p.createdAt === p.updatedAt)
    .map((p) => p.id);
  recordUntouchedDemos(ids);
}

function isUnedited(p: Presentation): boolean {
  return p.createdAt === p.updatedAt;
}

function factoryCards(): SosNote[] {
  return templateNotes();
}

/**
 * Bring factory samples up to the current demo.
 * Runs on every launch and after a cloud snapshot, so an old copy that
 * comes back from Supabase is corrected again. Edited talks are skipped.
 * The obsolete future sample is matched by its sections, rehearsals, and
 * cards, not by timestamps.
 */
function migrateDemoPresentations(list: Presentation[]): {
  list: Presentation[];
  changed: boolean;
} {
  let changed = false;
  const cards = factoryCards();
  const future = list.filter((p) => isFactoryFutureTalk(p, cards));
  for (const p of future) {
    forgetUntouchedDemo(p.id);
    addTombstone(p.id, p.updatedAt);
    changed = true;
  }
  const drop = new Set(future.map((p) => p.id));
  const kept = list.filter((p) => !drop.has(p.id));
  const next = kept.map((p) => {
    const oldSample = p.name === PAST_DEMO_NAME && isUnedited(p);
    const staleDemo =
      p.name === DEMO_NAME && isUnedited(p) && (p.demoRevision ?? 0) < DEMO_REVISION;
    if (!oldSample && !staleDemo) return p;
    const fresh = buildDemoTalk();
    fresh.id = p.id;
    fresh.createdAt = p.createdAt;
    fresh.updatedAt = Date.now();
    fresh.demoRevision = DEMO_REVISION;
    forgetUntouchedDemo(p.id);
    changed = true;
    return fresh;
  });
  return { list: next, changed };
}

function persistDemoMigration(list: Presentation[]): Presentation[] {
  const result = migrateDemoPresentations(list);
  if (!result.changed) return list;
  commitUserList(result.list);
  try {
    localStorage.setItem(DEMO_CONTENT_KEY, DEMO_CONTENT);
  } catch {
    /* the corrected list is already stored */
  }
  return loadPresentations();
}

/**
 * Seed once: a new device gets a single "Demo Talk".
 * Later releases never wipe the list. They only drop the untouched
 * future sample and refresh the untouched stock demo.
 */
export function loadPresentationsWithSeed(): Presentation[] {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(SEED_VERSION_KEY);
  } catch {
    /* storage unavailable */
  }
  if (stored !== SEED_VERSION) {
    const list = [buildDemoTalk()];
    savePresentations(list);
    recordUntouchedDemos(list.map((p) => p.id));
    try {
      localStorage.setItem(DEMO_CONTENT_KEY, DEMO_CONTENT);
      localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
    } catch {
      /* storage unavailable */
    }
    return list;
  }
  const list = loadPresentations();
  ensureUntouchedDemoIds(list);
  return persistDemoMigration(list);
}

