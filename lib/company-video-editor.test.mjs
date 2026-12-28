import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as media from "./company-video.ts";
import * as limits from "./shots-video.ts";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import { SUPPORTED_LOCALES } from "./i18n/locales.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/companies/CompanyVideoEditor.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const poster = digit => "/api/media/crew/" + digit.repeat(32) + ".webp";
const first = { title: "Early", after: poster("1") };
const pair = { title: "Summer", after: poster("2"), before: poster("3"), coverTime: 0, year: "2026",
  project: "Test", description: "Night", credits: [{ name: "Alex", href: "/profile/alex" }] };
const last = { title: "", after: poster("4"), project: "Late" };

function elements(tree) {
  return React.isValidElement(tree) ? [tree, ...React.Children.toArray(tree.props.children).flatMap(elements)] : [];
}

function editor(value, options = {}, locale = "de") {
  const state = [], prompts = [];
  let cursor, accept = false;
  const t = intlClientFor(locale).useTranslations("CompanyVideos");
  const mocks = {
    react: { ...React, useEffect() {}, useRef: value => ({ current: value }), useState(initial) {
      const i = cursor++;
      if (!(i in state)) state[i] = initial;
      return [state[i], next => { state[i] = next; }];
    } },
    "next-intl": { useTranslations: () => t },
    "@/lib/company-video": media, "@/lib/shots-video": limits, "@/lib/shots-video-client": {},
    "./CompanyVideoPortfolio": { default: () => React.createElement("video") },
    "./ShowreelThumbnail": { default: () => null },
  };
  const api = {};
  new Function("exports", "require", "window", compiled)(api, name => mocks[name] ?? require(name), {
    confirm(text) { prompts.push(text); return accept; },
  });
  const render = () => {
    cursor = 0;
    return api.default({ accountId: "crew", scope: "profile", value, onChange: next => { value = next; }, ...options });
  };
  const buttons = () => elements(render()).filter(n => n.type === "button");
  return {
    t, prompts, render, value: () => value, accept: () => { accept = true; },
    select: index => buttons().filter(n => "aria-pressed" in n.props)[index].props.onClick(),
    action: label => buttons().find(n => n.props["aria-label"]?.startsWith(t(label) + " · ")),
  };
}

test("uploaded samples have a visible, translated removal button above the preview for both owner types", () => {
  for (const locale of SUPPORTED_LOCALES) {
    for (const scope of ["company", "profile"]) {
      const edit = editor([pair], { scope }, locale);
      const html = renderToStaticMarkup(edit.render());
      const preview = html.indexOf("<video");
      const removal = html.indexOf(">" + edit.t("remove") + "</button>");
      assert.ok(removal > 0 && removal < preview, locale);
      assert.ok(html.indexOf(">" + edit.t("removeBefore") + "</button>") > preview, locale);
      assert.ok(edit.action("remove").props["aria-label"].includes("Summer"));
      assert.equal(edit.action("remove").props.type, "button");
    }
  }
});

test("before-only removal preserves the finished clip, metadata and order, with a separate confirmation", () => {
  const edit = editor([first, pair, last]);
  edit.select(1);
  edit.action("removeBefore").props.onClick();
  assert.match(edit.prompts[0], /Vorher-Clip entfernen\?\nVideo 2 · Summer/);
  assert.deepEqual(edit.value(), [first, pair, last]);
  edit.accept();
  edit.action("removeBefore").props.onClick();
  const finished = { ...pair };
  delete finished.before;
  assert.deepEqual(edit.value(), [first, finished, last]);
  assert.equal(edit.action("removeBefore"), undefined);
  assert.match(edit.action("addBefore").props["aria-label"], /Video 2 · Summer/);
});

test("removing a selected pair identifies both versions and selects the next surviving sample", () => {
  const edit = editor([first, pair, last], { scope: "company" });
  edit.select(1);
  edit.action("remove").props.onClick();
  assert.match(edit.prompts[0], /Arbeitsprobe entfernen\?\nVideo 2 · Summer\nVorher \+ Nachher/);
  assert.deepEqual(edit.value(), [first, pair, last]);
  edit.accept();
  edit.action("remove").props.onClick();
  assert.deepEqual(edit.value(), [first, last]);
  assert.match(edit.action("remove").props["aria-label"], /Video 2 · Late/);
  edit.action("remove").props.onClick();
  assert.deepEqual(edit.value(), [first]);
  edit.action("remove").props.onClick();
  assert.deepEqual(edit.value(), []);
  assert.equal(edit.action("remove"), undefined);
});

test("disabled and signed-out editors cannot remove either version", () => {
  for (const options of [{ disabled: true }, { accountId: "" }]) {
    const edit = editor([pair], options);
    edit.accept();
    assert.ok(edit.render().props.disabled);
    edit.action("remove").props.onClick();
    edit.action("removeBefore").props.onClick();
    assert.deepEqual(edit.value(), [pair]);
    assert.deepEqual(edit.prompts, []);
  }
});
