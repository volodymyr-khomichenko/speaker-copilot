import type { Presentation, SosNote } from "./types";

/**
 * Factory "Demo · Future Talk" as it was seeded: four sections, 30 minutes,
 * and four rehearsals. Timestamps and the event day are ignored, because
 * sync and the old date refresh bumped those without a real edit.
 * A different name, a rewritten section, an extra run, or an edited card
 * is a user's talk and is kept.
 */
const FACTORY_FUTURE_NAME = "Demo · Future Talk";

const FACTORY_SECTIONS: Array<[string, number, number, string]> = [
  ["Opening & hook", 15, 270, "Why this talk matters. One-line agenda."],
  ["Core story", 55, 990, "Three key points. Big picture first, then the data."],
  ["Case study", 15, 270, "The example — key numbers are on a clue card."],
  ["Closing & CTA", 15, 270, "Two takeaways. Invite questions."]
];

const RATING_KEYS = [
  "English pronunciation",
  "Clarity of delivery",
  "Timing",
  "Confidence",
  "Structure & flow"
] as const;

const FACTORY_RUNS: Array<{
  ratings: [number, number, number, number, number];
  actual: number;
  comment: string;
}> = [
  {
    ratings: [4, 4, 4, 4, 4],
    actual: 30 * 60 + 40,
    comment: "Getting close. Tighten the case study."
  },
  {
    ratings: [4, 3, 4, 4, 4],
    actual: 31 * 60 + 20,
    comment: "Better flow. Watch the pace in the core story."
  },
  {
    ratings: [3, 3, 4, 3, 4],
    actual: 32 * 60 + 30,
    comment: "Opening works now. Middle still drifts."
  },
  {
    ratings: [3, 3, 3, 3, 3],
    actual: 34 * 60 + 10,
    comment: "First full run. Way over time on the core story."
  }
];

function noteKey(n: SosNote): string {
  return `${n.deck ?? ""}|${n.category ?? ""}|${n.title}|${n.text}`;
}

function sameCards(a: SosNote[] | undefined, b: SosNote[]): boolean {
  if (!a || a.length !== b.length) return false;
  return a.every((n, i) => noteKey(n) === noteKey(b[i]));
}

function sameRuns(p: Presentation): boolean {
  const runs = p.runs ?? [];
  if (runs.length !== FACTORY_RUNS.length) return false;
  const used = new Set<number>();
  for (const run of runs) {
    if (run.mode !== "test") return false;
    if (run.plannedTotal !== 30 * 60) return false;
    if (run.sections && run.sections.length > 0) return false;
    const ratings = RATING_KEYS.map((key) => run.ratings?.[key]);
    if (ratings.some((n) => typeof n !== "number")) return false;
    if (Object.keys(run.ratings ?? {}).length !== RATING_KEYS.length) return false;
    const index = FACTORY_RUNS.findIndex((factory, i) => {
      if (used.has(i)) return false;
      return (
        factory.comment === run.comment &&
        factory.actual === run.actualTotal &&
        factory.ratings.every((n, r) => n === ratings[r])
      );
    });
    if (index === -1) return false;
    used.add(index);
  }
  return used.size === FACTORY_RUNS.length;
}

export function isFactoryFutureTalk(p: Presentation, factoryCards: SosNote[]): boolean {
  if (p.name !== FACTORY_FUTURE_NAME) return false;
  if (p.totalTime !== 30 * 60) return false;
  if (p.sections.length !== FACTORY_SECTIONS.length) return false;
  const sectionsMatch = p.sections.every((section, i) => {
    const [name, percent, duration, notes] = FACTORY_SECTIONS[i];
    return (
      section.name === name &&
      section.percent === percent &&
      section.duration === duration &&
      section.notes === notes
    );
  });
  if (!sectionsMatch) return false;
  if (!sameRuns(p)) return false;
  return sameCards(p.sosNotes, factoryCards);
}
