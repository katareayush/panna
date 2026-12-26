import { verifiedReadingDays } from "./daily-reading.ts";
import type { ShelfState } from "./merge-shelves";

export function readingMetrics(shelves: ShelfState[], today = new Date()) {
  const dayKey = (offset: number) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset)).toISOString().slice(0, 10);
  const weekStart = dayKey(-6);
  const cohortStart = dayKey(-27);
  let readers28d = 0;
  let readers7d = 0;
  let activeReadingDays = 0;
  for (const shelf of shelves) {
    const days = verifiedReadingDays(shelf.readingDays || [], shelf.readingSessions || [], shelf.readingDayVersion);
    if (days.some(day => day >= cohortStart && day <= dayKey(0))) readers28d++;
    const weekDays = days.filter(day => day >= weekStart && day <= dayKey(0)).length;
    if (weekDays) readers7d++;
    activeReadingDays += weekDays;
  }
  return {
    period: { start: weekStart, end: dayKey(0) },
    cohort: { start: cohortStart, end: dayKey(0), definition: "Readers with at least one qualifying reading day in the trailing 28 days" },
    readers28d, readers7d, activeReadingDays,
    weeklyActiveReadingDaysPerUser: readers28d ? Number((activeReadingDays / readers28d).toFixed(2)) : 0,
    weeklyActiveReadingDaysPerWeeklyReader: readers7d ? Number((activeReadingDays / readers7d).toFixed(2)) : 0,
  };
}
