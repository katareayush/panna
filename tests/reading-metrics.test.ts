import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readingMetrics } from "../lib/reading-metrics.ts";

test("WARD divides qualifying days by the trailing 28-day reader cohort", () => {
  const result = readingMetrics([
    { readingDays: ["2026-12-24", "2026-12-25"], readingDayVersion: 2 },
    { readingDays: ["2026-12-10"], readingDayVersion: 2 },
    { readingDays: ["2026-10-01"], readingDayVersion: 2 },
  ], new Date("2026-12-26T12:00:00Z"));
  assert.equal(result.readers28d, 2);
  assert.equal(result.readers7d, 1);
  assert.equal(result.activeReadingDays, 2);
  assert.equal(result.weeklyActiveReadingDaysPerUser, 1);
});
