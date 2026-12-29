import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsx from "react/jsx-runtime";
import * as icons from "lucide-react";
import ts from "typescript";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import { SUPPORTED_LOCALES } from "./i18n/locales.ts";
import * as api from "./profile-reels.ts";

const { profileReels, matchesReel } = api;
const youtube = "https://www.youtube.com/watch?v=abcDEf0_1-2";
const short = "https://youtu.be/abcDEf0_1-2?si=tracking";
const vimeo = "https://vimeo.com/12345/a12bc34de5";
const vimeoFrame = "https://player.vimeo.com/video/12345?h=a12bc34de5&autoplay=0";

test("legacy fields, additional video links and labeled profile links refer to the same reel only once", () => {
  const source = {
    reel_url: short,
    video_links: [youtube, vimeoFrame, short, vimeo],
    profile_links: [{ url: youtube, label: "Watch trailer – A Story" }, { url: "https://vimeo.com/42", label: "More work" }],
  };
  const reels = profileReels(source);
  assert.deepEqual(reels.map(reel => reel.href), [youtube, vimeo]);
  assert.equal(reels[0].title, "Watch trailer – A Story");
  assert.equal(reels[1].title, undefined);
  assert.equal(matchesReel(short, reels), true);
  assert.equal(matchesReel(vimeo, reels), true);
  assert.equal(matchesReel("https://vimeo.com/42", reels), false);
  assert.equal(matchesReel("https://example.org/?v=abcDEf0_1-2", reels), false);
  assert.deepEqual(profileReels({ showreel_url: short, video_links: [vimeo] }).map(reel => reel.href), [youtube, vimeo]);
  assert.deepEqual(profileReels({ reel_url: short, video_links: [vimeo, youtube] }).map(reel => reel.href), [vimeo, youtube]);
});

test("only validated YouTube IDs and Vimeo IDs with optional unlisted hashes reach player and fallback URLs", () => {
  for (const url of [youtube, short, "youtube.com/shorts/abcDEf0_1-2", "https://m.youtube.com/live/abcDEf0_1-2/",
    "https://www.youtube-nocookie.com/embed/abcDEf0_1-2", "http://www.youtube.com/embed/abcDEf0_1-2?origin=other"]) {
    const [reel] = profileReels({ video_links: [url] });
    assert.equal(reel.href, youtube);
    assert.equal(reel.embed, "https://www.youtube-nocookie.com/embed/abcDEf0_1-2?autoplay=1&playsinline=1&rel=0");
  }
  const [reel] = profileReels({ reel_url: vimeoFrame });
  assert.equal(reel.href, vimeo);
  assert.equal(reel.embed, "https://player.vimeo.com/video/12345?h=a12bc34de5&autoplay=1&dnt=1");
  assert.equal(profileReels({ showreel_url: "vimeo.com/54321" })[0].embed, "https://player.vimeo.com/video/54321?autoplay=1&dnt=1");
});

const invalid = [
  undefined, null, "", "   ", 42, {}, [], "javascript:alert(1)", "data:text/html,video",
  "https://example.org/?v=abcDEf0_1-2", "https://www.youtube.com@other.org/watch?v=abcDEf0_1-2",
  "https://other.org@www.youtube.com/watch?v=abcDEf0_1-2", "https://youtu.be/abcDEf0_1-2/other",
  "https://youtu.be/abcDEf0_1-2x", "https://youtube.com:8443/watch?v=abcDEf0_1-2", "https://youtu.be/short",
  "https://notvimeo.com/12345", "https://player.vimeo.com/video/12?h=bad%26url", "https://vimeo.com/12345/video/3",
];

test("missing, malformed and unrelated profile links leave no inferred video behind", () => {
  assert.deepEqual(profileReels({}), []);
  assert.deepEqual(profileReels({ video_links: invalid }), []);
  assert.deepEqual(profileReels({ video_links: short, profile_links: [{ label: "Trailer", url: short }] }), []);
  assert.deepEqual(profileReels({ website_url: vimeo }), []);
});

const source = ts.transpileModule(readFileSync(new URL("../components/ExternalShowreel.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;

function load(locale) {
  const modules = {
    react: React, "react/jsx-runtime": jsx, "lucide-react": icons, "next-intl": intlClientFor(locale),
    "@/lib/profile-reels": api, "./ExternalShowreel.module.css": { default: {} },
  };
  const exports = {};
  new Function("require", "exports", source)(name => modules[name], exports);
  return exports.default;
}

test("an empty showreel has no heading, controls, preview or reserved player space", () => {
  assert.equal(renderToStaticMarkup(React.createElement(load("de"), { reels: [], preview: "Unused" })), "");
});

for (const locale of SUPPORTED_LOCALES) test(`${locale}: only provider links and play controls before activation`, () => {
  const reels = profileReels({ video_links: [short, youtube, vimeo] });
  const html = renderToStaticMarkup(React.createElement(load(locale), { reels }));
  assert.equal(html.match(/aria-expanded="false"/g)?.length, 2);
  assert.equal(html.match(/target="_blank" rel="noopener noreferrer"/g)?.length, 2);
  assert.ok(html.includes(`href="${youtube}"`));
  assert.ok(html.includes(`href="${vimeo}"`));
  assert.doesNotMatch(html, /<iframe|<video|<img|<link |youtube-nocookie|player\.vimeo|\{provider\}/i);
});

test("the dedicated company field only accepts Vimeo video links and preserves unlisted playback", () => {
  for (const value of [...invalid, youtube, short, "https://vimeo.com/example-studio"]) {
    assert.equal(api.vimeoShowreel(value), null);
  }
  assert.deepEqual(api.vimeoShowreel(vimeoFrame), profileReels({ video_links: [vimeo] })[0]);
  assert.equal(api.vimeoShowreel("vimeo.com/12345").href, "https://vimeo.com/12345");
});

test("owned titles and ordering survive normalization. Explicit removal overrides all mirrors", () => {
  const rows = [{url: vimeoFrame,title:"  First film  "}, {url:short,title:"Trailer"}];
  const value = api.validateVideoReels(rows);
  assert.deepEqual(value,[{url:vimeo,title:"First film"},{url:youtube,title:"Trailer"}]);
  assert.deepEqual(api.videoReelsForEdit({video_reels:value, video_links:[short]}),value);
  assert.deepEqual(profileReels({video_reels:value,reel_url:short}).map(({href,title})=>[href,title]),
    [[vimeo,"First film"],[youtube,"Trailer"]]);
  assert.deepEqual(profileReels({video_reels:[],reel_url:youtube,showreel_url:vimeo,video_links:[youtube]}),[]);
  assert.deepEqual(api.videoReelsForEdit({video_reels:[],showreel_url:vimeo}),[]);
  assert.deepEqual(api.validateVideoReels([{url:" ",title:""}]),[]);
  assert.deepEqual(api.videoReelsForEdit({reel_url:short,video_links:[youtube,"https://example.org/legacy"]}),
    [{url:youtube,title:""},{url:"https://example.org/legacy",title:""}]);
});

test("reject malformed, oversized, duplicate, unknown and incomplete reel fields",()=>{
  const one={url:youtube,title:"One"};
  for(const value of [null,{},[null],[{...one,title:4}],[{...one,title:"x".repeat(101)}],
    [{...one,url:""}],[{...one,url:"https://example.org"}],[{...one,embed:"no"}],[one,{...one,url:short}],
    Array.from({length:13},(_,i)=>({url:"https://vimeo.com/"+(i+1),title:""}))]) {
    assert.equal(api.validateVideoReels(value),null);
  }
});

for (const locale of SUPPORTED_LOCALES) test(`${locale}: web portfolios keep every destination usable before posters arrive`, () => {
  const Component = load(locale);
  const reels = profileReels({ video_reels: [
    { url: "https://vimeo.com/654", title: "One & Only" },
    { url: vimeo, title: "" },
    { url: short, title: "Trailer" },
    { url: "https://vimeo.com/987", title: "Fourth" },
    { url: "https://vimeo.com/123", title: "Extra" },
  ] });
  for (const owner of [{ profileId: "person", showHeading: false }, { companyId: "company" }]) {
    const html = renderToStaticMarkup(React.createElement(Component, { ...owner, reels }));
    assert.equal(html.includes("<h2"), !!owner.companyId);
    assert.equal(html.match(/data-reel-row/g)?.length, reels.length);
    assert.equal(html.match(/aria-expanded="false"/g)?.length, reels.length);
    assert.equal(html.match(/target="_blank" rel="noopener noreferrer"/g)?.length, reels.length);
    for (const { href } of reels) assert.equal(html.split(`href="${href}"`).length, 2);
    assert.ok(html.indexOf("One &amp; Only") < html.indexOf("Trailer"));
    assert.ok(html.indexOf("Fourth") < html.indexOf("Extra"));
    assert.doesNotMatch(html, /<iframe|<video|<img|<link |youtube-nocookie|player\.vimeo|\{provider\}|\{count\}/i);
  }
});

test("no web portfolio is rendered for an owner with no valid films", () => {
  const Component = load("de");
  for (const owner of [{ profileId: "person" }, { companyId: "company" }]) {
    const reels = profileReels({ video_links: invalid });
    assert.equal(renderToStaticMarkup(React.createElement(Component, { ...owner, reels })), "");
  }
});
