export type KindleHighlight = {
  title: string;
  author: string;
  location: string;
  text: string;
};

const separator = /^={8,}\s*$/m;

export function parseKindleClippings(input: string): KindleHighlight[] {
  const highlights: KindleHighlight[] = [];
  const seen = new Set<string>();
  for (const entry of input.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "").split(separator)) {
    const lines = entry.trim().split("\n");
    const metadataIndex = lines.findIndex(line => /^-\s*(Your\s+)?(Highlight|Note|Bookmark)\b/i.test(line.trim()));
    if (metadataIndex < 1) continue;
    const metadata = lines[metadataIndex].trim();
    if (/^-\s*(Your\s+)?Bookmark\b/i.test(metadata)) continue;
    const titleLine = lines.slice(0, metadataIndex).join(" ").trim();
    const titleMatch = titleLine.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    const title = (titleMatch?.[1] || titleLine).trim().slice(0, 150);
    const author = (titleMatch?.[2] || "").trim().slice(0, 100);
    const location = metadata.match(/\b(?:Location|Page)\s+([\d-]+)\b/i)?.[0] || "";
    const text = lines.slice(metadataIndex + 1).join("\n").trim().slice(0, 2500);
    if (!title || !text) continue;
    const key = `${title.toLocaleLowerCase()}\0${location}\0${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    highlights.push({ title, author, location, text });
  }
  return highlights;
}
