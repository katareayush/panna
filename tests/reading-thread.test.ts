import { test } from "node:test";
import { strict as assert } from "node:assert";
import { exportThreadMarkdown, relatedThreadEntries, threadEntries } from "../lib/reading-thread.ts";
import { mergeShelves } from "../lib/merge-shelves.ts";
import { advanceAudioBookmark } from "../lib/reading-progress.ts";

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

test("audio advances the place without moving or erasing a saved thought", () => {
  const prior = { page: 0, paragraph: 1, thought: "A question worth keeping", curiosity: "What happens next?", sourceExcerpt: "The first page", savedAt: 100 };
  const advanced = advanceAudioBookmark(prior, 2, 3, 200);
  assert.equal(advanced.page, 2);
  assert.equal(advanced.paragraph, 3);
  assert.equal(advanced.thoughtPage, 0);
  assert.equal(advanced.thoughtParagraph, 1);
  assert.equal(advanced.thought, prior.thought);
  assert.equal(advanced.curiosity, prior.curiosity);
  assert.equal(advanced.savedAt, 100);
  assert.deepEqual(advanceAudioBookmark(undefined, 2, 3, 200), { page: 2, paragraph: 3, thought: "", savedAt: 200 });
});

test("the idea thread skips progress-only audio sessions", () => {
  const entries = threadEntries([
    { documentId: "a", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 1 },
    { documentId: "a", startedAt: 3, endedAt: 4, startPage: 0, startParagraph: 1, endPage: 0, endParagraph: 2, thought: "This stayed with me" },
  ], [], []);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].thought, "This stayed with me");
});

test("related ideas use the reader's notes before passage text", () => {
  const entries = threadEntries([
    { documentId: "a", startedAt: 1, endedAt: 2, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0, thought: "Patience changes the conversation", sourceExcerpt: "The bookstore was crowded" },
    { documentId: "b", startedAt: 3, endedAt: 4, startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 0, thought: "A quiet library", sourceExcerpt: "The bookstore was crowded" },
  ], [], []);
  assert.deepEqual(relatedThreadEntries(entries[0], entries), []);
});
