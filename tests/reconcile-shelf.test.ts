import { test } from "node:test";
import { strict as assert } from "node:assert";
import { reconcileShelf } from "../lib/reconcile-shelf.ts";

test("reconnect keeps both remote and offline reading days and the latest place", () => {
  const result = reconcileShelf(
    { readingDays: ["2026-12-24"], readingDayVersion: 2, bookmarks: { a: { savedAt: 2, paragraph: 1, thought: "remote" } } },
    { readingDays: ["2026-12-25"], readingDayVersion: 2, bookmarks: { a: { savedAt: 3, paragraph: 2, thought: "offline" } } },
  );
  assert.deepEqual(result.readingDays, ["2026-12-24", "2026-12-25"]);
  assert.equal(result.bookmarks?.a.thought, "offline");
});
