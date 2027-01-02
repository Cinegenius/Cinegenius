import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {focusSections,inFocusSection,cardView,focusCard,focusShelf,focusTabMatches,focusTabs,filterFocus,focusOptions,focusChoices} from "./focus-browse.ts";
import {focusAuthorPath,focusPayPal,focusCampaign} from "./focus-links.ts";

const script={id:"1",kind:"script",title:"Drei Tage",intro:"Ein Weg durch die Nacht.",author:"Léon",city:"München",phase:"script",need:"oberbeleuchter",pay:"paid",paypal:"https://paypal.me/CrewTest",body:"An excerpt",highlight:true};
const card=focusCard(script,"Gaffer");
const film=focusCard({...script,id:"2",kind:"film",city:"Istanbul",paypal:undefined,vimeo:"https://vimeo.com/12345",year:2026,minutes:8});

test("one script can seek crew and support without duplicating articles, disclosing the handle or assuming a budget",()=>{
  assert.equal(focusTabMatches(card,"projects",[]),true);
  assert.equal(focusTabMatches(card,"funding",[]),true);
  assert.equal(focusTabMatches(card,"cinema",[]),false);
  assert.equal(card.need,"Gaffer");
  assert.equal(card.pay,"paid");
  for(const field of ["body","paypal","campaign","projectId","messages","clip","vimeo"]) assert.equal(field in card,false);
  assert.equal(card.goal,undefined);
  assert.equal(card.raised,undefined);
});
test("a closed campaign stays discoverable as a project",()=>{
  const old={...card,until:"2000-01-01"};
  assert.equal(focusTabMatches(old,"funding",[]),false);
  assert.equal(focusTabMatches(old,"projects",[]),true);
  assert.equal(focusTabMatches(focusCard({...script,paypal:undefined}),"funding",[]),false);
});
test("film, portrait, behind-the-scenes and bookmark visibility",()=>{
  assert.equal(focusTabMatches(film,"cinema",[]),true);
  assert.equal(focusTabMatches({...film,available:false},"cinema",[]),false);
  assert.equal(focusTabMatches({...card,kind:"company"},"people",[]),true);
  assert.equal(focusTabMatches({...card,kind:"set"},"set",[]),true);
  assert.deepEqual([card,film].filter(item=>focusTabMatches(item,"saved",["1","missing"])),[card]);
});
test("search matches localized roles and accented names and combines only selected facets",()=>{
  const rows=[card,film];
  assert.deepEqual(filterFocus(rows,"gAffEr munchen leon",{phase:"script"}),[card]);
  assert.deepEqual(filterFocus(rows,"istanbul",{year:"2026",minutes:"8"}),[film]);
  assert.deepEqual(filterFocus(rows,"München",{kind:"film"}),[]);
  assert.deepEqual(focusOptions(rows,"need"),["Gaffer"]);
  assert.deepEqual(focusOptions(rows,"genre"),[]);
});
test("several Spotlight kinds include either category once while keeping other facets",()=>{
  const both={...card,kinds:["script","film"]};
  const rows=[card,film,both];
  assert.deepEqual(filterFocus(rows,"",{kinds:["script","film"]}),rows);
  assert.deepEqual(filterFocus(rows,"",{kinds:["script","film"],minutes:"8"}),[film]);
  assert.deepEqual(filterFocus(rows,"istanbul",{kinds:["self","film"]}),[film]);
  assert.deepEqual(filterFocus(rows,"",{kinds:[]}),rows);
});
test("campaign destinations are canonical and cannot inject amounts, fragments or outside origins",()=>{
  assert.equal(focusPayPal(script.paypal),script.paypal);
  for(const url of [script.paypal+"/20",script.paypal+"#tip",script.paypal+"?amount=12","https://paypal.me.invalid/Me","https://paypal.me@invalid.test/me"])assert.equal(focusPayPal(url),null);
  for(const url of ["https://www.kickstarter.com/projects/movie/film","https://www.startnext.com/de/film","https://www.indiegogo.com/projects/film","https://seedandspark.com/fund/film"])assert.equal(focusCampaign(url),url);
  for(const url of ["https://startnext.com/../","https://startnext.com.evil.test/film","https://www.indiegogo.com/projects/a?x=y","http://startnext.com/project"])assert.equal(focusCampaign(url),null);
});
test("Spotlight has a consistent name, an optional screenplay entry and funding copy in every site locale",()=>{
  const dir=new URL("../messages/",import.meta.url);
  const catalogs=readdirSync(dir).filter(file=>file.endsWith(".json"));
  assert.equal(catalogs.length,24);
  for(const name of catalogs){
    const m=JSON.parse(readFileSync(new URL(name,dir),"utf8"));
    for(const text of [m.Focus.title,m.FocusInvitation.name,m.nav.focus])assert.equal(text,"Spotlight",name);
    for(const text of [m.Focus.kind.script,m.Focus.scriptHint,m.Focus.kind.equipment,m.FocusDesk.choice.equipment,m.FocusDesk.equipmentHint,m.Focus.paypalNote,m.FocusDesk.approval,m.FocusDesk.story])assert.ok(text?.trim(),name);
  }
});

const multi = focusCard({...script,
  kinds:["self","script","company","film","set","funding"],vimeo:"https://vimeo.com/12345",paypal:undefined,
  needs:[{need:"oberbeleuchter",pay:"paid"},{need:"ton",pay:"partner"}],
  sections:{script:"Unpublished excerpt"},answers:{scene:"Full text belongs on the article"},references:[{kind:"external",url:"https://outside.invalid"}],
},id=>({oberbeleuchter:"Gaffer",ton:"Tonmeisterin"})[id]);
test("multiple categories keep a single primary shelf but match each tab, with cinema and funding guards",()=>{
  assert.equal(focusShelf(multi.kind),"projects");
  for (const tab of ["people","projects","cinema","set","funding"]) assert.equal(focusTabMatches(multi,tab,[]),true,tab);
  assert.equal(focusTabMatches({...multi,available:false},"cinema",[]),false);
  assert.equal(focusTabMatches({...multi,until:"2000-01-01"},"funding",[]),false);
  assert.equal(focusTabMatches({...multi,until:"2000-01-01"},"projects",[]),true);
  assert.deepEqual(focusOptions([multi,card],"kind"),multi.kinds);
  assert.deepEqual(filterFocus([multi],"unpublished excerpt",{}),[]);
  for (const field of ["sections","answers","references","body","photos","clip","paypal","campaign","vimeo"]) assert.equal(field in multi,false,field);
});
test("all roles and categories are searchable and filterable, with independent compensation",()=>{
  const list=[multi,card];
  assert.deepEqual(multi.needs,[{need:"Gaffer",pay:"paid"},{need:"Tonmeisterin",pay:"partner"}]);
  assert.deepEqual(focusOptions(list,"need"),["Gaffer","Tonmeisterin"]);
  assert.deepEqual(filterFocus(list,"tonmeisterin",{kind:"self",need:"Tonmeisterin",phase:"script"}),[multi]);
  assert.deepEqual(filterFocus(list,"Tonmeisterin",{kind:"idea"}),[]);
  assert.deepEqual(filterFocus(list,"hinter kulissen",{need:"Gaffer"},key=>key==="Focus.kind.set"?"Hinter den Kulissen":key),[multi]);
  assert.deepEqual(filterFocus(list,"drehbuch",{kind:"set"},key=>key.endsWith(".script")?"Drehbuch":key),[multi]);
});
test("cinema includes upcoming dated screenings, including without a video, and cards only preview the next one",()=>{
  const facts=[
    {type:"screening",date:"2081-05-20",name:"Studio Lumière",detail:"Brüssel",url:"https://outside.invalid"},
    {type:"screening",name:"Noch ohne Termin"},{type:"agency",name:"Agentur Grün"},
    {type:"screening",name:"Archiv",date:"2000-01-03"},{type:"award",name:"Goldener Apfel",date:"2025"},
  ];
  const past=focusCard({...script,facts:facts.slice(1)});
  assert.equal(focusTabMatches(past,"cinema",[]),false);
  const future=focusCard({...script,facts:[...facts,{type:"screening",date:"2080-01-01",name:"Lichtspielhaus"}]});
  assert.equal(focusTabMatches(future,"cinema",[]),true);
  assert.deepEqual(future.screening,{date:"2080-01-01",name:"Lichtspielhaus"});
  for(const query of ["studio lumiere brussel","agentur grun","goldener 2025"]) assert.deepEqual(filterFocus([future],query,{}),[future]);
  assert.equal("facts" in future,false);
  assert.doesNotMatch(JSON.stringify(future),/outside|paypal.me/);
  const today=focusCard({...script,facts:[{type:"screening",name:"Premiere",date:new Date().toISOString().slice(0,10)}]});
  assert.equal(focusTabMatches(today,"cinema",[]),true);
});

test("upcoming screening time breaks ties without exposing any schedule links",()=>{
  const shows=["21:30","14:00"].map(time=>({type:"screening",name:"Kino",date:"2082-09-04",time,url:"https://outside.invalid"}));
  const current=focusCard({...script,facts:shows});
  assert.deepEqual(current.screening,{date:"2082-09-04",name:"Kino",time:"14:00"});
  assert.equal(shows[0].time,"21:30");
});

test("other is discoverable on its own and in combination without being treated as a project",()=>{
  const other=focusCard({id:"3",kind:"other",title:"Eine neue Reihe",intro:"Filmgespräche",author:"Alex",highlight:false});
  const mixed=focusCard({id:"4",kind:"self",kinds:["self","other"],title:"Werkstatt",intro:"Ein Gespräch",author:"Sam",highlight:false});
  assert.equal(focusShelf(other.kind),"other");
  assert.equal(focusShelf(mixed.kind),"people");
  assert.equal(focusTabMatches(other,"projects",[]),false);
  assert.equal(focusTabMatches(other,"funding",[]),false);
  assert.equal(focusTabMatches(mixed,"people",[]),true);
  const rows=[card,other,mixed];
  assert.deepEqual(rows.filter(row=>focusTabMatches(row,"other",[])),[other,mixed]);
  assert.deepEqual(filterFocus(rows,"",{kinds:["other","self"]}),[other,mixed]);
  assert.deepEqual(filterFocus(rows,"Sonstiges",{},key=>key==="Focus.kind.other"?"Sonstiges":key),[other,mixed]);
});

test("Spotlight alternatives respect other filters and stale selections remain removable",()=>{
 const choices=filters=>Object.fromEntries(focusChoices([card,film],filters).map(({key,list})=>[key,list]));
 assert.deepEqual(choices({kinds:['script']}).kind.sort(),['film','script']);
 assert.equal(choices({kinds:['script']}).city,undefined);
 const empty=choices({city:'Istanbul',kinds:['script']});
 assert.deepEqual(empty.kind.sort(),['film','script']);
 assert.deepEqual(empty.city.sort(),['Istanbul','München']);
 assert.deepEqual(focusChoices([],{genre:"Drama"}),[{key:"genre",list:["Drama"]}]);
});

test("equipment has one discovery shelf and matches its tab, translated search and combined filters",()=>{
  const tools=focusCard({id:"3",kind:"equipment",title:"Die Nähmaschine",intro:"Ein Kostüm",author:"Alex"});
  const mixed=focusCard({id:"4",kind:"self",kinds:["self","equipment"],title:"Licht am Set",intro:"Eine Lampe",author:"Sam"});
  const rows=[card,tools,mixed];
  assert.ok(focusTabs.includes("equipment"));
  assert.equal(focusShelf(tools.kind),"equipment");
  assert.equal(focusShelf(mixed.kind),"people");
  assert.deepEqual(rows.filter(row=>focusTabMatches(row,"equipment",[])),[tools,mixed]);
  assert.deepEqual(rows.filter(row=>focusTabMatches(row,"projects",[])),[card]);
  assert.deepEqual(filterFocus(rows,"Werkzeuge",{},key=>key==="Focus.kind.equipment"?"Technik & Werkzeuge":key),[tools,mixed]);
  assert.deepEqual(filterFocus(rows,"",{kinds:["self","equipment"]}),[tools,mixed]);
});

test("one combined publication has a distinct portrait, screenplay pitch and funding request",()=>{
  const item=focusCard({...script,kind:"funding",kinds:["funding","script","self"],body:"Author bio",
    answers:{support:"Seeking a director",scene:"Not in preview"}});
  assert.equal(cardView(item).request,"Seeking a director");
  assert.equal(cardView(item,"discover",{kind:"funding"}).request,"Seeking a director");
  assert.equal(cardView(item,"discover",{kind:"script"}).summary,script.intro);
  assert.equal(cardView(item,"projects").active,"script");
  const portrait=cardView(item,"funding",{kind:"self"});
  assert.equal(portrait.portrait,true);
  assert.equal(portrait.summary,"Author bio");
  assert.equal(portrait.request,undefined);
  assert.ok(!JSON.stringify(item).includes("Not in preview"));
  assert.equal(cardView(focusCard({...script,sections:{script:"Opening scene"}}),"projects").summary,"Opening scene");
  assert.equal(cardView(card).request,undefined);
});
test("profile and contact actions resolve only the published author and preserve the sign-in target",()=>{
  const author={profile_key:"robin",recipient:"user_42"};
  assert.equal(focusAuthorPath("abc","profil",null,author),"/profile/robin");
  assert.equal(focusAuthorPath("abc","kontakt",null,author),"/sign-in?redirect_url=%2Fspotlight%2Fabc%2Fkontakt");
  assert.equal(focusAuthorPath("abc","kontakt","reader",author),"/messages?to=user_42");
  assert.equal(focusAuthorPath("abc","kontakt","user_42",author),"/profile/robin");
  assert.equal(focusAuthorPath("abc","kontakt","reader",null),null);
  assert.equal(focusAuthorPath("abc","profil","reader",{profile_key:"//bad"}),null);
});

test("navigation lists only primary categories and preserves Discover and Saved",()=>{
  const mixed=focusCard({...script,kind:"funding",kinds:["funding","script","self"]});
  assert.deepEqual(focusSections([mixed]),["discover","funding","saved"]);
  assert.deepEqual(focusSections([]),["discover","saved"]);
  for(const key of ["company","self","script","film"]) assert.equal(inFocusSection(mixed,key,[]),false);
  assert.equal(inFocusSection(mixed,"funding",[]),true);
  assert.equal(inFocusSection(mixed,"discover",[]),true);
  assert.equal(inFocusSection(mixed,"saved",[]),false);
  assert.equal(inFocusSection(mixed,"saved",[mixed.id]),true);
  const closed={...mixed,until:"2000-01-01"};
  assert.deepEqual(focusSections([closed]),["discover","saved"]);
  assert.equal(inFocusSection(closed,"discover",[]),true);
});

test("combined posts appear in exactly one category even with a campaign or screening",()=>{
  const rows=[
    focusCard({...script,id:"d",kind:"script",kinds:["self","script","funding"]}),
    focusCard({...script,id:"m",kind:"funding",kinds:["funding","script","self"]}),
    focusCard({...script,id:"p",kind:"self",kinds:["self","film"],vimeo:"https://vimeo.com/12345",paypal:undefined}),
    focusCard({...script,id:"c",kind:"company",kinds:["company","self"],paypal:undefined,
      facts:[{type:"screening",name:"Cinema",date:"2080-01-01"}]}),
  ];
  const categories=focusSections(rows).filter(k=>k!=="discover" && k!=="saved");
  assert.deepEqual(categories,["funding","script","self","company"]);
  for(const row of rows) assert.deepEqual(categories.filter(k=>inFocusSection(row,k,[])),[row.kind]);
  assert.deepEqual(rows[0].kinds,["self","script","funding"]);
});

test("Discover includes the curated appeal and both portraits while categories use only the primary topic",()=>{
  const appeal=focusCard({...script,kind:"funding",kinds:["funding","self","script"],editorial:{project:"horrorFilm"}});
  const portraits=["a","b"].map(id=>focusCard({...script,id,kind:"self",title:"Portrait "+id,paypal:undefined}));
  const rows=[portraits[0],appeal,portraits[1]];
  const visible=(section,saved=[])=>rows.filter(item=>inFocusSection(item,section,saved));
  assert.deepEqual(focusSections([appeal]),["discover","funding","saved"]);
  assert.deepEqual(focusSections(rows),["discover","funding","self","saved"]);
  assert.deepEqual(visible("discover"),rows);
  assert.deepEqual(visible("funding"),[appeal]);
  assert.deepEqual(visible("self"),portraits);
  assert.deepEqual(visible("script"),[]);
  assert.deepEqual(visible("saved",[appeal.id]),[appeal]);
});
