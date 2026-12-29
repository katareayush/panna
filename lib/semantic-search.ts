export type SearchExcerpt = { page: number; text: string };

export function allReachedExcerpts(pages: string[], reachedPage: number): SearchExcerpt[] {
  const excerpts: SearchExcerpt[] = [];
  pages.slice(0, Math.max(0, reachedPage + 1)).forEach((text, index) => {
    for (let offset = 0; offset < text.length; offset += 1600) {
      const part = text.slice(offset, offset + 1600).trim();
      if (part) excerpts.push({ page: index + 1, text: part });
    }
  });
  return excerpts;
}

export function cosineSimilarity(left: number[], right: number[]): number {
  if (!left.length || left.length !== right.length) return -1;
  let dot = 0, leftLength = 0, rightLength = 0;
  for (let index = 0; index < left.length; index++) {
    dot += left[index] * right[index];
    leftLength += left[index] * left[index];
    rightLength += right[index] * right[index];
  }
  return leftLength && rightLength ? dot / Math.sqrt(leftLength * rightLength) : -1;
}

export function bestExcerpts(queryVector: number[], excerpts: SearchExcerpt[], vectors: number[][], limit = 8): SearchExcerpt[] {
  return excerpts.map((excerpt, index) => ({ excerpt, score: cosineSimilarity(queryVector, vectors[index] || []) }))
    .sort((a, b) => b.score - a.score).slice(0, limit).map(item => item.excerpt);
}
