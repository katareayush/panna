import type { ReadingReminder, ReadingSession } from "./types";
import { qualifiesReadingDay } from "./daily-reading.ts";

function localParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const part = (name: string) => parts.find(item => item.type === name)?.value || "";
  return { day: `${part("year")}-${part("month")}-${part("day")}`, hour: Number(part("hour")) };
}

export function suggestedReminderHour(sessions: ReadingSession[], timeZone: string): number {
  try {
    const hours = sessions.filter(qualifiesReadingDay).slice(-14).map(session => localParts(new Date(session.startedAt), timeZone).hour);
    if (!hours.length) return 19;
    const counts = new Map<number, number>();
    for (const hour of hours) counts.set(hour, (counts.get(hour) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  } catch { return 19; }
}

export function reminderDay(preference: ReadingReminder | undefined, readingDays: string[], sessions: ReadingSession[], now: Date): string | null {
  if (!preference?.enabled || !Number.isInteger(preference.hour) && preference.hour !== null) return null;
  try {
    const local = localParts(now, preference.timeZone);
    const hour = preference.hour ?? suggestedReminderHour(sessions, preference.timeZone);
    return hour >= 0 && hour <= 23 && local.hour === hour && !readingDays.includes(local.day) ? local.day : null;
  } catch { return null; }
}
