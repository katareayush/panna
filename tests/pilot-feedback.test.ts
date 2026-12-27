import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parsePilotFeedback } from "../lib/pilot-feedback.ts";

test("accepts a specific pilot report and explicit contact choice", () => {
  assert.deepEqual(parsePilotFeedback({ category: "stuck", stage: "returning", note: "  I could not find my place.  ", contactAllowed: true }), { category: "stuck", stage: "returning", note: "I could not find my place.", contactAllowed: true });
});

test("rejects invalid or oversized pilot reports", () => {
  assert.equal(parsePilotFeedback({ category: "error", stage: "daily", note: "Too short" }), null);
  assert.equal(parsePilotFeedback({ category: "idea", stage: "daily", note: "x".repeat(1001) }), null);
  assert.equal(parsePilotFeedback({ category: "idea", stage: "daily", note: "good", contactAllowed: true }), null);
});
