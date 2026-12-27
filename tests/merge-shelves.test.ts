import { test } from "node:test";
import { strict as assert } from "node:assert";
import { hasReading, mergeShelves } from "../lib/merge-shelves.ts";

test("merges progress and remaps document and original-file collisions", () => {
  const account = { custom: [{ id: "same", title: "Account", author: "A", language: "English", source: "PDF", text: "A" }], cards: [], bookmarks: { same: { paragraph: 1, thought: "old", savedAt: 1 } }, readingDays: ["2026-12-24"], readingDayVersion: 2 };
  const guest = { custom: [{ id: "same", title: "Guest", author: "B", language: "Hindi", source: "PDF", text: "B" }], cards: [{ id: "card", documentId: "same", question: "Q", answer: "A", dueAt: 0, streak: 0 }], bookmarks: { same: { paragraph: 2, thought: "new", curiosity: "Who returns?", savedAt: 2 } }, readingGoals: { same: 10 }, recallAttempts: [{ documentId: "same", bookmarkSavedAt: 2, answeredAt: 3, answer: "I remember the rain.", reflection: "I see why the rain matters now.", reflectedAt: 4 }], readingSessions: [{ documentId: "same", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 2, curiosity: "Who returns?", practiceAnswer: "A child", practiceFeedback: "The child shared an idea." }], readingDays: ["2026-12-25"], readingDayVersion: 2 };
  const result = mergeShelves(account, guest, () => "new-id");
  assert.deepEqual(result.state.custom?.map(doc => doc.id), ["same", "new-id"]);
  assert.equal(result.state.cards?.[0].documentId, "new-id");
  assert.equal(result.state.bookmarks?.["new-id"].thought, "new");
  assert.equal(result.state.bookmarks?.["new-id"].curiosity, "Who returns?");
  assert.equal(result.state.readingSessions?.[0].documentId, "new-id");
  assert.equal(result.state.readingSessions?.[0].practiceFeedback, "The child shared an idea.");
  assert.equal(result.state.recallAttempts?.[0].documentId, "new-id");
  assert.equal(result.state.recallAttempts?.[0].reflection, "I see why the rain matters now.");
  assert.equal(result.state.readingGoals?.["new-id"], 10);
  assert.equal(result.fileId("same:page:1"), "new-id:page:1");
  assert.deepEqual(result.state.readingDays, ["2026-12-24", "2026-12-25"]);
  assert.equal(hasReading(guest), true);
});

test("a saved reading session is enough to identify a guest shelf", () => {
  assert.equal(hasReading({ readingSessions: [{ documentId: "sample", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 1 }] }), true);
});

test("merges a paper page and reader preferences with a remapped book", () => {
  const result = mergeShelves(
    { custom: [{ id: "same", title: "Account", author: "A", language: "English", source: "PDF", text: "A" }] },
    { custom: [{ id: "same", title: "Paper", author: "B", language: "English", source: "Paper", text: "", kind: "paper", paperTotalPages: 200 }], paperProgress: { same: 42 }, readingCue: { routine: "finish tea", minutes: 5 }, comfort: { fontSize: 1, lineSpacing: 2.1, width: "narrow", theme: "dark", font: "sans" } },
    () => "paper-id",
  );
  assert.equal(result.state.paperProgress?.["paper-id"], 42);
  assert.equal(result.state.readingCue?.routine, "finish tea");
  assert.equal(result.state.comfort?.theme, "dark");
});
