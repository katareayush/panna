import { test } from "node:test";
import { strict as assert } from "node:assert";
import { dailyReadingTarget, qualifiesReadingDay, readingStreak } from "../lib/daily-reading.ts";

test("a reading day requires a real session", () => {
  const base = { documentId: "book", startedAt: 100_000, endedAt: 100_000, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0 };
  assert.equal(qualifiesReadingDay(base), false);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 115_000, endParagraph: 1 }), true);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 160_000 }), true);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 110_000, endParagraph: 1 }), false);
});

test("daily target continues from the current paragraph across pages", () => {
  const paragraph = "word ".repeat(100);
  const document = { id: "book", title: "Book", author: "", language: "English", source: "PDF", text: "", pages: [`${paragraph}\n\n${paragraph}`, `${paragraph}\n\n${paragraph}`] };
  assert.deepEqual(dailyReadingTarget(document, 0, 1, 1), { startPage: 0, startParagraph: 1, endPage: 1, endParagraph: 0, sections: 2, words: 200 });
});

test("streak continues through yesterday without punishing a missed today", () => {
  const today = new Date(2026, 11, 26);
  assert.equal(readingStreak(["2026-12-24", "2026-12-25"], today), 2);
  assert.equal(readingStreak(["2026-12-24", "2026-12-26"], today), 1);
});
