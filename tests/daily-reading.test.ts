import { test } from "node:test";
import { strict as assert } from "node:assert";
import { adjacentReadableParagraph, audioChunks, dailyReadingTarget, dailyReadingText, daysSinceReading, qualifiesReadingDay, readingPagesFromText, readingStreak, segmentReadingText, verifiedReadingDays, weeklyReadingReport } from "../lib/daily-reading.ts";

test("a reading day requires a real session", () => {
  const base = { documentId: "book", startedAt: 100_000, endedAt: 100_000, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0 };
  assert.equal(qualifiesReadingDay(base), false);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 115_000, endParagraph: 1 }), true);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 160_000 }), true);
  assert.equal(qualifiesReadingDay({ ...base, endedAt: 110_000, endParagraph: 1 }), false);
});

test("legacy day markers are rebuilt from qualifying sessions", () => {
  const session = { documentId: "book", dayKey: "2026-12-25", startedAt: 100_000, endedAt: 170_000, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0 };
  assert.deepEqual(verifiedReadingDays(["2026-12-24", "2026-12-25"], [session]), ["2026-12-25"]);
  assert.deepEqual(verifiedReadingDays(["2026-12-24", "2026-12-25"], [session], 2), ["2026-12-24", "2026-12-25"]);
});

test("daily target continues from the current paragraph across pages", () => {
  const paragraph = "word ".repeat(100);
  const document = { id: "book", title: "Book", author: "", language: "English", source: "PDF", text: "", pages: [`${paragraph}\n\n${paragraph}`, `${paragraph}\n\n${paragraph}`] };
  assert.deepEqual(dailyReadingTarget(document, 0, 1, 1), { startPage: 0, startParagraph: 1, endPage: 1, endParagraph: 0, sections: 2, words: 200 });
  assert.equal(dailyReadingText(document, dailyReadingTarget(document, 0, 1, 1)).trim().split(/\s+/).length, 200);
});

test("long imported paragraphs become manageable sections", () => {
  const original = Array.from({ length: 420 }, (_, index) => `word${index}`).join(" ");
  const sections = segmentReadingText(original).split("\n\n");
  assert.ok(sections.length >= 3);
  assert.ok(sections.every(section => section.split(/\s+/).length <= 180));
  assert.equal(sections.join(" "), original);
  const pages = readingPagesFromText(original.repeat(12));
  assert.ok(pages.length > 1);
  assert.ok(pages.every(page => page.trim().split(/\s+/).length <= 1800));
});

test("audio chunks preserve the complete reading text within the speech limit", () => {
  const passage = Array.from({ length: 150 }, (_, index) => `word${index}`).join(" ");
  const chunks = audioChunks(passage, 60);
  assert.ok(chunks.every(chunk => chunk.length <= 60));
  assert.equal(chunks.join(" "), passage);
});

test("read-along skips EPUB illustrations between paragraphs", () => {
  const document = { id: "book", title: "Book", author: "", language: "English", source: "EPUB", text: "", pages: ["First paragraph.\n\n[[panna-image-0]]\n\nSecond paragraph.", "Third paragraph."] };
  assert.deepEqual(adjacentReadableParagraph(document, 0, 0, 1), { page: 0, paragraph: 2 });
  assert.deepEqual(adjacentReadableParagraph(document, 0, 2, -1), { page: 0, paragraph: 0 });
  assert.deepEqual(adjacentReadableParagraph(document, 0, 2, 1), { page: 1, paragraph: 0 });
  assert.equal(dailyReadingText(document, dailyReadingTarget(document, 0, 0, 1)), "First paragraph.\n\nSecond paragraph.\n\nThird paragraph.");
});

test("streak continues through yesterday without punishing a missed today", () => {
  const today = new Date(2026, 11, 26);
  assert.equal(readingStreak(["2026-12-24", "2026-12-25"], today), 2);
  assert.equal(readingStreak(["2026-12-24", "2026-12-26"], today), 1);
});

test("weekly report counts reading days separately from sessions", () => {
  const today = new Date(2026, 11, 26, 12);
  const session = { documentId: "book", startedAt: new Date(2026, 11, 25, 9).getTime(), endedAt: new Date(2026, 11, 25, 9, 2).getTime(), startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 1 };
  assert.deepEqual(weeklyReadingReport(["2026-12-18", "2026-12-25"], [session, { ...session, endedAt: session.endedAt + 1000 }], today), { days: 1, previousDays: 1, sessions: 2, books: 1 });
  assert.equal(daysSinceReading(["2026-12-23"], today), 3);
});
