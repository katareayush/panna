import type { ReadingDocument, ReadingSession } from "./types";

export const readingMinutes = [5, 10, 15] as const;

export function localReadingDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function qualifiesReadingDay(session: ReadingSession): boolean {
  const elapsed = session.endedAt - session.startedAt;
  const moved = session.endPage > session.startPage ||
    (session.endPage === session.startPage && session.endParagraph > session.startParagraph);
  return elapsed >= 60_000 || (elapsed >= 15_000 && moved);
}

export function readingStreak(days: string[], today: Date): number {
  const saved = new Set(days);
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!saved.has(localReadingDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (saved.has(localReadingDay(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function dailyReadingTarget(document: ReadingDocument, page: number, paragraph: number, minutes: number) {
  const pages = document.pages?.length ? document.pages : [document.text];
  const startPage = Math.max(0, Math.min(page, pages.length - 1));
  const startParagraph = Math.max(0, paragraph);
  const wordTarget = Math.max(1, minutes) * 180;
  let words = 0;
  let endPage = startPage;
  let endParagraph = startParagraph;
  let sections = 0;
  for (let pageIndex = startPage; pageIndex < pages.length; pageIndex++) {
    const paragraphs = (pages[pageIndex] || "").split(/\n\s*\n/);
    for (let index = pageIndex === startPage ? startParagraph : 0; index < paragraphs.length; index++) {
      const count = paragraphs[index].trim().split(/\s+/).filter(Boolean).length;
      if (!count) continue;
      words += count;
      sections++;
      endPage = pageIndex;
      endParagraph = index;
      if (words >= wordTarget) return { startPage, startParagraph, endPage, endParagraph, sections, words };
    }
  }
  return { startPage, startParagraph, endPage, endParagraph, sections, words };
}
