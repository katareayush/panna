export const feedbackCategories = ["worked", "stuck", "idea"] as const;
export const feedbackStages = ["getting_started", "daily", "reading", "returning", "reminder", "offline", "other"] as const;

export function parsePilotFeedback(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const value = input as Record<string, unknown>;
  if (!feedbackCategories.includes(value.category as typeof feedbackCategories[number])) return null;
  if (!feedbackStages.includes(value.stage as typeof feedbackStages[number])) return null;
  if (typeof value.note !== "string") return null;
  const note = value.note.trim();
  if (note.length < 5 || note.length > 1000) return null;
  return { category: value.category as typeof feedbackCategories[number], stage: value.stage as typeof feedbackStages[number], note, contactAllowed: value.contactAllowed === true };
}
