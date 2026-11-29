import assert from "node:assert/strict";
import test from "node:test";
import type { Presentation, SosNote } from "./types.ts";
import { isFactoryFutureTalk } from "./factoryDemo.ts";

const cards: SosNote[] = [
  {
    id: "c1",
    title: "Let me rephrase that.",
    text: "I want to make sure I explain it clearly.",
    category: "You Lost Your Train of Thought",
    deck: "sos"
  }
];

function factory(overrides: Partial<Presentation> = {}): Presentation {
  const base: Presentation = {
    id: "future",
    name: "Demo · Future Talk",
    totalTime: 30 * 60,
    eventDate: "2026-12-20",
    testRunGoal: 15,
    testRunsDone: 4,
    readyTarget: 4,
    createdAt: 1,
    updatedAt: 9_000_000,
    sections: [
      {
        id: "s1",
        name: "Opening & hook",
        percent: 15,
        duration: 270,
        notes: "Why this talk matters. One-line agenda."
      },
      {
        id: "s2",
        name: "Core story",
        percent: 55,
        duration: 990,
        notes: "Three key points. Big picture first, then the data."
      },
      {
        id: "s3",
        name: "Case study",
        percent: 15,
        duration: 270,
        notes: "The example — key numbers are on a clue card."
      },
      {
        id: "s4",
        name: "Closing & CTA",
        percent: 15,
        duration: 270,
        notes: "Two takeaways. Invite questions."
      }
    ],
    sosNotes: cards,
    runs: [
      {
        id: "r1",
        mode: "test",
        endedAt: 100,
        plannedTotal: 1800,
        actualTotal: 1840,
        ratings: {
          "English pronunciation": 4,
          "Clarity of delivery": 4,
          Timing: 4,
          Confidence: 4,
          "Structure & flow": 4
        },
        comment: "Getting close. Tighten the case study."
      },
      {
        id: "r2",
        mode: "test",
        endedAt: 90,
        plannedTotal: 1800,
        actualTotal: 1880,
        ratings: {
          "English pronunciation": 4,
          "Clarity of delivery": 3,
          Timing: 4,
          Confidence: 4,
          "Structure & flow": 4
        },
        comment: "Better flow. Watch the pace in the core story."
      },
      {
        id: "r3",
        mode: "test",
        endedAt: 80,
        plannedTotal: 1800,
        actualTotal: 1950,
        ratings: {
          "English pronunciation": 3,
          "Clarity of delivery": 3,
          Timing: 4,
          Confidence: 3,
          "Structure & flow": 4
        },
        comment: "Opening works now. Middle still drifts."
      },
      {
        id: "r4",
        mode: "test",
        endedAt: 70,
        plannedTotal: 1800,
        actualTotal: 2050,
        ratings: {
          "English pronunciation": 3,
          "Clarity of delivery": 3,
          Timing: 3,
          Confidence: 3,
          "Structure & flow": 3
        },
        comment: "First full run. Way over time on the core story."
      }
    ]
  };
  return { ...base, ...overrides };
}

test("the factory future talk is recognized even when its dates were touched", () => {
  assert.equal(isFactoryFutureTalk(factory(), cards), true);
});

test("a rewritten section is a user edit and stays", () => {
  const talk = factory();
  talk.sections = talk.sections.map((s, i) =>
    i === 0 ? { ...s, notes: "My own opening." } : s
  );
  assert.equal(isFactoryFutureTalk(talk, cards), false);
});

test("an extra rehearsal is a user edit and stays", () => {
  const talk = factory();
  talk.runs = [
    ...(talk.runs ?? []),
    {
      id: "mine",
      mode: "test",
      endedAt: 200,
      plannedTotal: 1800,
      actualTotal: 1800,
      ratings: { Timing: 5 },
      comment: "My run."
    }
  ];
  assert.equal(isFactoryFutureTalk(talk, cards), false);
});

test("the same outline under another name stays", () => {
  assert.equal(isFactoryFutureTalk(factory({ name: "Q3 review" }), cards), false);
});

test("an edited rescue card stays", () => {
  assert.equal(
    isFactoryFutureTalk(factory(), [{ ...cards[0], text: "My line." }]),
    false
  );
});
