import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as focus from "./focus.ts";
import * as browse from "./focus-browse.ts";
import * as profilePhoto from "./profile-photo.ts";
import * as validation from "./focus-server-validation.ts";
import * as links from "./focus-links.ts";
import * as references from "./focus-references.ts";
import * as facts from "./focus-facts.ts";
import * as reels from "./profile-reels.ts";
import * as roles from "./filmRoles.ts";
import { validFormDraftKey } from "./form-draft.ts";

const require = createRequire(import.meta.url);
const localized = namespace => key => namespace ? namespace+"."+key : key;
const mocks = {
  "./ManageReferences":{ManageReferences:()=>null,ProfileMentions:()=>null},
  "next-intl":{useTranslations:localized,useLocale:()=>"de"},
  "next/link":{default:({children,href})=>React.createElement("a",{href},children)},
  "next/dynamic":{default:()=>()=>null},
  "@/lib/focus-facts":facts, "@/lib/focus-references":references, "./ReferenceEditor.module.css":{default:{}},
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
const editor = component("ReferenceEditor");
mocks["./ReferenceEditor"]=editor;
const storyFields=component("StoryFields");
mocks["./StoryFields"]=storyFields;
mocks["./StoryDetails.module.css"]={default:{}};
mocks["./StoryDetails"]=component("StoryDetails");
mocks["@/lib/focus-browse"]=browse;
mocks["@/lib/profile-photo"]=profilePhoto;
mocks["./Focus.module.css"]={default:{}};
mocks["./FocusActions"]={FocusBookmark:()=>React.createElement("button",null,"Save")};
mocks["./ListingCard"]=component("ListingCard");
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

test("a profile or unlisted link stays editable but cannot advertise a playable Vimeo video",()=>{
  const row=fields.proposal({...text,kind:"self",body:"Portrait",image:photo});
  const preview=vimeo=>renderToStaticMarkup(React.createElement(fields.ListingPreview,{
    content:fields.toContent({...row,vimeo}),author:"Alex",
  }));
  const edit=draft=>renderToStaticMarkup(React.createElement(fields.DeskFields,{row:draft,change:()=>{}}));
  for(const vimeo of ["https://vimeo.com/user123456789?fl=pp&fe=sh","https://vimeo.com/12345/private","https://player.vimeo.com/video/12345?h=example"]) {
    const draft={...row,vimeo};
    assert.equal(fields.toContent(draft).vimeo,vimeo);
    assert.equal(fields.validProposal(draft),false);
    assert.doesNotMatch(preview(vimeo),/lucide-play/);
    const form=edit(draft);
    const input=form.match(/<input [^>]*name="vimeo"[^>]*>/)?.[0] ?? "";
    assert.match(input,/aria-invalid="true"/);
    assert.match(input,/aria-describedby="[^"]+-hint"/);
    assert.match(form,/FocusShow.vimeoDirect FocusShow.vimeoOptional/);
    assert.doesNotMatch(edit({...draft,videoFirst:true}),/FocusShow.vimeoOptional/);
  }
  assert.ok(fields.validProposal(row));
  assert.doesNotMatch(preview(""),/lucide-play/);
  for(const vimeo of ["https://vimeo.com/12345?fl=pp&fe=sh","https://player.vimeo.com/video/12345"]) {
    assert.ok(fields.validProposal({...row,vimeo}));
    assert.equal(fields.toContent({...row,vimeo}).vimeo,"https://vimeo.com/12345");
    assert.match(preview(vimeo),/lucide-play/);
    assert.doesNotMatch(edit({...row,vimeo}),/aria-invalid="true"/);
  }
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

function queue({admin=false,status="new",approvedAt,media={},otherStatus,highlight=false}={}) {
  const entry={id:"example",author:"Member",revision:2,status,approvedAt,highlight,messages:[],
    content:{...text,kind:"script",...media},profileSlug:"member",updatedAt:"2026-12-27T20:00:00Z"};
  const initial=otherStatus?[entry,{...entry,id:"previous",status:otherStatus}]:[entry];
  return renderToStaticMarkup(React.createElement(DeskQueue,{admin,accountId:"member",initial}));
}
test("all approved releases offer one-click publication in Spotlight and on the homepage",()=>{
  const first={admin:true,status:"ok",approvedAt:"2026-12-27T20:00:00Z"};
  const checked=/<input[^>]*type="checkbox"[^>]*checked/;
  assert.match(queue(first),checked);
  assert.match(queue(first),/FocusDesk.highlight.*nav.home/);
  assert.doesNotMatch(queue({...first,admin:false}),/FocusDesk.highlight/);
  assert.doesNotMatch(queue({...first,approvedAt:undefined}),checked);
  for (const otherStatus of ["planned","live"]) {
    assert.match(queue({...first,otherStatus}),checked);
    assert.match(queue({...first,otherStatus}),/AppShots.publish · Focus.title \+ nav.home/);
    assert.match(queue({...first,otherStatus,highlight:true}),checked);
    assert.doesNotMatch(queue({...first,status:otherStatus}),checked);
  }
});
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

const selected = [
  {kind:"profile",id:"author."+"a".repeat(64),label:"Lee Example",role:"Regie"},
  {kind:"project",id:"existing-project",label:"Über den Fluss"},
  {kind:"external",url:"https://portfolio.com/short",label:"Making-of"},
];

test("the references in a submission remain structured and unchanged through editorial review",()=>{
  const content={...text,kind:"idea",references:selected};
  const draft=fields.proposal(content);
  assert.deepEqual(fields.toContent(draft),content);
  assert.deepEqual(fields.toContent(fields.proposal(fields.toContent(draft))),content);
  assert.ok(fields.validProposal(draft));
  assert.ok(!fields.validProposal({...draft,references:[...selected,selected[0]]}));
  assert.ok(!Object.hasOwn(fields.toContent({...draft,references:[]}),"references"));
  assert.ok(!Object.hasOwn(fields.toContent(fields.proposal({...text,kind:"project"},"source")),"references"));
});

test("oversized multilingual submissions are blocked before review",()=>{
  const references=Array.from({length:30},(_,n)=>({kind:"external",label:"漢".repeat(180),role:"語".repeat(80),url:"https://portfolio.com/"+n+"/"+"x".repeat(460)}));
  const draft=fields.proposal({...text,body:"映".repeat(2800),kind:"project",references});
  assert.equal(draft.references.length,30);
  assert.ok(!fields.validProposal(draft));
  assert.ok(fields.validProposal({...draft,references:references.slice(0,3)}));
});

test("members can add themselves and editors cannot claim the author's place",()=>{
  for(const allowSelf of [true,false]) {
    const html=renderToStaticMarkup(React.createElement(editor.default,{accountId:"member",allowSelf,value:selected,onChange:()=>{}}));
    assert.equal(html.includes("FocusLinks.self"),allowSelf);
    assert.match(html,/FocusLinks.role/);
    assert.match(html,/Contacts.removeShort/);
    assert.match(html,/Regie/);
  }
});

test("member and editorial previews show the exact credit, internal resolver and external address",()=>{
  for(const admin of [true,false]) {
    const html=queue({admin,status:"pending",media:{references:selected}});
    assert.match(html,/\/api\/focus\/targets\/open\?kind=project&amp;id=existing-project/);
    assert.match(html,/Regie/);
    assert.match(html,/https:\/\/portfolio.com\/short/);
    assert.match(html,/noopener noreferrer/);
    assert.doesNotMatch(html,/FocusLinks.self/);
  }
  const raw=renderToStaticMarkup(React.createElement(editor.ReferencePreview,{value:[{kind:"external",url:"javascript:alert(1)",label:"Broken"}]}));
  assert.doesNotMatch(raw,/javascript:/);
});

test("combining and removing formats retains the chosen order and the project's phase",()=>{
  let row=fields.proposal({...text,kind:"company",body:"About the film"});
  const toggle=kind=>{row={...row,...storyFields.toggleKind(row,kind)};};
  toggle("idea");
  toggle("script");
  assert.equal(row.kind,"idea");
  assert.equal(row.phase,"idea");
  row.phase="dreh";
  toggle("set");
  toggle("idea");
  assert.deepEqual(row.kinds,["company","script","set"]);
  assert.equal(row.kind,"script");
  assert.equal(row.phase,"dreh");
  row.goal="500";
  toggle("script");
  const plain=fields.toContent(row);
  assert.equal(plain.kind,"company");
  assert.ok(!Object.hasOwn(plain,"phase") && !Object.hasOwn(plain,"goal"));
  toggle("funding");
  assert.equal(fields.toContent(row).goal,500);
  assert.equal(row.phase,"dreh");
  toggle("set"); toggle("funding");
  assert.deepEqual(fields.toContent(row),{...text,kind:"company",body:"About the film"});
});

test("the detail form combines film, screenplay and portrait requirements",()=>{
  const mixed=fields.proposal({...text,kind:"script",kinds:["self","film","script"]});
  const html=renderToStaticMarkup(React.createElement(fields.DeskFields,{row:mixed,change:()=>{}}));
  assert.match(html,/name="body"[^>]*required/);
  assert.match(html,/required[^>]*name="vimeo"|name="vimeo"[^>]*required/);
  assert.equal((html.match(/aria-pressed="true"/g)??[]).length,3);
  assert.match(html,/FocusStory.question.selfStart/);
  assert.match(html,/name="answer-scriptScene"/);
  assert.match(html,/name="answer-filmScene"/);
  assert.doesNotMatch(html,/name="answer-(scene|equipmentTask)"/);
  assert.match(html,/ProjectPhase.label/);
  assert.match(html,/FocusDesk.goal/);
  const short=fields.proposal({...text,kind:"idea",kinds:["idea","script"]});
  const pitch=renderToStaticMarkup(React.createElement(fields.DeskFields,{row:short,change:()=>{}}));
  assert.doesNotMatch(pitch,/name="body"[^>]*required/);
});

test("the author gets questions for each selected topic and one shared request",()=>{
  for(const kind of focus.FOCUS_KINDS) {
    const row=fields.proposal({...text,kind});
    const html=renderToStaticMarkup(React.createElement(storyFields.Interview,{row,change:()=>{}}));
    const ids=Array.from(html.matchAll(/name="answer-(\w+)"/g),match=>match[1]);
    assert.deepEqual(ids,kind==="other"?focus.FOCUS_GENERAL_QUESTIONS:[...focus.FOCUS_KIND_QUESTIONS[kind],"support"]);
  }
});

test("removing a topic keeps its answer in the private draft only, including after a reload",()=>{
  const row=fields.proposal({...text,body:"Story",kind:"script",kinds:["script","equipment"],
    answers:{scriptConflict:"The hero wants to fly",equipmentTask:"Private tool notes",origin:"Legacy answer",support:"Advice"}});
  const changed={...row,...storyFields.toggleKind(row,"equipment")};
  const recovered={...changed,...storyFields.restoreStory(changed)};
  const html=renderToStaticMarkup(React.createElement(storyFields.Interview,{row:recovered,change:()=>{}}));
  assert.match(html,/FocusStory.question.origin/);
  assert.doesNotMatch(html,/equipmentTask|Private tool notes/);
  const content=fields.toContent(recovered);
  assert.deepEqual(content.answers,{scriptConflict:"The hero wants to fly",origin:"Legacy answer",support:"Advice"});
  for(const admin of [true,false]){
    const review=queue({admin,status:"pending",media:content});
    assert.match(review,/FocusStory.question.scriptConflict.*The hero wants to fly/);
    assert.match(review,/FocusStory.question.origin.*Legacy answer/);
    assert.doesNotMatch(review,/equipmentTask|Private tool notes/);
  }
  const back={...recovered,...storyFields.toggleKind(recovered,"equipment")};
  assert.deepEqual(fields.toContent(back).answers,row.answers);
  const combined=renderToStaticMarkup(React.createElement(storyFields.Interview,{row:back,change:()=>{}}));
  assert.equal(combined.match(/name="answer-support"/g).length,1);
  assert.match(combined,/name="answer-equipmentTask"[^>]*>Private tool notes/);
});

test("draft recovery accepts legacy selections and ignores invalid roles, formats or interview text",()=>{
  const row=fields.proposal({...text,kind:"project"});
  const [a,b]=roles.ALL_ROLES;
  const recovered=storyFields.restoreStory({...row,kinds:[],need:a.id,pay:"partner",extraNeeds:[null,{need:b.id,pay:"bad"},{need:a.id,pay:"paid"},{need:"constructor"}],
    answers:{origin:"Our first take",scene:[],missing:"Never show this"}});
  assert.deepEqual(recovered,{kinds:["project"],kind:"project",need:a.id,pay:"partner",extraNeeds:[{need:b.id,pay:""}],answers:{origin:"Our first take"}});
  const restored=storyFields.restoreStory({...row,kinds:["company","unknown","idea","company"]});
  assert.equal(restored.kind,"idea");
  assert.deepEqual(restored.kinds,["company","idea"]);
});

test("each role keeps its own compensation, also after a removal, and private answers stay out",()=>{
  const needs=roles.ALL_ROLES.slice(0,3).map((item,i)=>({need:item.id,pay:focus.FOCUS_PAY[i]}));
  const content={...text,kind:"idea",kinds:["idea","script"],...needs[0],needs,
    facts:[{type:"award",name:"Film Award"}],answers:{scene:"Our scene",origin:"First day"}};
  const draft=fields.proposal(content);
  draft.answers={...draft.answers,team:" ",unknown:"not for publication"};
  assert.deepEqual(fields.toContent(draft),content);
  assert.ok(fields.validProposal(draft));
  const changed={...draft,...storyFields.assignRoles(needs.slice(1))};
  const output=fields.toContent(changed);
  assert.deepEqual(output.needs,needs.slice(1));assert.equal(output.need,needs[1].need);assert.equal(output.pay,needs[1].pay);
  const single=fields.toContent({...draft,...storyFields.assignRoles([needs[2]])});
  assert.equal(single.need,needs[2].need);assert.equal(single.pay,needs[2].pay);assert.ok(!Object.hasOwn(single,"needs"));
  const hidden=fields.toContent({...draft,...fields.chooseKind("company")});
  for(const field of ["needs","need","pay"]) assert.ok(!Object.hasOwn(hidden,field));
  for(const admin of [false,true]) {
    const html=queue({admin,status:"pending",media:output});
    assert.match(html,/Our scene/);assert.match(html,/First day/);assert.match(html,/Film Award/);
    assert.match(html,/Focus.pay.voluntary/);assert.match(html,/Focus.pay.partner/);
    assert.ok(!html.includes("not for publication"));
  }
});

test("every non-empty combination of Spotlight formats can be saved and re-opened in order",()=>{
  for(let mask=1;mask<2**focus.FOCUS_KINDS.length;mask++){
    const chosen=focus.FOCUS_KINDS.filter((_,i)=>mask & (1<<i));
    const row=fields.proposal({...text,body:"Our story"});
    for(const kind of chosen) Object.assign(row,storyFields.toggleKind(row,kind));
    if(chosen.includes("film")) row.clip=clip;
    const content=fields.toContent(row);
    const primary=chosen.find(k=>["idea","script","project","funding"].includes(k))??chosen[0];
    assert.equal(content.kind,primary);
    assert.deepEqual(content.kinds,chosen.length>1?chosen:undefined);
    assert.deepEqual(validation.parseFocusContent(content),content);
    assert.deepEqual(fields.toContent(fields.proposal(content)),content);
  }
});

test("a shared portrait, idea and script keeps its representation, screening and award details",()=>{
  const entries=[
    {type:"agency",name:"Studio West",detail:"Representation",url:"https://portfolio.com/agency"},
    {type:"screening",name:"Kino West",detail:"Berlin",date:"2027-02-28",time:"19:15"},
    {type:"award",name:"Short Festival",detail:"Cinematography",date:"2026",result:"winner"},
  ];
  const row=fields.proposal({...text,body:"Three perspectives",kind:"idea",kinds:["self","idea","script"],facts:entries});
  assert.ok(fields.validProposal(row));
  assert.deepEqual(fields.toContent(row).facts,entries);
  const preview=queue({admin:true,status:"review",media:fields.toContent(row)});
  assert.match(preview,/Studio West/);assert.match(preview,/2027-02-28T19:15/);
  assert.match(preview,/Short Festival/);assert.match(preview,/FocusFacts.winner/);
  assert.match(preview,/href="https:\/\/portfolio.com\/agency"/);
  const snapshot=facts.parseFocusFacts(entries,true);
  assert.deepEqual(fields.toContent({...row,facts:snapshot}).facts,entries);
  const unfinished=facts.parseFocusFacts([{type:"screening",name:"Kino"}],true);
  assert.equal(unfinished[0].name,"Kino");
  assert.ok(!fields.validProposal({...row,facts:unfinished}));
  assert.ok(!fields.validProposal({...row,body:""}));
  assert.ok(fields.validProposal({...row,...storyFields.toggleKind(row,"self"),body:""}));
});

test("the role picker supports twelve individual choices and restores partial work privately",()=>{
  const items=roles.ALL_ROLES.slice(0,13).map(({id},i)=>({need:id,pay:focus.FOCUS_PAY[i%3]}));
  const row=fields.proposal({...text,kind:"script"});
  const atLimit={...row,...storyFields.assignRoles(items.slice(0,12))};
  assert.ok(fields.validProposal(atLimit));
  assert.deepEqual(fields.toContent(atLimit).needs,items.slice(0,12));
  const extra={...row,...storyFields.assignRoles(items)};
  assert.ok(!fields.validProposal(extra));
  assert.deepEqual(storyFields.draftRoles(storyFields.restoreStory(extra)),items.slice(0,12));
  const pending={...atLimit,extraNeeds:[{...items[1],pay:""}]};
  assert.ok(!fields.validProposal(pending));
  assert.deepEqual(storyFields.restoreStory(pending).extraNeeds,pending.extraNeeds);
});

test("a creator's separate idea and script survive editing but deselected sections stay private",()=>{
  const content={...text,kind:"idea",kinds:["self","idea","script"],body:"About the creator",
    sections:{idea:"The premise",script:"A new draft"}};
  const draft=fields.proposal(content);
  assert.deepEqual(fields.toContent(draft),content);
  assert.ok(fields.validProposal(draft));
  const restored=fields.proposal(fields.toContent(draft));
  const withoutScript={...restored,...storyFields.toggleKind(restored,"script")};
  assert.deepEqual(fields.toContent(withoutScript).sections,{idea:"The premise"});
  assert.equal(withoutScript.sections.script,"A new draft");
  assert.deepEqual(fields.toContent({...withoutScript,...storyFields.toggleKind(withoutScript,"script")}),content);
  const withoutIdea={...withoutScript,...storyFields.toggleKind(withoutScript,"idea")};
  assert.ok(!Object.hasOwn(fields.toContent(withoutIdea),"sections"));
  const untrusted={...draft,sections:{company:"Private company",idea:" ",script:" The script ",self:"Private"}};
  assert.deepEqual(fields.toContent(untrusted).sections,{script:"The script"});
  for(const admin of [true,false]) {
    const shown=queue({admin,status:"pending",media:fields.toContent(restored)});
    assert.match(shown,/The premise/);assert.match(shown,/A new draft/);assert.match(shown,/About the creator/);
    assert.doesNotMatch(queue({admin,status:"pending",media:fields.toContent(withoutScript)}),/A new draft/);
  }
});

test("application details and video promotion are independently opt-in and re-open with the same values",()=>{
  const content={...text,kind:"self",body:"An introduction",application:true,videoFirst:true,clip,
    expertise:"Remote camera work",availableFor:"Short films this autumn"};
  const draft=fields.proposal(content);
  assert.equal(draft.videoFirst,true);assert.equal(draft.application,true);
  assert.deepEqual(fields.toContent(draft),content);
  assert.deepEqual(fields.toContent(fields.proposal(fields.toContent(draft))),content);
  assert.ok(fields.validProposal(draft));
  assert.ok(!fields.validProposal({...draft,clip:""}));
  assert.ok(fields.validProposal({...draft,clip:"",vimeo:"https://vimeo.com/12345"}));
  assert.equal(fields.toContent({...draft,body:""}).body,text.intro);
  const hidden=fields.toContent({...draft,application:false});
  for(const key of ["expertise","availableFor","application"]) assert.ok(!Object.hasOwn(hidden,key));
  assert.equal(hidden.videoFirst,true);
  assert.ok(!Object.hasOwn(fields.toContent({...draft,videoFirst:false}),"videoFirst"));
  const form=renderToStaticMarkup(React.createElement(fields.DeskFields,{row:draft,change:()=>{}}));
  for(const key of ["application","videoFirst"]) assert.match(form,new RegExp('name="'+key+'"[^>]*checked'));
  const shown=queue({admin:false,status:"pending",media:content});
  assert.match(shown,/Remote camera work/);assert.match(shown,/Short films this autumn/);
  assert.doesNotMatch(queue({admin:true,status:"review",media:hidden}),/Remote camera work|Short films this autumn/);
});

const screenplay="/api/media/focus/author/"+"d".repeat(32)+".pdf";

test("a screenplay follows the script selection only, including mixed portraits and private drafts",()=>{
  const mixed={...text,body:"My film",kind:focus.focusPrimary(["self","script"]),kinds:["self","script"]};
  for(const screenplayAudience of focus.FOCUS_SCREENPLAY_AUDIENCES) {
    const content={...mixed,screenplay,screenplayAudience};
    const draft=fields.proposal(content);
    assert.deepEqual(fields.toContent(draft),content);
    assert.ok(fields.validProposal(draft),screenplayAudience);
    assert.deepEqual(fields.toContent({...draft,...fields.chooseKind("self")}),{...text,kind:"self",body:"My film"});
    assert.deepEqual(fields.toContent({...draft,screenplay:""}),mixed);
    const html=renderToStaticMarkup(React.createElement(fields.DeskFields,{row:draft,change:()=>{}}));
    assert.match(html,/FocusPdf\.download/);
    assert.match(html,/FocusPdf\.remove/);
    assert.doesNotMatch(html,/type="file"|<option[^>]*value="private"/);
  }
  assert.equal(fields.proposal().screenplayAudience,"private");
});

test("the editorial preview and the member's approval show the exact download audience",()=>{
  const media={screenplay,screenplayAudience:"writers"};
  const preview=queue({status:"review",admin:true,media});
  assert.ok(preview.includes('href="'+screenplay+'"'));
  assert.match(preview,/FocusPdf\.writers/);
  assert.match(preview,/FocusPdf\.roles/);
  assert.doesNotMatch(preview,/FocusPdf\.consent/);
  const approval=queue({status:"pending",media});
  assert.match(approval,/FocusDesk\.approval.*FocusPdf\.writers.*FocusPdf\.consent/);
  for(const status of ["archive","no"]) assert.doesNotMatch(queue({admin:true,status,media}),/\.pdf|FocusPdf/);
  assert.doesNotMatch(queue({status:"pending"}),/FocusPdf/);
});

test("a private draft has a resume link without an empty submissions panel or a review notice",()=>{
  for(const draftTitle of ["","Project draft"]) {
    const html=renderToStaticMarkup(React.createElement(DeskQueue,{admin:false,accountId:"member",initial:[],draftTitle}));
    assert.match(html,/FocusPdf\.draft/);
    assert.match(html,/FocusPdf\.next/);
    assert.match(html,/href="\/spotlight\/einreichen"[^>]*>FocusPdf\.continue/);
    assert.doesNotMatch(html,/FocusDesk\.next|Ui\.text_6df7e9f71b5f9a/);
  }
});

test("the equipment prompt follows the story or its own optional chapter and never enters the submitted text",()=>{
  const form=row=>renderToStaticMarkup(React.createElement(fields.DeskFields,{row,change:()=>{}}));
  const entry={...text,kind:"equipment",body:"How we lit the set"};
  const row=fields.proposal(entry);
  assert.ok(fields.validProposal(row));
  assert.match(form(row),/FocusDesk\.equipmentHint<\/small><textarea[^>]*name="body"/);
  assert.doesNotMatch(form(row),/section-equipment|FocusDesk\.goal/);
  assert.deepEqual(fields.toContent(row),entry);
  const mixed=fields.proposal({...entry,kind:"self",kinds:["self","equipment"],sections:{equipment:"A small LED"}});
  const html=form(mixed);
  assert.equal(html.split("FocusDesk.equipmentHint").length,2);
  assert.match(html,/FocusDesk\.equipmentHint<\/small><textarea[^>]*name="section-equipment"/);
  assert.deepEqual(validation.parseFocusContent(fields.toContent(mixed))?.sections,mixed.sections);
  const plain={...mixed,...storyFields.toggleKind(mixed,"equipment")};
  assert.doesNotMatch(form(plain),/FocusDesk\.equipmentHint|section-equipment/);
  assert.equal(fields.toContent(plain).sections,undefined);
  assert.deepEqual(storyFields.restoreStory(mixed).kinds,["self","equipment"]);
});

test("cover choices and listing preview keep the selected image through saving and review",()=>{
  const other=photo.replace("a".repeat(32),"d".repeat(32));
  const project="/api/media/profile-media/author/"+"e".repeat(32)+".webp";
  const content={kind:"funding",...text,body:"PRIVATE BODY",photos:[photo,other],image:other,
    answers:{support:"A producer",origin:"PRIVATE INTERVIEW"},purpose:"Recording studio"};
  const row=fields.proposal(content,"project");
  const sources={author:"Alex",images:[project],projects:[{id:"project",title:"Film",image:project}]};
  const html=renderToStaticMarkup(React.createElement(fields.DeskFields,{row,sources,change:()=>{}}));
  const choices=html.split('data-cover-choices=""')[1].split("</fieldset>")[0];
  assert.equal(choices.split('aria-pressed=').length-1,3);
  assert.equal(choices.split('aria-pressed="true"').length-1,1);
  assert.match(choices,/Schools.cover 2"[^>]*aria-pressed="true"/);
  assert.equal(choices.split(project).length-1,1);
  const submitted=validation.parseFocusContent(fields.toContent(row));
  assert.ok(submitted);
  assert.deepEqual(submitted.photos,[photo,other]);
  assert.equal(submitted.image,other);
  const preview=renderToStaticMarkup(React.createElement(fields.ListingPreview,{content:submitted,author:"Alex"}));
  const card=browse.focusCard({...submitted,author:"Alex",id:"real-entry",highlight:false});
  const listed=renderToStaticMarkup(React.createElement(mocks["./ListingCard"].default,{item:card,tab:"funding",marks:{}}));
  const copy=markup=>markup.split("<article")[1].replace(/^.*?>/,"").replace(/<button.*?<\/button>/gs,"").replace(/<[^>]*>/g,"").trim();
  assert.equal(copy(preview),copy(listed));
  assert.match(preview,/A producer/);
  assert.ok(preview.includes(other) && !preview.includes(photo));
  assert.match(preview,/Focus.discover/);
  assert.doesNotMatch(preview.split("<article")[1],/PRIVATE|href=|<button|<input|<form/);
  assert.match(listed,/href="\/spotlight\/real-entry"/);
});

test("the draft preview handles empty or incomplete fields without exposing a file or unchosen image",()=>{
  const preview=content=>renderToStaticMarkup(React.createElement(fields.ListingPreview,{content,author:"Alex"}));
  assert.equal(preview({}),"");
  const script={...text,kind:"script",screenplay:"private.pdf",screenplayAudience:"private",
    needs:[{need:"unknown",pay:""}],facts:[{type:"screening",name:"Incomplete",date:"9999-99-99"}]};
  assert.doesNotMatch(preview(script),/private.pdf|Incomplete|unknown|NaN/);
  assert.ok(preview({...script,photos:[photo]}).includes(photo));
  assert.ok(!preview(script).includes(photo));
  const legacy=preview({...script,image:photo});
  assert.ok(legacy.includes(photo));
});

const publicList=()=>{
  const marks={saved:[],failed:false};
  mocks["./FocusActions"].useSavedFocus=()=>marks;
  mocks["@/components/DirectoryChoices"]={default:()=>null};
  mocks["@/lib/use-native-app-appearance"]={useNativeAppAppearance:()=>false};
  mocks["@/lib/use-view-state"]={useViewState:(_key,initial)=>[initial,()=>{}]};
  return component("FocusBrowse");
};
const homeStory={...text,id:"movie",kind:"funding",author:"Writer",highlight:true,
  editorial:{request:"wantedText"},authorPhoto:{src:photo},support:"Financing details",image:"other-work.webp"};
const portraitStory={id:"profile",kind:"self",author:"Creator",title:"Portrait title",intro:"Full biography",highlight:true};

test("the homepage fills the free cell with a single linked plus without displacing a fourth story",()=>{
  const {HomeSpotlight}=publicList();
  for(const count of [0,1,2,3,4,5]) {
    const items=Array.from({length:count},(_,index)=>({...portraitStory,id:String(index)}));
    const html=renderToStaticMarkup(React.createElement(HomeSpotlight,{items}));
    assert.equal(html.match(/href="\/spotlight\/einreichen"/g)?.length,1);
    assert.equal(html.match(/<article /g)?.length??0,count);
    assert.equal(html.match(/>Save<\/button>/g)?.length??0,count);
    const link=html.match(/<a href="\/spotlight\/einreichen">([\s\S]*?)<\/a>/)[1];
    assert.match(link,/FocusInvitation.submit/);
    assert.equal(link.includes("lucide-plus"),count%2===1);
    assert.equal(link.includes("FocusInvitation.title"),count%2===1);
    assert.equal(html.includes("FocusInvitation.intro"),count===0);
    assert.doesNotMatch(html,/Full biography/);
    if(count) assert.ok(html.lastIndexOf("</article>")<html.indexOf('href="/spotlight/einreichen"'));
  }
});

test("compact previews use only approved media, titles and bylines, with no pitch or contact actions",()=>{
  const {HomeSpotlight,default:Discover}=publicList();
  for(const List of [HomeSpotlight,Discover]) {
    for(const authorPhoto of [homeStory.authorPhoto,undefined]) {
      const items=[portraitStory,{...homeStory,authorPhoto}];
      const html=renderToStaticMarkup(React.createElement(List,{items}));
      const card=html.match(/<article [^>]*data-compact="true"[^>]*><a href="\/spotlight\/movie">[\s\S]*?<\/article>/)?.[0];
      assert.ok(card);
      assert.match(card,/Focus.seekingFunding/);
      assert.match(card,/A working title/);
      assert.match(card,/>Writer</);
      assert.match(card,/>Save<\/button>/);
      assert.equal(card.includes(photo),!!authorPhoto);
      assert.doesNotMatch(card,/other-work|filmPitch|Financing details|A short pitch|Focus.wanted|\/profil|\/kontakt/);
    }
  }
});
