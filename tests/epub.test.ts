import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { POST } from "../app/api/epub/route.ts";

async function requestFor(chapter: string, origin = "https://panna.katareayush.com", heading = "") {
  const zip = new JSZip();
  zip.file("META-INF/container.xml", `<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>`);
  zip.file("OEBPS/content.opf", `<package><metadata><title>A short book</title><creator>An author</creator></metadata><manifest><item id="c1" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`);
  zip.file("OEBPS/chapter.xhtml", `<html xmlns="http://www.w3.org/1999/xhtml"><body>${heading ? `<h1>${heading}</h1>` : ""}<p>${chapter}</p></body></html>`);
  const form = new FormData();
  form.set("file", new File([await zip.generateAsync({ type: "arraybuffer" })], "book.epub", { type: "application/epub+zip" }));
  return new Request("https://panna.katareayush.com/api/epub", { method: "POST", headers: { origin }, body: form });
}

test("imports readable EPUB chapters in spine order", async () => {
  const sentence = "A reader finds a quiet moment to continue the story and remembers where they stopped. ";
  const response = await POST(await requestFor(sentence.repeat(2), undefined, "A rainy beginning"));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.title, "A short book");
  assert.equal(result.pages.length, 1);
  assert.deepEqual(result.chapterTitles, ["A rainy beginning"]);
  assert.match(result.pages[0], /quiet moment/);
});

test("rejects cross-origin and oversized decompressed chapters", async () => {
  const forbidden = await POST(await requestFor("A little text", "https://other.example"));
  assert.equal(forbidden.status, 403);
  const oversized = await POST(await requestFor("x".repeat(1_000_100)));
  assert.equal(oversized.status, 400);
});
