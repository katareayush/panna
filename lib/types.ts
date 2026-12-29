export type ReadingDocument = {
  id: string;
  title: string;
  author: string;
  language: string;
  source: string;
  text: string;
  pages?: string[];
  pageCount?: number;
  originalType?: "pdf" | "image";
  kind?: "kindle" | "paper";
  locations?: string[];
  paperTotalPages?: number;
  chapters?: { title: string; startPage: number }[];
  epubImages?: { page: number; paragraph: number; path: string; alt: string }[];
};

export type LanguageMoment = {
  id: string;
  documentId: string;
  page: number;
  paragraph: number;
  source: string;
  translation: string;
  note: string;
  createdAt: number;
};

export type ReaderComfort = { fontSize: number; lineSpacing: number; width: "narrow" | "wide"; theme: "paper" | "light" | "dark"; font: "serif" | "sans" };
export type ReadingCue = { routine: string; minutes: number };

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ReadingReminder = {
  enabled: boolean;
  timeZone: string;
  hour: number | null;
};

export type ReviewCard = {
  id: string;
  documentId: string;
  page?: number;
  languageCode?: string;
  question: string;
  answer: string;
  dueAt: number;
  streak: number;
};

export type ReadingBookmark = {
  page?: number;
  externalLocation?: string;
  paragraph: number;
  thought: string;
  thoughtPage?: number;
  thoughtParagraph?: number;
  curiosity?: string;
  sourceExcerpt?: string;
  savedAt: number;
};

export type ReadingSession = {
  documentId: string;
  dayKey?: string;
  startedAt: number;
  endedAt: number;
  startPage: number;
  startParagraph: number;
  endPage: number;
  endParagraph: number;
  thought?: string;
  curiosity?: string;
  answeredQuestion?: string;
  questionAnswer?: string;
  sourceExcerpt?: string;
  practiceQuestion?: string;
  practiceAnswer?: string;
  practiceFeedback?: string;
};

export type RecallAttempt = {
  documentId: string;
  bookmarkSavedAt: number;
  answeredAt: number;
  answer: string;
  savedThought?: string;
  sourcePage?: number;
  sourceParagraph?: number;
  sourceExcerpt?: string;
  sourceLocation?: string;
  reflection?: string;
  reflectedAt?: number;
};
