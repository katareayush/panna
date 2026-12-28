import { randomUUID } from "node:crypto";
import { verifiedReadingDays } from "./daily-reading.ts";
import type { ChatMessage, LanguageMoment, ReaderComfort, ReadingCue, ReadingBookmark, ReadingDocument, ReadingReminder, ReadingSession, RecallAttempt, ReviewCard } from "./types";

export type ShelfState = {
  custom?: ReadingDocument[];
  selectedId?: string;
  cards?: ReviewCard[];
  messagesByDoc?: Record<string, ChatMessage[]>;
  completedIds?: string[];
  bookmarks?: Record<string, ReadingBookmark>;
  readingDays?: string[];
  readingDayVersion?: number;
  readingSessions?: ReadingSession[];
  pageByDoc?: Record<string, number>;
  readingGoals?: Record<string, number>;
  reminder?: ReadingReminder;
  habitObstacle?: string;
  recallAttempts?: RecallAttempt[];
  uiLanguage?: string;
  interests?: string;
  readingCue?: ReadingCue;
  comfort?: ReaderComfort;
  paperProgress?: Record<string, number>;
  languageMoments?: LanguageMoment[];
  audioSpeed?: number;
};

export class ShelfMergeError extends Error {
  readonly code: "books_limit" | "cards_limit";
  constructor(code: "books_limit" | "cards_limit", message: string) { super(message); this.code = code; }
}

export function hasReading(state: ShelfState) {
  return Boolean(state.custom?.length || state.cards?.length || state.recallAttempts?.length || state.readingSessions?.length || state.languageMoments?.length || Object.keys(state.readingGoals || {}).length || Object.keys(state.bookmarks || {}).length || state.completedIds?.length || state.readingDays?.length || Object.keys(state.messagesByDoc || {}).length || Object.keys(state.pageByDoc || {}).length || Object.keys(state.paperProgress || {}).length || state.reminder?.enabled || state.readingCue?.routine);
}

export function mergeShelves(account: ShelfState, guest: ShelfState, newId: () => string = randomUUID) {
  const accountDocs = account.custom || [];
  const guestDocs = guest.custom || [];
  const takenDocIds = new Set(accountDocs.map(doc => doc.id));
  const remapped = new Map<string, string>();
  const incomingDocs = guestDocs.map(doc => {
    if (!takenDocIds.has(doc.id)) { takenDocIds.add(doc.id); return doc; }
    let id = newId();
    while (takenDocIds.has(id)) id = newId();
    takenDocIds.add(id);
    remapped.set(doc.id, id);
    return { ...doc, id };
  });
  if (accountDocs.length + incomingDocs.length > 60) throw new ShelfMergeError("books_limit", "The two shelves contain more than 60 books. Remove a book before merging.");

  const docId = (id: string) => remapped.get(id) || id;
  const accountCards = account.cards || [];
  const takenCardIds = new Set(accountCards.map(card => card.id));
  const incomingCards = (guest.cards || []).map(card => {
    let id = card.id;
    if (takenCardIds.has(id)) { id = newId(); while (takenCardIds.has(id)) id = newId(); }
    takenCardIds.add(id);
    return { ...card, id, documentId: docId(card.documentId) };
  });
  if (accountCards.length + incomingCards.length > 60) throw new ShelfMergeError("cards_limit", "The two shelves contain more than 60 cards. Review or remove cards before merging.");

  const messagesByDoc = { ...account.messagesByDoc };
  for (const [id, messages] of Object.entries(guest.messagesByDoc || {})) {
    const target = docId(id);
    messagesByDoc[target] = [...(messagesByDoc[target] || []), ...messages];
  }
  const bookmarks = { ...account.bookmarks };
  for (const [id, bookmark] of Object.entries(guest.bookmarks || {})) {
    const target = docId(id);
    if (!bookmarks[target] || bookmark.savedAt > bookmarks[target].savedAt) bookmarks[target] = bookmark;
  }
  const pageByDoc = { ...Object.fromEntries(Object.entries(guest.pageByDoc || {}).map(([id, page]) => [docId(id), page])), ...account.pageByDoc };
  const readingGoals = { ...Object.fromEntries(Object.entries(guest.readingGoals || {}).map(([id, minutes]) => [docId(id), minutes])), ...account.readingGoals };
  const state: ShelfState = {
    custom: [...accountDocs, ...incomingDocs],
    selectedId: account.selectedId || docId(guest.selectedId || ""),
    cards: [...accountCards, ...incomingCards],
    messagesByDoc,
    completedIds: [...new Set([...(account.completedIds || []), ...(guest.completedIds || []).map(docId)])],
    bookmarks,
    readingDays: [...new Set([...verifiedReadingDays(account.readingDays || [], account.readingSessions || [], account.readingDayVersion), ...verifiedReadingDays(guest.readingDays || [], guest.readingSessions || [], guest.readingDayVersion)])].sort().slice(-365),
    readingDayVersion: 2,
    readingSessions: [...(account.readingSessions || []), ...(guest.readingSessions || []).map(session => ({ ...session, documentId: docId(session.documentId) }))].sort((a, b) => a.endedAt - b.endedAt).slice(-240),
    pageByDoc,
    readingGoals,
    reminder: account.reminder || guest.reminder,
    habitObstacle: account.habitObstacle || guest.habitObstacle,
    recallAttempts: [...(account.recallAttempts || []), ...(guest.recallAttempts || []).map(attempt => ({ ...attempt, documentId: docId(attempt.documentId) }))].sort((a, b) => a.answeredAt - b.answeredAt).slice(-120),
    uiLanguage: account.uiLanguage || guest.uiLanguage,
    interests: account.interests || guest.interests,
    readingCue: account.readingCue?.routine ? account.readingCue : guest.readingCue,
    comfort: account.comfort || guest.comfort,
    paperProgress: { ...Object.fromEntries(Object.entries(guest.paperProgress || {}).map(([id, page]) => [docId(id), page])), ...account.paperProgress },
    languageMoments: [...(account.languageMoments || []), ...(guest.languageMoments || []).map(moment => ({ ...moment, documentId: docId(moment.documentId) }))].slice(-240),
    audioSpeed: account.audioSpeed || guest.audioSpeed,
  };
  return { state, fileId: (id: string) => {
    const [base, ...suffix] = id.split(":");
    return [docId(base), ...suffix].join(":");
  } };
}
