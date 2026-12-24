export type ReadingDocument = {
  id: string;
  title: string;
  author: string;
  language: string;
  source: string;
  text: string;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ReviewCard = {
  id: string;
  documentId: string;
  question: string;
  answer: string;
  dueAt: number;
  streak: number;
};
