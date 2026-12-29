import type { ReadingDocument, ReadingSession } from "./types";

export const readingMinutes = [5, 10, 15] as const;

export function segmentReadingText(text: string, maxWords = 180): string {
  return text.trim().split(/\n\s*\n/).flatMap(paragraph => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) return [paragraph.trim()];
    const segments: string[] = [];
    for (let start = 0; start < words.length;) {
      let end = Math.min(start + maxWords, words.length);
      if (end < words.length) {
        for (let index = end - 1; index >= start + Math.floor(maxWords * 0.65); index--) {
          if (/[.!?।]$/.test(words[index])) { end = index + 1; break; }
        }
      }
      segments.push(words.slice(start, end).join(" "));
      start = end;
    }
    return segments;
  }).filter(Boolean).join("\n\n");
}

export function readingPagesFromText(text: string, maxWords = 1800): string[] {
  const sections = segmentReadingText(text).split(/\n\s*\n/).filter(Boolean);
  const pages: string[] = [];
  let page: string[] = [];
  let words = 0;
  for (const section of sections) {
    const count = section.split(/\s+/).length;
    if (page.length && words + count > maxWords) {
      pages.push(page.join("\n\n"));
      page = [];
      words = 0;
    }
    page.push(section);
    words += count;
  }
  if (page.length) pages.push(page.join("\n\n"));
  return pages;
}

export function localReadingDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function qualifiesReadingDay(session: ReadingSession): boolean {
  const elapsed = session.endedAt - session.startedAt;
  const moved = session.endPage > session.startPage ||
    (session.endPage === session.startPage && session.endParagraph > session.startParagraph);
  return elapsed >= 60_000 || (elapsed >= 15_000 && moved);
}

export function verifiedReadingDays(days: string[], sessions: ReadingSession[], version?: number): string[] {
  const source = version === 2 ? days : sessions.filter(session => session && typeof session.startedAt === "number" && typeof session.endedAt === "number" && qualifiesReadingDay(session)).map(session => session.dayKey || localReadingDay(new Date(session.endedAt)));
  return [...new Set(source.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)))].sort().slice(-365);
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

export function daysSinceReading(days: string[], today: Date): number | null {
  const latest = days.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort().at(-1);
  if (!latest) return null;
  const [year, month, day] = latest.split("-").map(Number);
  const elapsed = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(year, month - 1, day);
  return Math.max(0, Math.round(elapsed / 86_400_000));
}

export function weeklyReadingReport(days: string[], sessions: ReadingSession[], today: Date) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const previousStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 13);
  const currentDays = days.filter(day => day >= localReadingDay(start) && day <= localReadingDay(today)).length;
  const previousDays = days.filter(day => day >= localReadingDay(previousStart) && day < localReadingDay(start)).length;
  const currentSessions = sessions.filter(session => session.endedAt >= start.getTime() && session.endedAt <= today.getTime() && qualifiesReadingDay(session));
  return { days: currentDays, previousDays, sessions: currentSessions.length, books: new Set(currentSessions.map(session => session.documentId)).size };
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
      if (/^\[\[panna-image-\d+\]\]$/.test(paragraphs[index].trim())) continue;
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

export function dailyReadingText(document: ReadingDocument, target: ReturnType<typeof dailyReadingTarget>): string {
  const pages = document.pages?.length ? document.pages : [document.text];
  const parts: string[] = [];
  for (let page = target.startPage; page <= target.endPage; page++) {
    const paragraphs = (pages[page] || "").split(/\n\s*\n/);
    const first = page === target.startPage ? target.startParagraph : 0;
    const last = page === target.endPage ? target.endParagraph : paragraphs.length - 1;
    parts.push(...paragraphs.slice(first, last + 1).filter(paragraph => paragraph && !/^\[\[panna-image-\d+\]\]$/.test(paragraph.trim())));
  }
  return parts.join("\n\n");
}

export function adjacentReadableParagraph(document: ReadingDocument, page: number, paragraph: number, offset: number): { page: number; paragraph: number } {
  const pages = document.pages?.length ? document.pages : [document.text];
  const positions = pages.flatMap((text, pageIndex) => text.split(/\n\s*\n/).flatMap((part, paragraphIndex) => part.trim() && !/^\[\[panna-image-\d+\]\]$/.test(part.trim()) ? [{ page: pageIndex, paragraph: paragraphIndex }] : []));
  if (!positions.length) return { page, paragraph };
  const exact = positions.findIndex(position => position.page === page && position.paragraph === paragraph);
  const following = positions.findIndex(position => position.page > page || position.page === page && position.paragraph > paragraph);
  const nearest = exact >= 0 ? exact : following >= 0 ? following : positions.length - 1;
  return positions[Math.max(0, Math.min(positions.length - 1, nearest + offset))];
}

export function audioChunks(text: string, limit = 2400): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";
  for (const word of words) {
    if (current && current.length + word.length + 1 > limit) {
      chunks.push(current);
      current = "";
    }
    if (word.length > limit) {
      for (let index = 0; index < word.length; index += limit) chunks.push(word.slice(index, index + limit));
      continue;
    }
    current += current ? ` ${word}` : word;
  }
  if (current) chunks.push(current);
  return chunks;
}
