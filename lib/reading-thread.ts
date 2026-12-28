import type { LanguageMoment, ReadingDocument, ReadingSession, RecallAttempt } from "./types";

export type ThreadEntry = {
  id: string;
  documentId: string;
  at: number;
  page: number;
  paragraph: number;
  kind: "session" | "recall" | "language";
  thought?: string;
  question?: string;
  answer?: string;
  reflection?: string;
  source?: string;
  translation?: string;
  note?: string;
};

export function threadEntries(sessions: ReadingSession[], recalls: RecallAttempt[], moments: LanguageMoment[]): ThreadEntry[] {
  return [
    ...sessions.filter(session => Boolean(session.thought?.trim() || session.curiosity?.trim() || session.answeredQuestion?.trim() || session.questionAnswer?.trim() || session.practiceAnswer?.trim() || session.practiceFeedback?.trim())).map(session => ({ id: `session:${session.documentId}:${session.endedAt}`, documentId: session.documentId, at: session.endedAt, page: session.endPage, paragraph: session.endParagraph, kind: "session" as const, thought: session.thought, question: session.curiosity || session.answeredQuestion, answer: session.questionAnswer || session.practiceAnswer, reflection: session.practiceFeedback, source: session.sourceExcerpt })),
    ...recalls.map(recall => ({ id: `recall:${recall.documentId}:${recall.answeredAt}`, documentId: recall.documentId, at: recall.answeredAt, page: recall.sourcePage || 0, paragraph: recall.sourceParagraph || 0, kind: "recall" as const, thought: recall.savedThought, answer: recall.answer, reflection: recall.reflection, source: recall.sourceExcerpt })),
    ...moments.map(moment => ({ id: `language:${moment.id}`, documentId: moment.documentId, at: moment.createdAt, page: moment.page, paragraph: moment.paragraph, kind: "language" as const, source: moment.source, translation: moment.translation, note: moment.note })),
  ].sort((a, b) => b.at - a.at);
}

const common = new Set(["about", "after", "again", "before", "could", "every", "first", "found", "from", "their", "there", "these", "thing", "those", "through", "where", "which", "while", "would"]);

function terms(entry: ThreadEntry): Set<string> {
  const readerWords = [entry.thought, entry.question, entry.answer, entry.reflection, entry.note].filter(Boolean).join(" ").trim();
  const text = (readerWords || entry.source || "").toLowerCase();
  return new Set((text.match(/[\p{L}\p{N}]{4,}/gu) || []).filter(word => !common.has(word)));
}

export function relatedThreadEntries(anchor: ThreadEntry, candidates: ThreadEntry[], limit = 4): Array<{ entry: ThreadEntry; shared: string[] }> {
  const words = terms(anchor);
  return candidates.filter(entry => entry.id !== anchor.id).map(entry => ({ entry, shared: [...terms(entry)].filter(word => words.has(word)) })).filter(item => item.shared.length > 0).sort((a, b) => b.shared.length - a.shared.length || b.entry.at - a.entry.at).slice(0, limit);
}

export function exportThreadMarkdown(document: ReadingDocument, entries: ThreadEntry[]): string {
  const lines = [`# ${document.title}`, "", `Author: ${document.author}`, ""];
  for (const entry of entries.filter(item => item.documentId === document.id).sort((a, b) => a.at - b.at)) {
    lines.push(`## ${new Date(entry.at).toISOString().slice(0, 10)} · ${entry.kind} · ${document.kind === "paper" ? `page ${entry.page}` : `section ${entry.page + 1}, paragraph ${entry.paragraph + 1}`}`, "");
    if (entry.source) lines.push(`> ${entry.source.replace(/\n/g, "\n> ")}`, "");
    for (const [label, value] of [["Thought", entry.thought], ["Question", entry.question], ["Recall", entry.answer], ["Reflection", entry.reflection], ["Translation", entry.translation], ["Language note", entry.note]]) if (value) lines.push(`**${label}:** ${value}`, "");
  }
  return lines.join("\n").trim() + "\n";
}
