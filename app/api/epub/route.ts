import JSZip from "jszip";
import { DOMParser, type Document as XmlDocument, type Element as XmlElement } from "@xmldom/xmldom";
import path from "node:path";
import { sameOrigin } from "../../../lib/request-origin.ts";

export const runtime = "nodejs";

function named(document: XmlDocument, name: string): XmlElement[] {
  return Array.from(document.getElementsByTagName("*")).filter(element => element.localName === name);
}

function xml(text: string): XmlDocument {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) throw new Error("EPUB markup contains unsupported declarations.");
  return new DOMParser({ errorHandler: level => { if (level === "fatalError") throw new Error("Invalid EPUB markup."); } }).parseFromString(text, "application/xml");
}

function uncompressed(entry: JSZip.JSZipObject | null): number {
  return (entry as JSZip.JSZipObject & { _data?: { uncompressedSize?: number } } | null)?._data?.uncompressedSize || 0;
}

async function readLimited(entry: JSZip.JSZipObject | null, limit: number): Promise<string> {
  if (!entry || uncompressed(entry) > limit) throw new Error("An EPUB section is too large.");
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    const stream = entry.nodeStream();
    stream.on("data", piece => {
      const chunk = Buffer.from(piece);
      total += chunk.byteLength;
      if (total > limit) {
        stream.pause();
        reject(new Error("An EPUB section is too large."));
        return;
      }
      chunks.push(chunk);
    });
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    stream.on("error", reject);
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !/\.epub$/i.test(file.name) || file.size < 1 || file.size > 20_000_000) {
    return Response.json({ error: "Choose an EPUB under 20 MB." }, { status: 400 });
  }
  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const entries = Object.values(zip.files);
    const sizes = entries.map(entry => uncompressed(entry));
    if (entries.length > 1000 || sizes.some(size => size > 20_000_000) || sizes.reduce((sum, size) => sum + size, 0) > 50_000_000 || zip.file("META-INF/encryption.xml")) throw new Error("This EPUB cannot be imported.");
    if (uncompressed(zip.file("META-INF/container.xml")) > 100_000) throw new Error("This EPUB has an invalid container.");
    const container = await readLimited(zip.file("META-INF/container.xml"), 100_000);
    if (!container) throw new Error("This EPUB has no reading order.");
    const root = named(xml(container), "rootfile")[0]?.getAttribute("full-path");
    if (!root || root.startsWith("/") || root.includes("..")) throw new Error("This EPUB has an invalid package path.");
    if (uncompressed(zip.file(root)) > 1_000_000) throw new Error("This EPUB package is too large.");
    const opf = await readLimited(zip.file(root), 1_000_000);
    if (!opf) throw new Error("This EPUB has no package document.");
    const packageDocument = xml(opf);
    const manifest = new Map<string, string>();
    const imageTypes = new Map<string, string>();
    const base = path.posix.dirname(root);
    for (const item of named(packageDocument, "item")) {
      const id = item.getAttribute("id");
      const href = item.getAttribute("href");
      const type = item.getAttribute("media-type");
      if (id && href && (type === "application/xhtml+xml" || type === "text/html")) manifest.set(id, href);
      if (href && type && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type)) {
        const location = path.posix.normalize(path.posix.join(base, decodeURIComponent(href.split("#")[0])));
        if (!location.startsWith("../") && !location.startsWith("/")) imageTypes.set(location, type);
      }
    }
    const pages: string[] = [];
    const chapterTitles: string[] = [];
    const images: Array<{ marker: string; path: string; alt: string }> = [];
    let total = 0;
    for (const item of named(packageDocument, "itemref")) {
      const href = manifest.get(item.getAttribute("idref") || "");
      if (!href) continue;
      const location = path.posix.normalize(path.posix.join(base, decodeURIComponent(href.split("#")[0])));
      if (location.startsWith("../") || location.startsWith("/")) continue;
      const entry = zip.file(location);
      if (!entry) continue;
      if (uncompressed(entry) > 4_000_000) throw new Error("An EPUB chapter is too large.");
      const html = await readLimited(entry, 4_000_000);
      const chapter = xml(html);
      const blocks: string[] = [];
      const readable = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "blockquote"]);
      const fallback = new Set(["div", "section", "article", "pre", "td", "th", "dt", "dd"]);
      const hidden = new Set(["script", "style", "nav", "svg", "noscript"]);
      const isLeafFallback = (element: XmlElement) => fallback.has(element.localName || "") && !Array.from(element.getElementsByTagName("*")).some(child => readable.has(child.localName || "") || fallback.has(child.localName || ""));
      for (const body of named(chapter, "body")) for (const element of Array.from(body.getElementsByTagName("*"))) {
        const image = element.localName === "img";
        const leaf = isLeafFallback(element);
        if (!image && !readable.has(element.localName || "") && !leaf) continue;
        let parent = element.parentNode;
        let skip = false;
        while (parent && parent !== body) {
          if (parent.nodeType === 1) {
            const parentElement = parent as XmlElement;
            if (hidden.has(parentElement.localName || "") || (!image && (readable.has(parentElement.localName || "") || isLeafFallback(parentElement)))) { skip = true; break; }
          }
          parent = parent.parentNode;
        }
        if (skip) continue;
        if (image) {
          const source = element.getAttribute("src") || "";
          const imagePath = path.posix.normalize(path.posix.join(path.posix.dirname(location), decodeURIComponent(source.split("#")[0])));
          const entry = zip.file(imagePath);
          if (imageTypes.has(imagePath) && entry && uncompressed(entry) <= 5_000_000 && images.length < 120) {
            const marker = `[[panna-image-${images.length}]]`;
            images.push({ marker, path: imagePath, alt: (element.getAttribute("alt") || "Illustration").slice(0, 160) });
            blocks.push(marker);
          }
          continue;
        }
        const value = (element.textContent || "").replace(/\s+/g, " ").trim();
        if (value) blocks.push(value);
      }
      const text = blocks.join("\n\n");
      if (!text) continue;
      total += text.length;
      if (total > 2_000_000) throw new Error("This EPUB exceeds the 2-million-character shelf limit.");
      pages.push(text);
      chapterTitles.push(Array.from(chapter.getElementsByTagName("*")).find(element => /^h[1-6]$/.test(element.localName || ""))?.textContent?.replace(/\s+/g, " ").trim().slice(0, 100) || `Chapter ${pages.length}`);
    }
    if (total < 80) throw new Error("This EPUB contains too little readable text.");
    return Response.json({ pages, chapterTitles, images, title: named(packageDocument, "title")[0]?.textContent?.trim().slice(0, 100) || "", author: named(packageDocument, "creator")[0]?.textContent?.trim().slice(0, 100) || "" });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not read this EPUB." }, { status: 400 });
  }
}
