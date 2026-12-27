import { test } from "node:test";
import { strict as assert } from "node:assert";
import { pilotReport } from "../lib/pilot-report.ts";

test("pilot report distinguishes opening a shelf from returning on another day", () => {
  const result = pilotReport([
    { custom: [], readingDays: ["2026-12-24", "2026-12-25"], readingDayVersion: 2, bookmarks: { a: { paragraph: 1, thought: "A thought", savedAt: 1 } } },
    { custom: [], readingDays: ["2026-12-25"], readingDayVersion: 2 },
    { custom: [] },
  ], new Date("2026-12-26T12:00:00Z"));
  assert.equal(result.funnel.shelves, 3);
  assert.equal(result.funnel.withTwoReadingDaysIn28d, 1);
  assert.equal(result.funnel.withSavedPlace, 1);
  assert.equal(result.reading.weeklyActiveReadingDaysPerUser, 1.5);
});
