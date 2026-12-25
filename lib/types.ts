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
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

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
  sourceExcerpt?: string;
  savedAt: number;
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
