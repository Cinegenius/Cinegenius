import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as focus from "./focus.ts";
import * as validation from "./focus-server-validation.ts";
import * as links from "./focus-links.ts";
import * as reels from "./profile-reels.ts";
import * as roles from "./filmRoles.ts";
import { validFormDraftKey } from "./form-draft.ts";

const require = createRequire(import.meta.url);
const localized = namespace => key => namespace ? namespace+"."+key : key;
const mocks = {
  "next-intl":{useTranslations:localized,useLocale:()=>"de"},
  "next/link":{default:({children,href})=>React.createElement("a",{href},children)},
  "next/dynamic":{default:()=>()=>null},
  "@/lib/focus":focus, "@/lib/focus-server-validation":validation, "@/lib/focus-links":links,
  "@/lib/profile-reels":reels, "@/lib/filmRoles":roles, "@/lib/departments":{taxonomyLabel:value=>value},
  "@/lib/use-form-draft":{useUnsavedForm:()=>{}}, "@/contexts/FormDraftContext":{useFormNavigation:()=>({})},
  "@/components/MediaImage":{default:props=>props.src}, "./FocusMedia":{default:props=>[props.image,...(props.photos??[]),props.clip,props.vimeo].join(",")},
  "./FocusUploads":{default:()=>null}, "./Desk.module.css":{default:{}},
};
function component(name) {
  const file = readFileSync(new URL("../components/focus/"+name+".tsx",import.meta.url),"utf8");
  const {outputText,diagnostics} = ts.transpileModule(file,{compilerOptions:{
    jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
  },reportDiagnostics:true});
  assert.equal(diagnostics?.length,0);
  const mod={exports:{}};
  new Function("require","module","exports",outputText)(k=>Object.hasOwn(mocks,k)?mocks[k]:require(k),mod,mod.exports);
  return mod.exports;
}
const fields = component("DeskFields");
mocks["./DeskFields"]=fields;
const DeskQueue=component("DeskQueue").default;
const text={title:"A working title",intro:"A short pitch",body:""};
const photo="/api/media/focus/author/"+"a".repeat(32)+".webp";
const clip="/api/media/focus/author/"+"b".repeat(32)+".mp4";

test("a member's private draft is separate from older invitations and from other accounts",()=>{
  assert.ok(validFormDraftKey("focus:new"));
  assert.ok(validFormDraftKey("journal:portrait"));
  for(const key of ["focus:admin","focus:123","focus:new:other","focus:mine"]) assert.ok(!validFormDraftKey(key));
});

test("an idea or screenplay needs just a title and an introduction, even when gathering a team and funding together",()=>{
  for(const kind of ["script","idea"]) {
    const row=fields.proposal({...text,kind});
    assert.ok(fields.validProposal(row));
    assert.ok(!fields.validProposal({...row,title:" "}));
    assert.ok(fields.validProposal({...row,goal:"1000",raised:"0",need:roles.ALL_ROLES[0].id,pay:"partner",paypal:"https://paypal.me/Crew"}));
    assert.ok(!fields.validProposal({...row,goal:"100",raised:"101"}));
    assert.ok(!fields.validProposal({...row,need:roles.ALL_ROLES[0].id}));
  }
  assert.ok(!fields.validProposal(fields.proposal({...text,kind:"self"})));
});

test("changing a draft category never submits invisible requests, money, or wizard state",()=>{
  const original={...text,kind:"funding",goal:200,raised:100,paypal:"https://paypal.me/Crew",need:roles.ALL_ROLES[0].id,pay:"partner",year:2027,body:"Story"};
  const row=fields.proposal(original,"source-id");
  assert.deepEqual(fields.toContent(row),original);
  assert.deepEqual(fields.toContent({...row,...fields.chooseKind("company")}),{...text,kind:"company",body:"Story"});
});

test("film submissions need a playable clip or Vimeo, and retain the exact submitted assets",()=>{
  const row=fields.proposal({...text,body:"Story",kind:"film",image:photo,photos:[photo]});
  assert.ok(!fields.validProposal(row));
  assert.ok(fields.validProposal({...row,clip}));
  assert.ok(fields.validProposal({...row,vimeo:"https://vimeo.com/12345"}));
  assert.deepEqual(fields.toContent({...row,clip}).photos,[photo]);
  assert.ok(!fields.validProposal({...row,clip:"https://example.com/private.mp4"}));
});

test("project import only offers the chosen project's image and the account's own photos",()=>{
  const project={id:"p",title:"Ready",intro:"About",image:photo,phase:"dreh"};
  assert.deepEqual(fields.availableImages({images:[],projects:[project]},"other"),[]);
  assert.deepEqual(fields.availableImages({images:[],projects:[project]},"p"),[photo]);
  const imported=fields.fromProject(project,"project");
  assert.equal(imported.projectId,"p");
  assert.equal(imported.phase,"dreh");
  assert.ok(!("rights" in imported));
});

function queue({admin=false,status="new",approvedAt,media={}}={}) {
  const entry={id:"example",author:"Member",revision:2,status,approvedAt,highlight:false,messages:[],
    content:{...text,kind:"script",...media},profileSlug:"member",updatedAt:"2026-12-27T20:00:00Z"};
  return renderToStaticMarkup(React.createElement(DeskQueue,{admin,initial:[entry]}));
}
test("editorial preview, final member permission and publication are distinct actions",()=>{
  assert.match(queue({admin:true,status:"review"}),/FocusDesk.sendPreview/);
  assert.doesNotMatch(queue({status:"sent"}),/FocusDesk.approval/);
  assert.match(queue({status:"pending"}),/FocusDesk.approval/);
  assert.doesNotMatch(queue({admin:true,status:"pending"}),/FocusDesk.approval/);
  for (const status of focus.FOCUS_STATUSES) {
    assert.doesNotMatch(queue({admin:true,status}),/AppShots.publish/);
    assert.doesNotMatch(queue({status,approvedAt:"2026-12-27T20:00:00Z"}),/AppShots.publish/);
  }
  assert.match(queue({admin:true,status:"ok",approvedAt:"2026-12-27T20:00:00Z"}),/AppShots.publish/);
  assert.doesNotMatch(queue({status:"archive"}),/OrganizationAccess.withdraw/);
});

test("admin queues never request a withdrawn or rejected member’s private media",()=>{
  const media={image:photo,photos:[photo],clip,vimeo:"https://vimeo.com/12345"};
  for (const status of ["archive","no"]) {
    const admin=queue({status,admin:true,media});
    assert.doesNotMatch(admin,/api\/media|vimeo\.com/);
    assert.match(queue({status,media}),/api\/media/);
  }
  assert.match(queue({status:"review",admin:true,media}),/api\/media/);
});
