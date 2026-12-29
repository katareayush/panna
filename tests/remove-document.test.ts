import { test } from "node:test";
import { strict as assert } from "node:assert";
import { removeDocumentFromShelf } from "../lib/remove-document.ts";
import type { ShelfState } from "../lib/merge-shelves.ts";

test("removing a book clears all of its saved reader data", () => {
  const state: ShelfState = {
    custom: [{ id: "removed", title: "Removed", author: "", language: "English", source: "Text", text: "A" }, { id: "kept", title: "Kept", author: "", language: "English", source: "Text", text: "B" }],
    selectedId: "removed",
    cards: [{ id: "card", documentId: "removed", question: "Question", answer: "Answer", dueAt: 0, streak: 0 }],
    readingSessions: [{ documentId: "removed", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 1 }],
    recallAttempts: [{ documentId: "removed", bookmarkSavedAt: 1, answeredAt: 2, answer: "Memory" }],
    languageMoments: [{ id: "moment", documentId: "removed", page: 0, paragraph: 0, source: "word", translation: "translation", note: "", createdAt: 2 }],
    completedIds: ["removed", "kept"],
    messagesByDoc: { removed: [], kept: [] },
    bookmarks: { removed: { paragraph: 0, thought: "Thought", savedAt: 1 } },
    pageByDoc: { removed: 2, kept: 3 },
    readingGoals: { removed: 5 },
    paperProgress: { removed: 12, kept: 4 },
  };
  const result = removeDocumentFromShelf(state, "removed");
  assert.deepEqual(result.custom?.map(book => book.id), ["kept"]);
  assert.equal(result.selectedId, "");
  for (const key of ["cards", "readingSessions", "recallAttempts", "languageMoments"] as const) assert.deepEqual(result[key], []);
  assert.deepEqual(result.completedIds, ["kept"]);
  for (const key of ["messagesByDoc", "bookmarks", "pageByDoc", "readingGoals", "paperProgress"] as const) assert.equal(result[key]?.removed, undefined);
  assert.equal(result.pageByDoc?.kept, 3);
  assert.equal(result.paperProgress?.kept, 4);
  assert.equal(state.paperProgress?.removed, 12);
});
