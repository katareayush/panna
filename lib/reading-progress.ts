import type { ReadingBookmark } from "./types";

export function advanceAudioBookmark(previous: ReadingBookmark | undefined, page: number, paragraph: number, at: number): ReadingBookmark {
  const hasMemory = Boolean(previous?.thought?.trim() || previous?.curiosity?.trim());
  if (!hasMemory || !previous) return { page, paragraph, thought: "", savedAt: at };
  return {
    ...previous,
    page,
    paragraph,
    thoughtPage: previous.thoughtPage ?? previous.page ?? 0,
    thoughtParagraph: previous.thoughtParagraph ?? previous.paragraph,
  };
}
