import { test } from "node:test";
import assert from "node:assert/strict";
import { locationDescriptionBlocks } from "./location-description.ts";

test("studio notes split at whitespace-only breaks without losing copy", () => {
  const text = "Studio mit Einfahrt.\r\n   \r\nInfrastruktur: \r\nLounge\r\nKüche\r\n WLAN\n\nLicht optional:\nBlitz\nLED";
  const blocks = locationDescriptionBlocks(text);
  assert.deepEqual(blocks.map(b => b.isList), [false, true, true]);
  assert.deepEqual(blocks[1].lines, ["Lounge","Küche","WLAN"]);
  assert.equal(blocks.flatMap(b => [b.heading,...b.lines]).filter(Boolean).join(" "), text.trim().replace(/\s+/g, " "));
});
test("an ordinary wrapped sentence remains prose and the first line stays in place", () => {
  const [body] = locationDescriptionBlocks("Besonders geeignet für\nFilm- und Videoproduktionen.");
  assert.equal(body.heading, undefined);
  assert.equal(body.isList, false);
  assert.deepEqual(body.lines, ["Besonders geeignet für", "Film- und Videoproduktionen."]);
});
test("explicit bullets, full-width colons, isolated headings and blank input", () => {
  const [first, second] = locationDescriptionBlocks("設備：\n• 卓\n• 椅子\n\nNotes:");
  assert.equal(first.heading, "設備：");
  assert.equal(first.bulleted, true);
  assert.deepEqual(second.lines, ["Notes:"]);
  assert.deepEqual(locationDescriptionBlocks("  \n\n"), []);
});
test("a heading followed by a descriptive paragraph does not make a checklist", () => {
  const [block] = locationDescriptionBlocks("Anlieferung\nFahrzeuge fahren ebenerdig ins Studio. Auch Material kommt über denselben Weg ins Studio. Ein Hubwagen steht bereit.");
  assert.equal(block.heading, "Anlieferung");
  assert.equal(block.isList, false);
});
