import { test } from "node:test";
import { strict as assert } from "node:assert";
import { dailyPick } from "../lib/daily-pick.ts";

test("Daily pick prefers matching unfinished reading", () => {
  const docs = [
    { id: "a", title: "Gardens", author: "A", language: "English", source: "test", text: "Flowers grow." },
    { id: "b", title: "Space Science", author: "B", language: "English", source: "test", text: "Stars shine." },
  ];
  assert.equal(dailyPick(docs, "science", [], {}, "2026-12-26")?.id, "b");
  assert.equal(dailyPick(docs, "science", ["b"], {}, "2026-12-26")?.id, "a");
});
