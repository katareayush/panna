import test from "node:test";
import assert from "node:assert/strict";
import { parseKindleClippings } from "../lib/kindle.ts";

test("imports multilingual Kindle highlights, notes, and locations without duplicates", () => {
  const input = `\uFEFFThe Book (A Writer)\r\n- Your Highlight on Location 123-124 | Added on Monday\r\n\r\nA remembered sentence.\r\n==========\r\nकिताब (लेखक)\r\n- Your Note on Page 7 | Added on Tuesday\r\n\r\nयह एक विचार है।\r\n==========\r\nThe Book (A Writer)\r\n- Your Highlight on Location 123-124 | Added on Monday\r\n\r\nA remembered sentence.\r\n==========\r\nThe Book (A Writer)\r\n- Your Bookmark on Location 135\r\n\r\n==========`;
  assert.deepEqual(parseKindleClippings(input), [
    { title: "The Book", author: "A Writer", location: "Location 123-124", text: "A remembered sentence." },
    { title: "किताब", author: "लेखक", location: "Page 7", text: "यह एक विचार है।" },
  ]);
});
