import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clientAddress, rateLimitSubject } from "../lib/api-rate-limit.ts";

test("rate limits use the proxy's client address, not a spoofed forwarded address", () => {
  const request = new Request("https://panna.example/api/cards", { headers: { "x-real-ip": "203.0.113.8", "x-forwarded-for": "198.51.100.5, 203.0.113.8" } });
  const other = new Request("https://panna.example/api/cards", { headers: { "x-forwarded-for": "198.51.100.5, 203.0.113.9" } });
  assert.equal(clientAddress(request), "203.0.113.8");
  assert.equal(clientAddress(other), "203.0.113.9");
  assert.notEqual(rateLimitSubject(request, "test-secret"), rateLimitSubject(other, "test-secret"));
  assert.ok(!rateLimitSubject(request, "test-secret").includes("203.0.113.8"));
});
