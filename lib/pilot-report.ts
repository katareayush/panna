import { verifiedReadingDays } from "./daily-reading.ts";
import { readingMetrics } from "./reading-metrics.ts";
import type { ShelfState } from "./merge-shelves";

export function pilotReport(shelves: (ShelfState & { customCount?: number })[], today = new Date()) {
  const windowStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 27)).toISOString().slice(0, 10);
  const active = shelves.filter(shelf => verifiedReadingDays(shelf.readingDays || [], shelf.readingSessions || [], shelf.readingDayVersion).some(day => day >= windowStart));
  return {
    reading: readingMetrics(shelves, today),
    funnel: {
      shelves: shelves.length,
      withImportedReading: shelves.filter(shelf => (shelf.customCount ?? shelf.custom?.length ?? 0) > 0).length,
      withSavedPlace: shelves.filter(shelf => Object.keys(shelf.bookmarks || {}).length > 0).length,
      withReadingSession: shelves.filter(shelf => (shelf.readingSessions || []).length > 0).length,
      withTwoReadingDaysIn28d: active.filter(shelf => verifiedReadingDays(shelf.readingDays || [], shelf.readingSessions || [], shelf.readingDayVersion).filter(day => day >= windowStart).length >= 2).length,
      withRecall: shelves.filter(shelf => (shelf.recallAttempts || []).length > 0).length,
      withReminderOptIn: shelves.filter(shelf => shelf.reminder?.enabled).length,
    },
  };
}
