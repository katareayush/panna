import assert from "node:assert/strict";
import { test } from "node:test";
import { sameOrigin } from "../lib/request-origin.ts";

test("accepts the configured HTTPS origin behind an HTTP reverse proxy", () => {
  const before = process.env.PANNA_PUBLIC_ORIGIN;
  process.env.PANNA_PUBLIC_ORIGIN = "https://panna.katareayush.com";
  try {
    const request = (origin: string) => new Request("http://127.0.0.1:3000/api/library", { headers: { origin } });
    assert.equal(sameOrigin(request("https://panna.katareayush.com")), true);
    assert.equal(sameOrigin(request("https://other.example")), false);
  } finally {
    if (before === undefined) delete process.env.PANNA_PUBLIC_ORIGIN;
    else process.env.PANNA_PUBLIC_ORIGIN = before;
  }
});
