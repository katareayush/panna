import { verifiedReadingDays } from "./daily-reading.ts";
import type { ShelfState } from "./merge-shelves";

export function reconcileShelf(remote: ShelfState, local: ShelfState): ShelfState {
  const bookmarks = { ...remote.bookmarks };
  for (const [id, place] of Object.entries(local.bookmarks || {})) {
    if (!bookmarks[id] || place.savedAt >= bookmarks[id].savedAt) bookmarks[id] = place;
  }
  const sessions = new Map<string, NonNullable<ShelfState["readingSessions"]>[number]>();
  for (const session of [...(remote.readingSessions || []), ...(local.readingSessions || [])]) {
    sessions.set(`${session.documentId}:${session.startedAt}:${session.endedAt}`, session);
  }
  const attempts = new Map<string, NonNullable<ShelfState["recallAttempts"]>[number]>();
  for (const attempt of [...(remote.recallAttempts || []), ...(local.recallAttempts || [])]) {
    attempts.set(`${attempt.documentId}:${attempt.bookmarkSavedAt}:${attempt.answeredAt}`, attempt);
  }
  const moments = new Map([...(remote.languageMoments || []), ...(local.languageMoments || [])].map(moment => [moment.id, moment]));
  return {
    ...remote, ...local,
    custom: [...new Map([...(remote.custom || []), ...(local.custom || [])].map(doc => [doc.id, doc])).values()].slice(0, 60),
    cards: [...new Map([...(remote.cards || []), ...(local.cards || [])].map(card => [card.id, card])).values()].slice(0, 60),
    messagesByDoc: { ...remote.messagesByDoc, ...local.messagesByDoc },
    completedIds: [...new Set([...(remote.completedIds || []), ...(local.completedIds || [])])],
    bookmarks,
    readingSessions: [...sessions.values()].sort((a, b) => a.endedAt - b.endedAt).slice(-240),
    readingDays: [...new Set([...verifiedReadingDays(remote.readingDays || [], remote.readingSessions || [], remote.readingDayVersion), ...verifiedReadingDays(local.readingDays || [], local.readingSessions || [], local.readingDayVersion)])].sort().slice(-365),
    readingDayVersion: 2,
    recallAttempts: [...attempts.values()].sort((a, b) => a.answeredAt - b.answeredAt).slice(-120),
    pageByDoc: { ...remote.pageByDoc, ...local.pageByDoc },
    readingGoals: { ...remote.readingGoals, ...local.readingGoals },
    interests: local.interests || remote.interests,
    readingCue: local.readingCue?.routine ? local.readingCue : remote.readingCue,
    comfort: local.comfort || remote.comfort,
    paperProgress: { ...remote.paperProgress, ...local.paperProgress },
    languageMoments: [...moments.values()].sort((a, b) => a.createdAt - b.createdAt).slice(-240),
    audioSpeed: local.audioSpeed || remote.audioSpeed,
  };
}
