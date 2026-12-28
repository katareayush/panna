import { test } from "node:test";
import { strict as assert } from "node:assert";
import { exportThreadMarkdown, relatedThreadEntries, threadEntries } from "../lib/reading-thread.ts";
import { mergeShelves } from "../lib/merge-shelves.ts";

test("a book thread keeps sessions, recall, and language moments tied to their source", () => {
  const entries = threadEntries(
    [{ documentId: "a", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 1, endParagraph: 3, thought: "The rainy shop became a meeting place.", sourceExcerpt: "The shop stayed open." }],
    [{ documentId: "a", bookmarkSavedAt: 2, answeredAt: 3, answer: "People shared stories.", savedThought: "The shop became a meeting place.", sourcePage: 1, sourceParagraph: 3, reflection: "I noticed the community." }],
    [{ id: "m", documentId: "b", page: 2, paragraph: 1, source: "The shop", translation: "दुकान", note: "A place to meet", createdAt: 4 }],
  );
  assert.deepEqual(entries.map(entry => entry.kind), ["language", "recall", "session"]);
  assert.equal(entries[2].page, 1);
  const markdown = exportThreadMarkdown({ id: "a", title: "Rain", author: "Z", language: "English", source: "EPUB", text: "" }, entries);
  assert.match(markdown, /People shared stories/);
  assert.doesNotMatch(markdown, /दुकान/);
});

test("related ideas can cross books without claiming semantic matches", () => {
  const entries = threadEntries([
    { documentId: "a", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0, thought: "The rainy shop gathered neighbors." },
    { documentId: "b", startedAt: 3, endedAt: 4, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0, thought: "Neighbors gathered at the library." },
  ], [], []);
  const related = relatedThreadEntries(entries[1], entries);
  assert.equal(related[0].entry.documentId, "b");
  assert.deepEqual(related[0].shared, ["neighbors", "gathered"]);
});

test("account merge remaps language moments with their book", () => {
  const merged = mergeShelves(
    { custom: [{ id: "same", title: "A", author: "", language: "English", source: "PDF", text: "A" }] },
    { custom: [{ id: "same", title: "B", author: "", language: "Hindi", source: "PDF", text: "B" }], languageMoments: [{ id: "moment", documentId: "same", page: 0, paragraph: 0, source: "rain", translation: "बारिश", note: "", createdAt: 1 }] },
    () => "new-book",
  );
  assert.equal(merged.state.languageMoments?.[0].documentId, "new-book");
});
