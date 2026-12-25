export type TrailExcerpt = { page: number; text: string };

export function trailExcerpts(pages: string[], reachedPage: number, maxExcerpts = 120): { excerpts: TrailExcerpt[]; sampled: boolean } {
  const all: TrailExcerpt[] = [];
  pages.slice(0, reachedPage + 1).forEach((text, index) => {
    const clean = text.trim();
    for (let offset = 0; offset < clean.length; offset += 1600) {
      const part = clean.slice(offset, offset + 1600).trim();
      if (part) all.push({ page: index + 1, text: part });
    }
  });
  if (all.length <= maxExcerpts) return { excerpts: all, sampled: false };
  const indexes = Array.from({ length: maxExcerpts }, (_, index) => Math.floor(index * (all.length - 1) / (maxExcerpts - 1)));
  return { excerpts: indexes.map(index => all[index]), sampled: true };
}
