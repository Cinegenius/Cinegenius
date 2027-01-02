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

function gallery(reels, locale = "de", standalone = false) {
  const state = [];
  const requests = [];
  const dialog = { showModal() { this.open = true; }, close() { this.open = false; } };
  let effect, cursor, previous, cleanup, unmounted = false;
  const translate = intlClientFor(locale).useTranslations();
  const mocks = {
    react: { ...React, useEffect(fn, deps) { effect = { fn, deps }; }, useRef: () => ({ current: dialog }), useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = typeof initial === "function" ? initial() : initial;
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
    const request = Promise.withResolvers();
    requests.push({ ...request, url, ...options });
    return request.promise;
  });
  function render() {
    cursor = 0;
    const tree = api.default({ reels, standalone });
    if (!unmounted && effect.deps.some((dep, i) => dep !== previous?.[i])) {
      cleanup?.();
      previous = effect.deps;
      cleanup = effect.fn();
    }
    return tree;
  }
  const initial = renderToStaticMarkup(render());
  return {
    initial, render, requests,
    async batch(payload, status = 200) {
      requests.at(-1).resolve({ ok: status === 200, status, json: async () => payload });
      await setImmediate();
      if (!unmounted) render();
    },
    async respond(items, next = null) { await this.batch({ reels: items, next }); },
    refresh(source) { reels = source; render(); return render(); },
    retry() { nodes(render(), "button").find(b => b.props.children === "Erneut versuchen").props.onClick(); render(); },
    unmount() { unmounted = true; cleanup?.(); assert.ok(requests.at(-1).signal.aborted); },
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
  const view = gallery([clip], "de", true);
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
    assert.match(view.initial, /role="status"/);
    assert.doesNotMatch(view.initial, /<img|<video|<iframe/);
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
  await fallback.batch(null, 503);
  assert.equal(nodes(fallback.render(), "li").length, 1);
  nodes(fallback.render(), Poster)[0].props.onError();
  assert.equal(nodes(fallback.render(), Poster).length, 0);
  assert.match(renderToStaticMarkup(fallback.render()), /Short/);
  fallback.play(0);
  assert.equal(nodes(fallback.render(), "video")[0].props.src, media.companyClipUrl(clip.poster));
});

test("discard late Vimeo responses after leaving the gallery", async () => {
  const view = gallery([]);
  view.unmount();
  await view.respond([reel]);
  assert.equal(nodes(view.render(), "li").length, 0);
});

test("all verified gallery pages load serially past eight videos, deduplicate and follow the server cursor across empty pages", async () => {
  const view = gallery([clip, clip, reel], "de", true);
  assert.equal(nodes(view.render(), "li").length, 1);
  assert.equal(view.requests.length, 1);
  const cloud = Array.from({ length: 12 }, (_, i) => ({
    ...reel, poster: "vimeo:" + (500 + i), vimeo: { ...reel.vimeo, id: String(500 + i) },
  }));
  const uploaded = { ...clip, poster: clip.poster.replace("a".repeat(32), "b".repeat(32)) };
  await view.respond([clip, reel, reel, ...cloud.slice(0, 4)], 3);
  assert.equal(view.requests.length, 2);
  assert.equal(nodes(view.render(), "li").length, 6);
  view.play(1);
  await view.respond([], 8);
  assert.equal(view.requests.length, 3);
  await view.respond([uploaded, ...cloud, clip]);
  assert.deepEqual(view.requests.map(r => r.url), [0,3,8].map(page => "/api/home/vimeo?gallery=1&page=" + page));
  assert.ok(view.requests.every(r => r.cache === "no-store"));
  assert.equal(nodes(view.render(), "li").length, 15);
  assert.equal(nodes(view.render(), "iframe").length, 1);
  view.close();
  assert.doesNotMatch(renderToStaticMarkup(view.render()), /<video|<iframe|company-video\?|https:/);
  view.play(6);
  assert.equal(nodes(view.render(), "video")[0].props.src, media.companyClipUrl(uploaded.poster));
});

test("retry continues from the last unsuccessful page without loops, including malformed cursors", async () => {
  const view = gallery([], "de", true);
  await view.batch({}, 429);
  assert.match(renderToStaticMarkup(view.render()), /Medien konnten nicht geladen werden/);
  assert.equal(view.requests.length, 1);
  view.retry();
  await view.respond([reel], 42);
  assert.equal(view.requests.length, 3);
  for (const [data, status] of [[{},503],[{},200],[{reels:[clip],next:42},200],[{reels:[],next:-1},200]]) {
    const before = view.requests.length;
    await view.batch(data, status);
    assert.equal(view.requests.length, before);
    assert.equal(nodes(view.render(), "li").length, 1);
    view.retry();
    assert.equal(view.requests.at(-1).url, "/api/home/vimeo?gallery=1&page=42");
  }
  await view.respond([reel, clip]);
  assert.equal(nodes(view.render(), "li").length, 2);
  assert.equal(nodes(view.render(), "div").filter(n=>n.props.role==="status").length, 0);
});

test("broken public thumbnails keep the title, author and click-to-play action, and changing viewer clears earlier content", async () => {
  const view = gallery([], "de", true);
  await view.respond([reel], 7);
  nodes(view.render(), Poster)[0].props.onError();
  const html = renderToStaticMarkup(view.render());
  assert.match(html, /Reel/);
  assert.match(html, /Studio/);
  assert.doesNotMatch(html, /<img|<iframe/);
  view.play(0);
  assert.equal(nodes(view.render(), "iframe").length, 1);
  const stale = view.requests.at(-1);
  assert.equal(view.refresh([]).props.role, "status");
  assert.equal(stale.signal.aborted, true);
  stale.resolve({ok:true, json:async()=>({reels:[clip], next:99})});
  await setImmediate();
  assert.equal(view.render().props.role, "status");
  assert.equal(view.requests.at(-1).url, "/api/home/vimeo?gallery=1&page=0");
});


test("a rate-limited page resumes once after Retry-After and leaves no pending requests on exit", async () => {
  const view = gallery([clip], "de", true);
  const left = gallery([], "de", true);
  await view.respond([], 13);
  for (const g of [view, left]) {
    g.requests.at(-1).resolve(new Response(null, { status: 429, headers: { "Retry-After": "1" } }));
  }
  await setImmediate();
  left.unmount();
  assert.equal(view.requests.length, 2);
  await new Promise(resolve => setTimeout(resolve, 1050));
  assert.equal(left.requests.length, 1);
  assert.equal(view.requests.length, 3);
  assert.equal(view.requests.at(-1).url, view.requests[1].url);
  view.requests.at(-1).resolve(new Response(null, { status: 429, headers: { "Retry-After": "1" } }));
  await setImmediate();
  assert.match(renderToStaticMarkup(view.render()), /Medien konnten nicht geladen werden/);
  assert.equal(nodes(view.render(), "li").length, 1);
});

test("the standalone videos view keeps loading, empty and error messages distinct", async () => {
  const view = gallery([], "de", true);
  assert.match(view.initial, /role="status"/);
  assert.doesNotMatch(view.initial, /keine Videos/);
  await view.respond([], 1);
  assert.doesNotMatch(renderToStaticMarkup(view.render()), /keine Videos/);
  await view.respond([]);
  assert.match(renderToStaticMarkup(view.render()), /keine Videos/);
  const failed = gallery([], "de", true);
  await failed.batch({}, 503);
  assert.match(renderToStaticMarkup(failed.render()), /Erneut versuchen/);
});

test("the mixed view shows at most eight distinct verified previews without appending older pages", async () => {
  const view = gallery([]);
  assert.equal(view.requests[0].url, "/api/home/vimeo?gallery=1&latest=8");
  const videos = Array.from({ length: 10 }, (_, i) => ({
    ...reel, title: "Video " + i, poster: "vimeo:" + (500 + i), vimeo: { ...reel.vimeo, id: String(500 + i) },
  }));
  await view.respond([null, videos[0], ...videos], 1);
  assert.equal(view.requests.length, 1);
  assert.deepEqual(nodes(nodes(view.render(), "ul")[0], "strong").map(node => node.props.title), videos.slice(0, 8).map(v => v.title));
  view.play(7);
  assert.match(nodes(view.render(), "iframe")[0].props.src, /video\/507\?/);
});

test("the mixed view retries the bounded selection and resets it on a viewer change", async () => {
  const view = gallery([]);
  await view.batch({}, 503);
  view.retry();
  assert.equal(view.requests.at(-1).url, "/api/home/vimeo?gallery=1&latest=8");
  await view.respond([reel, clip]);
  assert.equal(nodes(view.render(), "li").length, 2);
  assert.equal(view.refresh([]).props.role, "status");
  assert.equal(view.requests.length, 3);
  await view.respond([]);
  assert.equal(view.render(), null);
});
