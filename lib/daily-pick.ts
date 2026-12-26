import type { ReadingDocument, ReadingBookmark } from "./types";

export function dailyPick(documents: ReadingDocument[], interests: string, completedIds: string[], bookmarks: Record<string, ReadingBookmark>, dayKey: string): ReadingDocument | null {
  const choices = documents.filter(document => !completedIds.includes(document.id) && Boolean((document.pages?.join(" ") || document.text).trim()));
  if (!choices.length) return null;
  const terms = [...new Set(interests.toLocaleLowerCase().split(/[,;\n]+/).map(term => term.trim()).filter(term => term.length >= 2).slice(0, 8))];
  const dayNumber = Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / 86_400_000) || 0;
  return [...choices].sort((a, b) => {
    const score = (document: ReadingDocument) => {
      const heading = `${document.title} ${document.author}`.toLocaleLowerCase();
      const passage = (document.pages?.slice(0, 2).join(" ") || document.text).slice(0, 4000).toLocaleLowerCase();
      const match = terms.reduce((sum, term) => sum + (heading.includes(term) ? 5 : passage.includes(term) ? 2 : 0), 0);
      return match + (bookmarks[document.id] ? 1 : 0);
    };
    return score(b) - score(a) || ((dayNumber + choices.indexOf(a)) % choices.length) - ((dayNumber + choices.indexOf(b)) % choices.length);
  })[0];
}
