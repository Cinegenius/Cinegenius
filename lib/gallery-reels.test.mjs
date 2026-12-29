import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as media from "./company-video.ts";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import { SUPPORTED_LOCALES } from "./i18n/locales.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/GalleryReels.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const clip = { poster: "/api/media/crew/" + "a".repeat(32) + ".webp", title: "Short", author: "Anne", href: "/profile/anne" };
const reel = { poster: "vimeo:123", title: "Reel", author: "Studio", href: "/companies/studio",
  vimeo: { id: "123", image: "data:image/webp;base64,QUJD" } };
const Poster = ({ src }) => React.createElement("img", { src, alt: "" });

function nodes(tree, type) {
  if (!React.isValidElement(tree)) return [];
  return [...(tree.type === type ? [tree] : []), ...React.Children.toArray(tree.props.children).flatMap(child => nodes(child, type))];
}

function gallery(reels, locale = "de") {
  const state = [];
  const request = Promise.withResolvers();
  const dialog = { showModal() { this.open = true; }, close() { this.open = false; } };
  let effect, cursor, signal;
  const translate = intlClientFor(locale).useTranslations();
  const mocks = {
    react: { ...React, useEffect(fn) { effect = fn; }, useRef: () => ({ current: dialog }), useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    } },
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "next-intl": { useTranslations: () => translate },
    "@/lib/company-video": media,
    "./GalleryReels.module.css": { default: {} },
    "./MediaImage": { default: Poster },
  };
  const api = {};
  new Function("exports", "require", "fetch", compiled)(api, name => mocks[name] ?? require(name), (url, options) => {
    assert.equal(url, "/api/home/vimeo?gallery=1");
    assert.equal(options.cache, "no-store");
    signal = options.signal;
    return request.promise;
  });
  function render() { cursor = 0; return api.default({ reels }); }
  const initial = renderToStaticMarkup(render());
  const cleanup = effect();
  return {
    initial, render,
    async respond(items, ok = true) { request.resolve({ ok, json: async () => items }); await setImmediate(); },
    unmount() { cleanup(); assert.ok(signal.aborted); },
    play(index) {
      const button = nodes(render(), "button").filter(n => n.props["aria-haspopup"] === "dialog")[index];
      let focused = false;
      button.props.onClick({ currentTarget: { focus() { focused = true; } } });
      assert.ok(focused && dialog.open);
    },
    close() { nodes(render(), "dialog")[0].props.onClose(); },
  };
}

test("gallery loads local posters first, preserves an open upload and offers retry on error", async () => {
  const view = gallery([clip]);
  assert.match(view.initial, /href="\/profile\/anne"/);
  assert.doesNotMatch(view.initial, /<video|<iframe|company-video\?|https:/);
  view.play(0);
  await view.respond([reel]);
  const video = nodes(view.render(), "video")[0];
  assert.equal(video.props.src, media.companyClipUrl(clip.poster));
  assert.ok(video.props.controls && video.props.playsInline && video.props.autoPlay);
  video.props.onError();
  assert.match(renderToStaticMarkup(view.render()), /Dieses Video kann gerade nicht abgespielt werden/);
  nodes(view.render(), "button").find(b => b.props.children === "Erneut versuchen").props.onClick();
  assert.equal(nodes(view.render(), "video").length, 1);
  view.close();
  assert.equal(nodes(view.render(), "video").length, 0);
});

test("Vimeo-only galleries stay empty until ready and load the player only on demand in every locale", async () => {
  for (const locale of SUPPORTED_LOCALES) {
    const view = gallery([], locale);
    assert.equal(view.initial, "");
    await view.respond([reel]);
    const preview = renderToStaticMarkup(view.render());
    assert.match(preview, /href="\/companies\/studio"/);
    assert.match(preview, /data:image\/webp;base64,/);
    assert.doesNotMatch(preview, /<iframe|<video|https:/);
    view.play(0);
    assert.equal(nodes(view.render(), "iframe")[0].props.src, "https://player.vimeo.com/video/123?autoplay=1&dnt=1");
    assert.match(renderToStaticMarkup(view.render()), /href="https:\/\/vimeo.com\/123"/);
    view.close();
    assert.equal(nodes(view.render(), "iframe").length, 0);
  }
});

test("malformed and unavailable sources never leave an empty heading or load an external poster", async () => {
  const view = gallery([{ ...clip, poster: "https://example.org/poster.jpg" }]);
  await view.respond([null, {}, { ...reel, href: "//example.org" },
    { ...reel, vimeo: { ...reel.vimeo, image: "https://example.org/poster.webp" } },
    { ...reel, vimeo: { ...reel.vimeo, id: "123?bad" } }]);
  assert.equal(view.render(), null);
  const fallback = gallery([clip]);
  await fallback.respond([reel], false);
  assert.equal(nodes(fallback.render(), "li").length, 1);
  nodes(fallback.render(), Poster)[0].props.onError();
  assert.equal(fallback.render(), null);
});

test("discard late Vimeo responses after leaving the gallery", async () => {
  const view = gallery([]);
  view.unmount();
  await view.respond([reel]);
  assert.equal(view.render(), null);
});
