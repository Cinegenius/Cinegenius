import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { intlClientFor, messagesFor } from "./i18n-test-fixture.mjs";
import * as media from "./company-video.ts";
import * as discover from "./home-discovery.ts";
import * as preview from "./community-preview.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/FreshFrames.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const poster = "/api/media/crew/" + "a".repeat(32) + ".webp";
const film = { title: "Sample film", author: "Crew", role: "Camera", poster, href: "/profile/crew" };
const still = { caption: "Still", profileId: "artist", author: "Artist", imageUrl: "/sample.webp", authorHref: "/profile/artist" };
function TestLink({href, children, "aria-label": label}) {
  return React.createElement("a", {href, "aria-label": label}, children);
}
function load(locale = "de", component = "default") {
  let cursor;
  const state = [];
  const mocks = {
    react: { ...React, useEffect() {}, useRef: () => ({current:null}), useState(initial) {
      const n = cursor++;
      if (!(n in state)) state[n] = initial;
      return [state[n], value => { state[n] = value; }];
    }},
    "next/link": { default: TestLink },
    "next-intl": intlClientFor(locale),
    "@/lib/company-video": media, "@/lib/home-discovery": discover, "@/lib/community-preview": preview,
    "@/lib/fresh-frame-layout": require("./fresh-frame-layout.ts"),
    "@/lib/photo-link": { photoHref: id => "/photo/" + id, markPhotoNavigation() {} },
    "./ResilientPublicImage": { default: ({ src, alt, loading, imageClassName }) => React.createElement("img", { src, alt, loading, className: imageClassName }) },
    "./FreshFrames.module.css": { default: { gallery:"gallery", profile:"profile" } },
  };
  const api = {};
  new Function("exports","require",compiled)(api, name => mocks[name] ?? require(name));
  return (photos, reels = []) => {
    cursor = 0;
    return api[component]({photos, reels});
  };
}
function nodes(tree, type) {
  if (!React.isValidElement(tree)) return [];
  return [...(tree.type === type ? [tree] : []), ...React.Children.toArray(tree.props.children).flatMap(child => nodes(child,type))];
}
test("the homepage waits for the selected work without loading a temporary portrait", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<Suspense fallback=\{<FreshFramesLoading\s*\/>\}><HomeFeature\b/);
  const pending = renderToStaticMarkup(load("de", "FreshFramesLoading")());
  assert.match(pending, /aria-busy="true"/);
  assert.match(pending, /id="frames-title"/);
  assert.doesNotMatch(pending, /<img|<video|<button|<a\b|editorial\.webp/);
  const ready = renderToStaticMarkup(load()([still]));
  assert.match(ready, /<img [^>]*src="[^"]*sample\.webp/);
  assert.doesNotMatch(ready, /aria-busy|editorial\.webp/);
});
test("real video bytes are only requested on play and switching works ends playback", () => {
  const render = load();
  const current = () => render([still],[film]);
  assert.equal(nodes(current(),"video").length,0);
  assert.match(renderToStaticMarkup(current()),/Sample film/);
  nodes(current(),"button").find(n=>n.props["aria-label"]?.includes(film.title)).props.onClick();
  const video = nodes(current(),"video")[0];
  assert.equal(video.props.src,media.companyClipUrl(poster));
  assert.ok(video.props.playsInline && video.props.controls);
  nodes(current(),"button").find(n=>n.props["aria-pressed"] === false).props.onClick();
  assert.equal(nodes(current(),"video").length,0);
  assert.ok(renderToStaticMarkup(current()).includes('href="/photo/artist"'));
  assert.ok(renderToStaticMarkup(current()).includes('href="/profile/artist"'));
});
test("no clip actions for photos, logos or absent work and no invented attribution", () => {
  const render = load();
  const onlyLogo = {...still,fit:"contain"};
  for (const photos of [[],[onlyLogo]]) {
    const html = renderToStaticMarkup(render(photos));
    assert.doesNotMatch(html,/Artist|Still|<video|<button/);
    assert.match(html,/fresh-frames\/editorial.webp/);
  }
  const html = renderToStaticMarkup(render([still,still]));
  assert.doesNotMatch(html,/<video|<button/);
  assert.match(html,/Still/);
});
test("all supported catalogs render labeled feature actions and a profile destination", () => {
  for (const locale of SUPPORTED_LOCALES) {
    const tree = load(locale)([still],[film]);
    const html = renderToStaticMarkup(tree);
    assert.match(html,/href="\/profile\/crew"/);
    assert.doesNotMatch(html,/home\.frames|Ui\.text_|MediaGallery\./);
    assert.ok(nodes(tree,"button")[0].props["aria-label"].includes(film.title));
  }
});

test("the mixed Fresh Frames link comes first and keeps its destination when the active artist changes", () => {
  for (const locale of SUPPORTED_LOCALES) {
    const render = load(locale);
    const tree = () => render([still], [film]);
    const { home } = messagesFor(locale);
    assert.match(home.framesBrowse, /Fresh Frames/);
    const verify = ({ href, author }) => {
      const links = nodes(tree(), TestLink).filter(link => link.props.className);
      assert.deepEqual(links.map(({props}) => [props.href, props.className]), [["/photo", "gallery"], [href, "profile"]]);
      assert.ok(renderToStaticMarkup(links[0]).includes(home.framesBrowse));
      const profile = renderToStaticMarkup(links[1]);
      assert.ok(profile.includes(home.framesProfile));
      assert.ok(profile.includes(author));
    };
    verify(film);
    nodes(tree(), "button").find(n => n.props["aria-pressed"] === false).props.onClick();
    verify({ href:still.authorHref, author:still.author });
  }
});
test("works without a public profile still open the gallery without a misleading profile link", () => {
  for (const photos of [[], [{...still, authorHref:null}]]) {
    const html = renderToStaticMarkup(load()(photos));
    assert.match(html, /href="\/photo"><span>Alle Fresh Frames ansehen<\/span>/);
    assert.doesNotMatch(html, /Fotogalerie|Zum Profil/);
    if (photos.length) assert.match(html, /href="\/photo\/artist"/);
    else assert.match(html, /aria-label="Alle Fresh Frames ansehen"/);
  }
});

test("website shows the feature once, while the app keeps its own photo section", () => {
 const src = readFileSync(new URL("../components/app/NativeHomePresentation.tsx", import.meta.url),"utf8");
 const code = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 for (const app of [false,true]) {
  const mocks = {
    "next/link":{default:({href,children})=>React.createElement("a",{href},children)},
    "next-intl":{useTranslations:()=>key=>key},
    "@/lib/use-native-simple-app":{useNativeSimpleApp:()=>app,useNativeFilmjournal:()=>false},
    "@/components/HomeMap":{default:()=>null}, "./NativeSimpleAreas":{default:()=>null},
    "./NativeSimpleDiscovery.module.css":{default:{}},
  };
  const mod={exports:{}};
  new Function("require","module","exports",code)(key=>mocks[key]??require(key),mod,mod.exports);
  const website = {
    jobs:"job-list", apps:"app-list", partners:"location-rail", discovery:"directory-shortcuts",
    board:"community-board", note:"team-note", notice:"app-notice",
  };
  const html=renderToStaticMarkup(React.createElement(mod.exports.default,{
    ...website, recommendations:"marketplace-list", photos:"native-photo-list", feature:"web-fresh-frames", news:"film-news",
  }));
  assert.equal(html.includes('href="/projects/alle"'),app);
  assert.equal(html.includes("native-photo-list"),app);
  assert.equal(html.includes("web-fresh-frames"),!app);
  assert.equal(html.split("film-news").length,2);
  for(const part of Object.values(website)) assert.equal(html.split(part).length,app ? 1 : 2,part);
  assert.doesNotMatch(html,/marketplace-list/);
  if(!app) {
    assert.match(html,/film-newsjob-listlocation-railapp-list/);
    assert.match(html,/class="home-closing">community-board<div class="home-thanks">team-noteapp-notice/);
  }
 }
});

test("Vimeo starts only on play, has an original link, and stops on close or selection", () => {
  const reel = { ...film, poster:"vimeo:123", vimeo:{id:"123",image:"data:image/webp;base64,AAAA"} };
  for (const locale of SUPPORTED_LOCALES) {
    const render = load(locale);
    const current = () => render([still], [reel]);
    assert.doesNotMatch(renderToStaticMarkup(current()), /player\.vimeo|<iframe|<video/);
    const play = () => nodes(current(),"button").find(n=>n.props["aria-label"]?.includes(film.title)).props.onClick();
    play();
    const frame = nodes(current(),"iframe")[0];
    assert.equal(frame.props.src, "https://player.vimeo.com/video/123?autoplay=1&dnt=1");
    assert.match(renderToStaticMarkup(current()), /href="https:\/\/vimeo.com\/123"/);
    nodes(current(),"button").find(n=>n.props["aria-label"]).props.onClick();
    assert.equal(nodes(current(),"iframe").length,0);
    play();
    nodes(current(),"button").find(n=>n.props["aria-pressed"] === false).props.onClick();
    assert.equal(nodes(current(),"iframe").length,0);
  }
});
