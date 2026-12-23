import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsx from "react/jsx-runtime";
import * as icons from "lucide-react";
import ts from "typescript";
import * as video from "./company-video.ts";
import * as still from "./video-still.ts";

const copy = JSON.parse(readFileSync(new URL("../messages/de.json", import.meta.url))).CompanyVideos;
const modules = {
  "react": React, "react/jsx-runtime": jsx, "lucide-react": icons,
  "next-intl": { useTranslations: () => key => copy[key] },
  "next/link": { default: ({href, children}) => React.createElement("a", {href}, children) },
  "@/components/MediaImage": { default: "img" },
  "@/lib/company-video": video, "@/lib/video-still": still, "./CompanyVideoPortfolio.module.css": { default: {} },
};
for (const file of ["ShowreelThumbnail", "ShowreelPlayer", "CompanyVideoPortfolio"]) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(`../components/companies/${file}.tsx`, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } },
  );
  const exports = {};
  new Function("require", "exports", outputText)(name => modules[name], exports);
  modules["./" + file] = exports;
}
const component = modules["./CompanyVideoPortfolio"];
const render = (videos, compact = false) => renderToStaticMarkup(React.createElement(component.default, { videos, compact }));
const poster = suffix => "/api/media/fixture/" + suffix.repeat(32) + ".webp";
const pair = { title: "Farben", before: poster("1"), after: poster("2") };
const single = { title: "", after: poster("3") };

test("a missing portfolio takes no space, a single film has native, inline controls", () => {
  assert.equal(render([]), "");
  const html = render([single]);
  assert.equal((html.match(/<video /g) ?? []).length, 1);
  assert.ok(html.includes(video.companyClipUrl(single.after)));
  assert.match(html, /<video [^>]*controls=""/);
  assert.match(html, /<video [^>]*playsinline=""/i);
  assert.ok(html.includes(copy.video + " 1"));
  assert.doesNotMatch(html, /autoplay|type="range"|aria-pressed/i);
});

test("only the active pair gets MP4 sources, shared accessible controls and one audible track", () => {
  const html = render([pair, single]);
  const clips = html.match(/<video [^>]*>/g);
  assert.equal(clips.length, 2);
  assert.equal(clips.filter(clip => clip.includes("muted")).length, 1);
  assert.ok(clips.find(clip => clip.includes("muted")).includes(video.companyClipUrl(pair.before)));
  assert.ok(html.includes(video.companyClipUrl(pair.after)));
  assert.ok(!html.includes(video.companyClipUrl(single.after)));
  assert.ok(html.includes(single.after));
  assert.doesNotMatch(html, /autoplay/i);
  for (const key of ["compare", "seek", "play", "mute"]) assert.ok(html.includes('aria-label="' + copy[key] + '"'));
  assert.ok(html.includes('aria-pressed="true"') && html.includes('aria-pressed="false"'));
  assert.equal((html.match(/type="range"/g) ?? []).length, 2);
});

test("the editor reuses the player without a second heading, list or submit action", () => {
  const html = render([pair], true);
  assert.doesNotMatch(html, /<h2|<figcaption|aria-pressed/);
  assert.ok(html.includes(video.companyClipUrl(pair.before)));
  assert.ok(html.includes(video.companyClipUrl(pair.after)));
  for (const button of html.match(/<button [^>]*>/g)) assert.match(button, /type="button"/);
});

test("the featured scene includes its own project, credits and role without starting the reel", () => {
  const videoWithDetails = { ...pair, description:"A lake at night.\nNo dialogue.", project:"Surf & Sky", year:"2026",
    role:"Gaffer", coverTime:1.3, credits:[{name:"Sam", href:"/profile/sam"},{name:"ACME",href:"/companies/acme"},{name:"Jo"}] };
  const html = render([videoWithDetails, {...single,description:"Other film."}]);
  for (const field of [copy.playReel, copy.publicTitle, "A lake at night.", "Surf &amp; Sky", "2026", "Gaffer", "/profile/sam", "/companies/acme", "Jo", "<canvas"]) assert.ok(html.includes(field),field);
  assert.doesNotMatch(html,/Other film|autoplay/i);
  assert.equal((html.match(/<a href=/g) ?? []).length,2);
  assert.doesNotMatch(render([videoWithDetails],true),/Surf|Gaffer|Sam|<canvas/);
});

test("project-only scenes fall back to the project name and omit blank details", () => {
  const html = render([{...single, project:"A quiet place"}]);
  assert.equal((html.match(/>A quiet place</g) ?? []).length,1);
  assert.ok(!html.includes(copy.credits) && !html.includes(copy.playReel));
  assert.doesNotMatch(html, /<ul>|<a |<canvas/);
});
