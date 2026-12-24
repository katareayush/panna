import test from "node:test";
import assert from "node:assert/strict";
import { signJob, readJob } from "../lib/import-token.js";

test("document job tokens cannot be changed", () => {
  process.env.PANNA_JOB_SECRET = "test-secret-for-import-signatures";
  const token = signJob("job-12345678");
  assert.equal(readJob(token), "job-12345678");
  assert.equal(readJob(token.slice(0, -2) + "ab"), null);
  assert.equal(readJob("not-a-token"), null);
});
