import assert from "node:assert/strict";
import test from "node:test";
import { allReachedExcerpts, bestExcerpts, cosineSimilarity } from "../lib/semantic-search.ts";

test("semantic search includes every reached chunk without exposing unread pages", () => {
  const excerpts = allReachedExcerpts(["a".repeat(3400), "b".repeat(3400), "unread"], 1);
  assert.equal(excerpts.length, 6);
  assert.deepEqual(excerpts.map(item => item.page), [1, 1, 1, 2, 2, 2]);
  assert.ok(excerpts.every(item => item.text.length <= 1600 && !item.text.includes("unread")));
});

test("semantic ranking chooses the closest passage from the complete set", () => {
  const excerpts = [{ page: 1, text: "first" }, { page: 2, text: "middle" }, { page: 3, text: "last" }];
  assert.deepEqual(bestExcerpts([1, 0], excerpts, [[0, 1], [0.7, 0.7], [1, 0]], 2).map(item => item.page), [3, 2]);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1], [1, 2]), -1);
});
