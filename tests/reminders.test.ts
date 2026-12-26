import { test } from "node:test";
import { strict as assert } from "node:assert";
import { reminderDay, suggestedReminderHour } from "../lib/reminders.ts";

test("reminder follows reading time and skips a day already read", () => {
  const session = { documentId: "book", startedAt: Date.parse("2026-12-24T19:00:00Z"), endedAt: Date.parse("2026-12-24T19:02:00Z"), startPage: 0, startParagraph: 0, endPage: 0, endParagraph: 1 };
  assert.equal(suggestedReminderHour([session], "UTC"), 19);
  const preference = { enabled: true, timeZone: "UTC", hour: null };
  const now = new Date("2026-12-26T19:10:00Z");
  assert.equal(reminderDay(preference, [], [session], now), "2026-12-26");
  assert.equal(reminderDay(preference, ["2026-12-26"], [session], now), null);
  assert.equal(reminderDay({ ...preference, enabled: false }, [], [session], now), null);
});
