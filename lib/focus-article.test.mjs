import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import ts from "typescript";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import * as editions from "./focus-editions.ts";
import * as focus from "./focus.ts";
import * as links from "./focus-links.ts";
import * as reels from "./profile-reels.ts";
import * as roles from "./filmRoles.ts";
import {parseFocusContent} from "./focus-server-validation.ts";

const require=createRequire(import.meta.url);
const fixtures=new Map();
const link={default:({href,children})=>React.createElement("a",{href},children)};
const translate=()=>key=>key;
const mocks={
  "@/lib/focus-editions":editions,
  "next-intl/server":{getLocale:()=>"de",getTranslations:translate},
  "next-intl":{useTranslations:translate},"next/navigation":{notFound:()=>assert.fail("Unknown article")},
  "next/link":link,"@/components/ContextBackLink":link,
  "@/components/DirectoryPage":{default:({children})=>children},
  "@/components/focus/SpotlightBlog":{default:({spotlightId})=>React.createElement("section",{"data-blog":spotlightId})},
  "@/components/focus/FocusActions":{default:()=>null},
  "@/components/focus/StoryDetails":{StoryFacts:()=>null},
  // A referenced member has not made their link visible to this visitor.
  "@/components/focus/StoryLinks":{StoryLinks:()=>null},
  "@/components/MediaImage":{default:({src,alt})=>React.createElement("img",{src,alt})},
  "@/lib/focus-server":{getPublicFocus:id=>fixtures.get(id)},"@/lib/public-page-metadata":{},
  "@/lib/focus":focus,"@/lib/focus-links":links,"@/lib/profile-reels":reels,
  "@/lib/filmRoles":roles,"@/lib/departments":{taxonomyLabel:label=>label},
};
function component(path) {
  const source=readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const {outputText}=ts.transpileModule(source,{compilerOptions:{
    jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
  }});
  const mod={exports:{}};
  new Function("require","module","exports",outputText)(
    key=>key.endsWith(".module.css")?{default:{}}:mocks[key]??require(key),mod,mod.exports);
  return mod.exports;
}
mocks["@/components/focus/FocusMedia"]=component("components/focus/FocusMedia.tsx");
mocks["@/components/focus/ArticleTabs"]=component("components/focus/ArticleTabs.tsx");
mocks["@/components/ProfileCardPhoto"]={default:({src})=>React.createElement("img",{src})};
mocks["@/lib/focus-portrait-server"]={focusPortrait:async()=>({image:"/face.webp",location:"Berlin",roles:["Camera"]})};
const Article=component("app/spotlight/[id]/page.tsx").default;
const portrait={kind:"self",title:"Robin West",intro:"Ich mache Ton.",body:"Mein erstes Set war ein Theater."};
async function render(content) {
  const entry=parseFocusContent(content);
  assert.ok(entry,"Example must pass submission validation");
  const id=String(fixtures.size+1);
  fixtures.set(id,{...entry,id,author:"Robin West",profileSlug:"robin",publishedAt:"2026-12-01T00:00:00Z"});
  return renderToStaticMarkup(await Article({params:Promise.resolve({id})}));
}
const text=html=>html.replace(/<[^>]+>/g," ");

test("a short portrait with or without a photo names its author once and retains both actions",async()=>{
  const photo="/api/media/focus/author/"+"a".repeat(32)+".webp";
  for(const photos of [[],[photo]]) {
    const html=await render({...portrait,photos});
    assert.doesNotMatch(html,/<aside\b|<video\b|<iframe\b/);
    assert.equal((html.match(/<img\b/g)??[]).length,photos.length);
    for(const value of [portrait.title,portrait.intro,portrait.body]) assert.equal(text(html).split(value).length,2,value);
    assert.match(html,/href="\/profile\/robin"/);
    assert.match(html,/href="\/melden"/);
  }
});

test("a phase or an invisible reference does not turn a short idea into a two-column story",async()=>{
  const idea={kind:"idea",title:"Der Hafen",intro:"Eine Nacht am Kai."};
  for(const extra of [{phase:"idea"},{body:idea.intro,references:[{kind:"profile",id:"user."+"a".repeat(64),label:"Hidden credit"}]}]) {
    const html=await render({...idea,...extra});
    assert.doesNotMatch(html,/<aside\b|FocusLinks\.title|Hidden credit/);
    if(extra.phase) assert.match(html,/Focus\.phase\.idea/);
    assert.equal(text(html).split(idea.intro).length,2);
  }
});

test("combined stories show selected chapters, both roles and funding once, and retire expired payment links",async()=>{
  const needs=roles.ALL_ROLES.slice(0,2).map(({id})=>({need:id,pay:"paid"}));
  const story={...portrait,title:"Am Kai",kind:"project",kinds:["self","project","script","set","funding"],
    sections:{project:"Ein kurzer Film.",script:"Am Ufer.",set:"  ",funding:"Wir suchen Partner."},
    ...needs[0],needs,goal:5000,raised:0,purpose:"Wir suchen Partner.",
    paypal:"https://paypal.me/Crew",campaign:"https://www.startnext.com/am-kai"};
  for(const expired of [false,true]) {
    const html=await render({...story,until:expired?"2000-01-01":"2099-01-01"});
    const headings=Array.from(html.matchAll(/<h[2-6]\b[^>]*>(.*?)<\/h[2-6]>/gs),match=>text(match[1]).trim());
    assert.equal(headings.filter(h=>/^Focus\.(kind\.)?funding$/.test(h)).length,1);
    assert.ok(!headings.includes("Focus.kind.set"));
    for(const value of [story.body,story.sections.project,story.sections.script,story.sections.funding]) {
      assert.equal(text(html).split(value).length,2,value);
    }
    for(const role of needs) assert.ok(text(html).includes(roles.ROLE_BY_ID[role.need].label));
    for(const url of [story.paypal,story.campaign]) assert.equal(html.includes(url),!expired,url);
  }
});

test("a video application without a poster starts with a play control and a single introduction",async()=>{
  const clip="/api/media/focus/author/"+"a".repeat(32)+".mp4";
  const html=await render({...portrait,body:portrait.intro,videoFirst:true,application:true,clip});
  assert.equal(text(html).split(portrait.intro).length,2);
  assert.match(html,/HomeNews\.playVideo/);
  assert.match(html,/Focus\.write/);
  assert.match(html,/href="\/spotlight\/[^"]+\/kontakt"/);
  assert.doesNotMatch(html,/<aside\b|<video\b|<iframe\b|<img\b/);
});

test("a long introduction collapses without losing text, and the blog mounts only once",async()=>{
  const content={...portrait,body:"Ein neuer Filmtag. ".repeat(40)};
  const html=await render(content);
  assert.match(html,/<details[^>]*><summary><h2>FocusBlog.introduction/);
  assert.equal(text(html).split(content.body.trim()).length,2);
  assert.equal((html.match(/data-blog=/g)??[]).length,1);
  assert.match(html,/href="#blog"/);
});

test("an authorized screenplay gets one direct download and no placeholder is shown without one",async()=>{
  const screenplay="/api/media/focus/author/"+"1".repeat(32)+".pdf";
  const script={kind:"script",title:"Working title",intro:"An introduction",body:""};
  for(const story of [script,{...portrait,kind:focus.focusPrimary(["self","script"]),kinds:["self","script"]}]) {
    const html=await render({...story,screenplay,screenplayAudience:"members"});
    assert.equal(html.split(screenplay).length-1,1);
    assert.match(html,/<a [^>]*download=""[^>]*>.*FocusPdf\.download<\/a>/);
    assert.doesNotMatch(await render(story),/FocusPdf\.|\.pdf|download=/);
  }
});

test("equipment can stand alone or appear once as a practical chapter beside a portrait",async()=>{
  const workshop={...portrait,kind:"equipment",title:"Am Set",body:"Die Nähmaschine im Kostümwagen."};
  const single=await render(workshop);
  assert.match(single,/Focus\.kind\.equipment/);
  assert.equal(text(single).split(workshop.body).length,2);
  assert.doesNotMatch(single,/FocusDesk\.equipmentHint|Focus\.funding|<aside\b/);
  const mixed=await render({...portrait,kinds:["self","equipment"],sections:{equipment:workshop.body}});
  assert.match(mixed,/<h2>Focus\.kind\.equipment<\/h2>/);
  assert.equal(text(mixed).split(workshop.body).length,2);
  assert.equal(text(mixed).split(portrait.body).length,2);
});

test("the published interview keeps old and topic-specific questions paired with their own answers",async()=>{
  const html=await render({...portrait,kind:"script",kinds:["equipment","script"],
    answers:{scriptScene:"Opening dialogue",equipmentSetup:"A needle",scene:"Original scene question"}});
  assert.match(html,/FocusStory.question.equipmentSetup<\/h3><p[^>]*>A needle</);
  assert.match(html,/FocusStory.question.scriptScene<\/h3><p[^>]*>Opening dialogue</);
  assert.match(html,/FocusStory.question.scene<\/h3><p[^>]*>Original scene question</);
  assert.doesNotMatch(html,/FocusStory.question.scriptDraft|FocusStory.question.equipmentLimits/);
});

test("a support request is visible before the pitch and only once",async()=>{
  const html=await render({...portrait,answers:{support:"Looking for production",origin:"Early days"}});
  assert.equal(text(html).split("Looking for production").length,2);
  assert.ok(html.indexOf("Looking for production")<html.indexOf(portrait.intro));
  assert.match(html,/Focus\.wanted/);
});

test("a financing call, story and public portrait are separate panels, without copying a photo onto the project",async()=>{
  const id="entry";
  fixtures.set(id,{id,kind:"funding",kinds:["funding","script","self"],author:"Robin",title:"Project",
    intro:"Original pitch",body:"About the author",answers:{support:"Original request"},
    image:"/poster.webp",publishedAt:"2026-12-01T00:00:00Z",
    editorial:{project:"horrorFilm",request:"productionAndDirection",book:"Book",screenplay:"Script"}});
  const html=renderToStaticMarkup(await Article({params:Promise.resolve({id})}));
  assert.match(html,/<h1[^>]*>.*Focus.seekingFunding.*Project<.*<\/h1>/);
  assert.equal((html.match(/aria-pressed="true"/g)??[]).length,1);
  assert.equal((html.match(/aria-pressed="false"/g)??[]).length,2);
  const [,money,script,portrait]=html.split(/id="topic-(?:funding|script|self)"/);
  assert.match(money,/Original request/);
  assert.match(script,/Original pitch/);
  assert.doesNotMatch(money+script,/poster.webp|face.webp|About the author/);
  assert.match(portrait,/face.webp.*Camera.*Berlin.*poster.webp.*About the author/);
  assert.match(html,/href="\/spotlight\/entry\/kontakt"/);
  assert.doesNotMatch(html,/download=/);
});

test("an expired funding deadline removes the call while keeping the article",async()=>{
  const story={...portrait,kind:"funding",kinds:["funding","self"],purpose:"A short film",goal:2000};
  const html=await render({...story,until:"2000-01-01"});
  assert.doesNotMatch(html,/Focus.seekingFunding/);
  assert.match(html,/A short film/);
});
