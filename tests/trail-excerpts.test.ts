import assert from "node:assert/strict";
import test from "node:test";
import { trailExcerpts } from "../lib/trail-excerpts.ts";

test("search excerpts stop at the reader's current page", () => {
  const result = trailExcerpts(["first", "second", "unread secret"], 1);
  assert.deepEqual(result.excerpts.map(item => item.text), ["first", "second"]);
  assert.equal(result.sampled, false);
});

test("long pages are split and coverage is labeled when sampling is required", () => {
  const result = trailExcerpts(["a".repeat(3400), "b".repeat(3400)], 1, 3);
  assert.equal(result.sampled, true);
  assert.deepEqual(result.excerpts.map(item => item.page), [1, 1, 2]);
  assert.ok(result.excerpts.every(item => item.text.length <= 1600));
});
