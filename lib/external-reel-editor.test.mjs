import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { translatorFor } from "./i18n-test-fixture.mjs";
import { SUPPORTED_LOCALES } from "./i18n/locales.ts";
import * as reels from "./profile-reels.ts";

const require = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync(new URL("../components/ExternalReelEditor.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const video = { title: "Film", url: "https://vimeo.com/12345" };
const clip = { title: "Trailer", url: "https://youtu.be/abcDEf0_1-2" };

function nodes(tree, tag) {
  if (!React.isValidElement(tree)) return [];
  return [...(tree.type === tag ? [tree] : []), ...React.Children.toArray(tree.props.children).flatMap(child => nodes(child, tag))];
}

function editor(value, locale = "de") {
  const t = translatorFor(locale);
  let undo = null;
  const mocks = {
    react: { useId: () => "reels", useRef: () => ({ current: null }), useState: () => [undo, next => { undo = next; }] },
    "next-intl": { useTranslations: () => t },
    "@/lib/profile-reels": reels,
    "./ExternalReelEditor.module.css": { default: {} },
  };
  const api = {};
  new Function("exports", "require", "requestAnimationFrame", code)(api, key => mocks[key] ?? require(key), fn => fn());
  const render = () => api.ExternalReelEditor({ value, onChange: next => { value = next; } });
  return {
    t, rows: () => value, html: () => renderToStaticMarkup(render()),
    inputs: () => nodes(render(), "input").map(el => el.props),
    buttons: () => nodes(render(), "button").map(el => el.props),
  };
}

test("an empty editor immediately accepts typing, keeps unfinished links editable and never submits its parent form", () => {
  const e = editor([]);
  const [url, title] = e.inputs();
  assert.equal(url.maxLength, 2000);
  assert.equal(title.maxLength, 100);
  assert.equal(url["aria-invalid"], false);
  let prevented = 0;
  for (const field of [url, title]) field.onKeyDown({ key: "Enter", nativeEvent: {}, preventDefault: () => prevented++ });
  assert.equal(prevented, 2);
  title.onChange({ target: { value: video.title } });
  assert.equal(e.inputs()[0]["aria-invalid"], true);
  e.inputs()[0].onChange({ target: { value: video.url } });
  assert.deepEqual(e.rows(), [video]);
  assert.equal(e.inputs()[0]["aria-invalid"], false);
  e.buttons().at(-1).onClick();
  assert.deepEqual(e.rows(), [video, { url: "", title: "" }]);
  assert.deepEqual(reels.validateVideoReels(e.rows()), [video]);
  assert.ok(e.buttons().every(b => b.type === "button"));
});

test("moving keeps titles paired, removal can be undone, deleting the last link returns an explicit empty array", () => {
  const original = [video, clip];
  const e = editor(original);
  const remove = () => e.buttons().find(b => b["aria-label"] === e.t("ProfileLinks.remove", { number: 1 })).onClick();
  assert.equal(e.buttons()[0].disabled, true);
  e.buttons()[1].onClick();
  assert.deepEqual(e.rows(), [clip, video]);
  assert.deepEqual(original, [video, clip]);
  remove();
  assert.deepEqual(e.rows(), [video]);
  e.buttons().at(-1).onClick();
  assert.deepEqual(e.rows(), [clip, video]);
  remove();
  remove();
  assert.deepEqual(e.rows(), []);
  assert.equal(e.inputs()[0].value, "");
});

test("limit is enforced without hiding excess legacy entries or forcing a new video", () => {
  const entries = Array.from({ length: reels.MAX_VIDEO_REELS }, (_, i) => ({ title: "", url: "vimeo.com/" + (i + 1) }));
  const e = editor(entries);
  assert.equal(e.buttons().length, entries.length * 3);
  assert.ok(e.inputs().every(field => !field["aria-invalid"]));
  assert.equal(editor([...entries, video]).inputs().at(-2)["aria-invalid"], true);
  assert.equal(editor([{ ...video, title: "a".repeat(101) }]).inputs()[1]["aria-invalid"], true);
});

for (const locale of SUPPORTED_LOCALES) {
  test(`reel editor in ${locale} identifies equivalent links and unsupported destinations without loading media`, () => {
    const e = editor([video, { url: "https://player.vimeo.com/video/12345", title: "" }, { url: "example.org", title: "" }], locale);
    const html = e.html();
    const fields = e.inputs();
    assert.equal(fields[0]["aria-invalid"], false);
    for (const field of [fields[2], fields[4]]) {
      assert.equal(field["aria-invalid"], true);
      assert.ok(html.includes(`id="${field["aria-describedby"]}"`));
    }
    assert.ok(html.includes(e.t("ProfileLinks.number", { number: 2 }) + " = " + e.t("ProfileLinks.number", { number: 1 })));
    assert.ok(html.includes(e.t("MoodboardStudio.invalidLink")));
    assert.ok(html.includes(e.t("FocusStory.remove")));
    assert.doesNotMatch(html, /<(?:video|iframe|img|a|source)\b/);
  });
}
