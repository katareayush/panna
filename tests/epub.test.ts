import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { parseEpub } from "../lib/epub-parser.ts";
import { sameOrigin } from "../lib/request-origin.ts";

async function requestFor(chapter: string, origin = "https://panna.katareayush.com", heading = "", withImage = false, rawBody = false) {
  const zip = new JSZip();
  zip.file("META-INF/container.xml", `<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>`);
  zip.file("OEBPS/content.opf", `<package><metadata><title>A short book</title><creator>An author</creator></metadata><manifest><item id="c1" href="chapter.xhtml" media-type="application/xhtml+xml"/>${withImage ? '<item id="i1" href="picture.png" media-type="image/png"/>' : ""}</manifest><spine><itemref idref="c1"/></spine></package>`);
  zip.file("OEBPS/chapter.xhtml", `<html xmlns="http://www.w3.org/1999/xhtml"><body>${heading ? `<h1>${heading}</h1>` : ""}${rawBody ? chapter : `<p>${chapter}</p>`}${withImage ? '<p><img src="picture.png" alt="A rainy street"/></p>' : ""}</body></html>`);
  if (withImage) zip.file("OEBPS/picture.png", new Uint8Array([137, 80, 78, 71]));
  const form = new FormData();
  form.set("file", new File([await zip.generateAsync({ type: "arraybuffer" })], "book.epub", { type: "application/epub+zip" }));
  return new Request("https://panna.katareayush.com/api/epub", { method: "POST", headers: { origin }, body: form });
}

test("imports readable EPUB chapters in spine order", async () => {
  const sentence = "A reader finds a quiet moment to continue the story and remembers where they stopped. ";
  const response = await parseEpub(await requestFor(sentence.repeat(2), undefined, "A rainy beginning"));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.title, "A short book");
  assert.equal(result.pages.length, 1);
  assert.deepEqual(result.chapterTitles, ["A rainy beginning"]);
  assert.match(result.pages[0], /quiet moment/);
});

test("rejects cross-origin and oversized decompressed chapters", async () => {
  assert.equal(sameOrigin(await requestFor("A little text", "https://other.example")), false);
  const oversized = await parseEpub(await requestFor("x".repeat(2_000_100)));
  assert.equal(oversized.status, 400);
});

test("imports longer books and keeps inline illustration positions", async () => {
  const response = await parseEpub(await requestFor("An ordinary reading sentence. ".repeat(8_000), undefined, "The opening", true));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.ok(result.pages[0].length > 120_000);
  assert.deepEqual(result.images, [{ marker: "[[panna-image-0]]", path: "OEBPS/picture.png", alt: "A rainy street" }]);
  assert.match(result.pages[0], /\[\[panna-image-0\]\]/);
});

test("reads text in EPUB div blocks", async () => {
  const response = await parseEpub(await requestFor('<div>The first part of a chapter is readable.</div><div>The second part stays separate for the reader.</div>', undefined, "", false, true));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.pages[0], "The first part of a chapter is readable.\n\nThe second part stays separate for the reader.");
});
