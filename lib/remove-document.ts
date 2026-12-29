import type { ShelfState } from "./merge-shelves";

export function removeDocumentFromShelf(state: ShelfState, documentId: string): ShelfState {
  const without = <T>(items: T[] | undefined, belongsToDocument: (item: T) => boolean) =>
    (items || []).filter(item => !belongsToDocument(item));
  const omitDocument = <T>(items: Record<string, T> | undefined) => {
    const result = { ...items };
    delete result[documentId];
    return result;
  };

  return {
    ...state,
    custom: without(state.custom, item => item.id === documentId),
    cards: without(state.cards, item => item.documentId === documentId),
    readingSessions: without(state.readingSessions, item => item.documentId === documentId),
    recallAttempts: without(state.recallAttempts, item => item.documentId === documentId),
    languageMoments: without(state.languageMoments, item => item.documentId === documentId),
    completedIds: without(state.completedIds, id => id === documentId),
    messagesByDoc: omitDocument(state.messagesByDoc),
    bookmarks: omitDocument(state.bookmarks),
    pageByDoc: omitDocument(state.pageByDoc),
    readingGoals: omitDocument(state.readingGoals),
    paperProgress: omitDocument(state.paperProgress),
    selectedId: state.selectedId === documentId ? "" : state.selectedId,
  };
}
