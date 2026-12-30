import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as focus from "./focus.ts";
import * as browse from "./focus-browse.ts";
import * as editions from "./focus-editions.ts";
import * as photo from "./profile-photo.ts";
import * as media from "./protected-media.ts";

const source = readFileSync(new URL("./focus-cards-server.ts", import.meta.url), "utf8");
const {outputText} = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}});
function fixture(focusPortrait) {
  const deps = {"server-only": {}, "./focus": focus, "./focus-browse": browse, "./focus-editions": editions,
    "./profile-photo": photo, "./protected-media": media, "./focus-portrait-server": {focusPortrait}};
  const mod = {exports: {}};
  new Function("require", "module", "exports", outputText)(key => deps[key], mod, mod.exports);
  return mod.exports.focusCards;
}
const entry = {id: "public-entry", title: "Film", kind: "funding", kinds: ["funding", "self"],
  author: "Writer", image:"/other-work-1.webp", photos:["/other-work-2.webp"], intro: "Synopsis", editorial: {project: "horrorFilm"}};
const src = "/api/media/profile-media/avatars/author/" + "a".repeat(32) + ".webp";
const role = id => "role-" + id;

test("only a curated publication with a portrait topic looks up the author and exposes just the protected photo and crop", async () => {
  const calls = [];
  const cards = fixture(async (...args) => {
    calls.push(args);
    return {image: src, location: "PRIVATE", roles: ["PRIVATE"], focalPoint: {private: "PRIVATE", card: {x: 300, y: 25, zoom: 2}}};
  });
  const items = [{...entry, id: "ordinary", editorial: undefined}, entry, {...entry, id: "no-self", kinds: ["funding"]}];
  const result = await cards(items, "de", role);
  assert.deepEqual(calls, [[entry.id, "de"]]);
  assert.deepEqual(result.map(card => card.id), items.map(item => item.id));
  assert.equal(result[0].image, entry.image);
  assert.ok(!JSON.stringify(result[1]).includes("other-work"));
  assert.deepEqual(result.map(card => card.authorPhoto), [undefined, {src, focalPoint: {card: {x: 100, y: 25, zoom: 2}}}, undefined]);
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
});

test("an inaccessible profile, lookup error, stock avatar or noncanonical URL leaves the public card intact", async () => {
  const cards = fixture(async () => { throw Error("profile unavailable"); });
  const expected = [browse.focusCard(entry, role)];
  assert.deepEqual(await cards([entry], "de", role), expected);
  for (const portrait of [null, {image: null}, {image: "/profile-art/v2/avatar-01.webp"},
    {image: "https://example.org" + src}, {image: src + "?token=private"}]) {
    assert.deepEqual(await fixture(async () => portrait)([entry], "de", role), expected);
  }
});
