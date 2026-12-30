import test from "node:test";
import assert from "node:assert/strict";
import {parseFocusCommand,parseFocusContent,publicFocusProjection} from "./focus-server-validation.ts";
import {FOCUS_KINDS, FOCUS_GENERAL_QUESTIONS, FOCUS_KIND_QUESTIONS, focusPrimary, focusQuestions} from "./focus.ts";
import {ALL_ROLES} from "./filmRoles.ts";
import {parseFocusFacts} from "./focus-facts.ts";
import {parseFocusReferences,normalizeFocusExternal} from "./focus-references.ts";

const basic={title:"Licht",kind:"self",intro:"Wer wir sind",body:"Vom Set"};
const screening={type:"screening",name:"Kino am Park",date:"2028-02-29",time:"20:30",detail:"Licht · Berlin",url:"https://kino.de/program"};
const award={type:"award",name:"Nord",date:"2026",result:"nominee",detail:"Licht · Kamera"};
const agency={type:"agency",name:"Süd",detail:"Film / Europa",url:"https://agency.at/"};
const refs=[{kind:"external",label:"Team",url:"https://team.at/about"}];
const roles=ALL_ROLES.slice(0,12).map((role,i)=>({need:role.id,pay:i%2?"paid":"voluntary"}));
const story={...basic,kind:"idea",kinds:["self","idea","script","company"],sections:{idea:"Wohnmobil",script:"Exposé",company:"Studio"},
  application:true,expertise:"Kamera",availableFor:"Kino",videoFirst:true,vimeo:"https://vimeo.com/12345",facts:[award,agency,screening],
  references:refs,answers:{origin:"Licht",team:"Kamera"},needs:roles,...roles[0]};
const id="11111111-1111-4111-8111-111111111111";
test("mixed pitch, agency, awards, interview and promotional video survive both editorial stages",()=>{
  for(const editor of [false,true]){
    const command={accountId:"author",content:story,...(editor?{id,revision:4,status:"edit"}:{status:"new",rights:true})};
    assert.deepEqual(parseFocusCommand(command,"author",editor)?.content,story);
  }
  const publicRow=publicFocusProjection({content:story,id,published_at:"2026-12-28T00:00:00Z",slug:"test",author:"Robin",private:"hidden"});
  assert.deepEqual(publicRow,{...story,id,publishedAt:"2026-12-28T00:00:00Z",author:"Robin",profileSlug:"test",highlight:false});
});
test("each combination enforces the same video, text and funding rules regardless of order",()=>{
  for (let mask=1;mask<2**FOCUS_KINDS.length;mask++) {
    const kinds=FOCUS_KINDS.filter((_,i)=>mask&(1<<i)).reverse();
    const value={...basic,kind:focusPrimary(kinds),kinds};
    const withVideo={...value,vimeo:story.vimeo};
    assert.ok(parseFocusContent(withVideo));
    assert.equal(!!parseFocusContent(value),!kinds.includes("film"));
    assert.equal(!!parseFocusContent({...withVideo,body:""}),kinds.every(k=>["idea","script"].includes(k)));
    assert.equal(!!parseFocusContent({...withVideo,goal:100}),kinds.some(k=>["idea","script","project","funding"].includes(k)));
  }
});
test("reject hidden fields, unapproved role pairs and inconsistent summaries",()=>{
  for(const patch of [
    {kinds:[]},{kinds:null},{kinds:["idea","self","self"]},{kinds:["idea","award"]},{kind:"self"},
    {sections:{film:"not selected"}},{sections:{self:"wrong field"}},{sections:{idea:"x".repeat(1501)}},
    {answers:{hidden:"some"}},{answers:{scene:"x".repeat(701)}},{answers:{scene:4}},
    {application:undefined},{application:"true"},{videoFirst:false},{vimeo:undefined},{availableFor:"x".repeat(701)},
    {need:roles[1].need},{needs:roles.concat(roles[0])},{needs:roles.slice(0,2).reverse()},
    {needs:[roles[0],roles[0]]},{needs:[roles[0],{...roles[1],pay:"unknown"}]},
    {needs:[roles[0],{...roles[1],email:"private"}]},{needs:[roles[0],{need:"constructor",pay:"paid"}]},
  ]) assert.equal(parseFocusContent({...story,...patch}),null,JSON.stringify(patch));
  assert.equal(parseFocusContent({...story,answers:Object.fromEntries(FOCUS_GENERAL_QUESTIONS.map(k=>[k,"影".repeat(700)])),
    sections:{idea:"影".repeat(1500),script:"影".repeat(1500),company:"影".repeat(1500)},body:"影".repeat(3000)}),null);
});
test("interview keys are unique and only accepted for selected topics throughout submission and review",()=>{
  const ids=focusQuestions(FOCUS_KINDS);
  assert.equal(ids.length,new Set(ids).size);
  for(const kind of FOCUS_KINDS){
    const keys=FOCUS_KIND_QUESTIONS[kind];
    assert.equal(keys.length,kind==="other"?0:4);
    const answers=Object.fromEntries([...keys,"origin","support"].map(key=>[key,"Answer for "+key]));
    const content={...basic,kind,vimeo:story.vimeo,answers};
    for(const editor of [false,true]){
      const command={accountId:"author",content,...(editor?{id,revision:4,status:"edit"}:{status:"new",rights:true})};
      assert.deepEqual(parseFocusCommand(command,"author",editor)?.content,content);
    }
    for(const key of ids.filter(key=>!focusQuestions([kind]).includes(key))){
      assert.equal(parseFocusContent({...content,answers:{[key]:"Unselected topic"}}),null,key);
    }
  }
  assert.equal(parseFocusContent({...story,answers:{scriptScene:"x".repeat(701)}}),null);
});
test("only complete public event information passes, unfinished rows can be restored privately",()=>{
  const draft=[{type:"screening",name:"",url:"https://"}];
  assert.equal(parseFocusFacts(draft),null);
  assert.equal(parseFocusFacts(draft,true)[0].url,"https://");
  assert.equal(parseFocusFacts(Array(25).fill(award)),null);
  for(const fact of [{...award,date:"1887"},{...award,result:"final"},{...agency,date:"2024"},{...agency,result:"winner"},
    {...screening,date:""},{...screening,date:"2027-02-29"},{...screening,time:"24:00"},{...screening,time:"18:60"},
    {...screening,extra:"secret"},{...award,name:" "},{...screening,type:"profile"}]){
    assert.equal(parseFocusContent({...basic,facts:[fact]}),null);
  }
  assert.deepEqual(parseFocusContent({...basic,facts:[screening]}),{...basic,facts:[screening]});
});
test("only unique public https destinations can appear on facts or website links",()=>{
  for(const url of ["javascript:alert(1)","http://cinema.net","https://localhost/private","https://192.168.1.1/","https://[::1]",
    "https://x.co@other.net","https://www.cinegenius.co/profile/person","https://paypal.me/x","https://www.paypal.com/",
    "https://startnext.com/film","https://example.org/%0ahead","https://127.1","https://te.st:3000","//external.net"]){
    assert.equal(normalizeFocusExternal(url),null);
    assert.equal(parseFocusContent({...basic,facts:[{...agency,url}]}),null);
    assert.equal(parseFocusReferences([{...refs[0],url}]),null);
  }
  assert.deepEqual(parseFocusReferences(refs),refs);
  assert.equal(parseFocusReferences([...refs,{...refs[0],url:"https://TEAM.AT/about"}]),null);
  assert.equal(parseFocusReferences([{kind:"profile",id:"not-bound",label:"Sam"}]),null);
  assert.equal(parseFocusReferences([{...refs[0],href:"https://other.org"}]),null);
  const many=Array.from({length:31},(_,i)=>({kind:"company",id:"public-"+i,label:"Film"}));
  assert.equal(parseFocusReferences(many),null);
  assert.equal(parseFocusReferences(many.slice(1)).length,30);
});

test("a finished film can announce a screening without uploading a film, but cannot promote a missing video",()=>{
  const cinema={...basic,kind:"film",facts:[screening]};
  assert.deepEqual(parseFocusContent(cinema),cinema);
  assert.equal(parseFocusContent({...cinema,videoFirst:true}),null);
  assert.equal(parseFocusContent({...cinema,facts:[agency,award]}),null);
  assert.equal(parseFocusContent({...cinema,facts:[{...screening,date:"2027-02-29"}]}),null);
  assert.equal(parseFocusContent({...cinema,facts:[{...screening,name:""}]}),null);
  assert.ok(parseFocusContent({...cinema,kinds:["film","self"]}));
});
