import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as references from "./focus-references.ts";
import * as validation from "./focus-server-validation.ts";
import * as privacy from "./profile-privacy.ts";
import * as routes from "./listing-routes.ts";
import * as fundus from "./fundus.ts";
import * as schools from "./schools.ts";
import * as editions from "./public-news-editions.ts";

const require = createRequire(import.meta.url);
const sources = new Map();
function load(name, deps={}) {
  if (!sources.has(name)) {
    const source = readFileSync(new URL("./"+name+".ts",import.meta.url), "utf8");
    sources.set(name, ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}}).outputText);
  }
  const mod = {exports:{}};
  const resolve = key => {
    if (key === "server-only") return {};
    if (key === "node:crypto") return require(key);
    assert.ok(key in deps, "Unexpected dependency "+key);
    return deps[key];
  };
  new Function("require","module","exports",sources.get(name))(resolve,mod,mod.exports);
  return mod.exports;
}

const owner = "account_private_key";
const viewer = "reader";
const id = n => "11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const fields = (row,key) => key.split(/\.|->>/).reduce((obj,k)=>obj?.[k],row);

function fixture() {
  const org = {id:id(4),slug:"studio",name:"Ada Studio",moderation_status:"approved",owner_user_id:owner,school_details:null};
  const records = {
    profiles:[{user_id:owner,display_name:"Ada",slug:"ada",email:"secret@example.org"}],
    user_settings:[{user_id:owner,profile_visibility:"public",ghost_mode:false}],
    companies:[{id:id(1),owner_user_id:owner,published:true,name:"Ada Film",slug:"ada-co"}],
    company_equipment:[{id:id(2),company_id:id(1),published:true,name:"Ada Lighting"}],
    projects:[{id:id(3),created_by:owner,title:"Ada Project",year:2025}],
    organizations:[org,{...org,id:id(5),name:"Ada Academy",slug:"academy",school_details:schools.emptySchool()}],
    organization_entries:[{id:id(6),organization:org,entry_type:"news",slug:"issue",moderation_status:"approved",title:"Ada News",edition_title:"Ada Meldung"}],
    profile_fundus_items:[{id:id(7),title:"Ada Costume",category:"kostuem-kleidung",user_id:owner,mode:"display"}],
    app_catalog_entries:[{id:id(8),owner_user_id:owner,status:"approved",content:{name:"Ada App",publisher:"Studio"}}],
    focus_publications:[{id:id(9),content:{kind:"project",title:"Ada Short",intro:"An introduction",body:"A film in production"},author:"Ada",slug:"ada",published_at:"2026-01-01T00:00:00Z"}],
    privacy_visible_listings:["location","prop","job","animal","vehicle"].map((type,index)=>({
      id:id(10+index),type,title:"Ada "+type,user_id:owner,published:true,company_id:null,
    })),
    blocks:[],
  };
  const state={records,queries:[],locale:"de"};
  function from(table) {
    assert.ok(Object.hasOwn(records,table), "Unexpected source "+table);
    const filters = [];
    let limit = Infinity;
    state.queries.push(table);
    return {
      select(columns){assert.ok(!columns.includes("*"));return this;},
      order(){return this;},
      limit(value){limit=value;return this;},
      eq(key,value){filters.push(row=>fields(row,key)===value);return this;},
      in(key,values){filters.push(row=>values.includes(fields(row,key)));return this;},
      not(key,op,value){assert.equal(op,"is");filters.push(row=>fields(row,key)!==value);return this;},
      ilike(key,value){
        state.pattern=value;
        const search=value.slice(1,-1).replace(/\\([%_\\])/g,"$1").toLowerCase();
        filters.push(row=>fields(row,key)?.toLowerCase().includes(search));return this;
      },
      or(value){state.titleQuery=value;return this;},
      then(resolve,reject) {
        const data=records[table].filter(row=>filters.every(filter=>filter(row))).slice(0,limit);
        return Promise.resolve(state.fail===table?{data:null,error:"private diagnostic"}:{data,error:null}).then(resolve,reject);
      },
    };
  }
  const db={from,rpc(name,args){
    assert.equal(name,"focus_publications");
    assert.equal(args.p_id,null);
    assert.equal(args.p_highlights,false);
    state.publicViewer=args.p_viewer;
    return from(name);
  }};
  const deps={"@/lib/db":{db},"@/lib/profile-privacy":privacy};
  const api = load("focus-targets-server",{
    ...deps,
    "@/lib/linked-profile-access":load("linked-profile-access",deps),
    "@/lib/focus-profile-id":load("focus-profile-id"),
    "@/lib/focus-references":references,
    "@/lib/focus-server-validation":validation,
    "@/lib/listing-routes":routes,
    "@/lib/fundus":fundus,
    "@/lib/schools":schools,
    "@/lib/news-language-server":{selectedNewsLocale:async()=>state.locale},
    "@/lib/public-news-editions":editions,
    "@/lib/app-catalog-server":{browseApps:async filters=>({rows:records.app_catalog_entries.filter(app=>filters.id?app.id===filters.id:app.content.name.includes(filters.q))})},
  });
  return Object.assign(state,api,{search:(kind,q="Ada")=>api.searchFocusTargets(kind,q,viewer)});
}

const urls = {
  profile:"/profile/ada", company:"/companies/ada-co", project:"/projects/"+id(3), location:"/locations/"+id(10),
  prop:"/props/"+id(11), equipment:"/companies/ada-co/catalog/"+id(2), fundus:"/profile/ada#fundus-"+id(7),
  job:"/jobs/"+id(12), spotlight:"/spotlight/"+id(9), school:"/schools/academy", organization:"/organizations/studio",
  news:"/news/studio/issue", app:"/apps/"+id(8), animal:"/tiere/"+id(13),
};
for (const kind of references.FOCUS_INTERNAL_KINDS) {
  test(kind+" search and fresh resolution use the same public destination",async()=>{
    const f=fixture();
    const [first]=await f.search(kind);
    assert.equal(first.href,urls[kind]);
    assert.doesNotMatch(JSON.stringify(first),/account_private_key|secret@example\.org/);
    const [current]=await f.resolveFocusTargets([{kind,id:first.id,label:"untrusted",href:"https://outside.invalid"}],null);
    assert.equal(current.label,first.label);
    assert.equal(current.href,first.href);
    if (kind==="spotlight") assert.equal(f.publicViewer,null);
  });
}
test("self link is public, account-bound and invalidated if the slug changes hands",async()=>{
  const f=fixture();
  const own=await f.selfFocusTarget(owner);
  assert.deepEqual(own,(await f.search("profile"))[0]);
  assert.match(own.id,/^ada\.[a-f0-9]{64}$/);
  assert.equal(await f.selfFocusTarget(viewer),null);
  f.records.profiles[0].user_id="new-account";
  assert.notEqual((await f.search("profile"))[0].id,own.id);
  assert.deepEqual(await f.resolveFocusTargets([own],viewer),[]);
});
test("ghost, private and member-only profiles never qualify, even as author or inventory owner",async()=>{
  for (const settings of [{ghost_mode:true},{profile_visibility:"members"},{profile_visibility:"private"}]) {
    const f=fixture();
    const previous=[...await f.search("profile"),...await f.search("fundus")];
    Object.assign(f.records.user_settings[0],settings);
    assert.equal(await f.selfFocusTarget(owner),null);
    assert.deepEqual(await f.search("profile"),[]);
    assert.deepEqual(await f.search("fundus"),[]);
    assert.deepEqual(await f.resolveFocusTargets(previous,owner),[]);
  }
});
test("no fallback to private account, email, broken URL or empty author name",async()=>{
  for (const change of [{display_name:null},{display_name:owner},{display_name:"  "},{display_name:"secret@example.org"},{slug:owner},{slug:"../admin"},{slug:null}]) {
    const f=fixture();
    Object.assign(f.records.profiles[0],change);
    assert.equal(await f.selfFocusTarget(owner),null);
    assert.deepEqual(await f.search("fundus"),[]);
  }
});
test("both block directions suppress all owner-linked results and existing links",async()=>{
  for (const [blocker_id,blocked_id] of [[owner,viewer],[viewer,owner]]) {
    const f=fixture();
    const kinds=references.FOCUS_INTERNAL_KINDS.filter(kind=>kind!=="spotlight");
    const existing=(await Promise.all(kinds.map(kind=>f.search(kind)))).flat();
    f.records.blocks.push({blocker_id,blocked_id});
    assert.deepEqual(await f.resolveFocusTargets(existing,viewer),[]);
    for (const kind of kinds) assert.deepEqual(await f.search(kind),[]);
    assert.equal((await f.resolveFocusTargets(existing,null)).length,existing.length);
    await f.search("spotlight");
    assert.equal(f.publicViewer,viewer);
  }
});
test("withdrawal of a company or blocking its owner hides catalog and staff listings",async()=>{
  const f=fixture();
  Object.assign(f.records.privacy_visible_listings[1],{user_id:"staff",company_id:id(1)});
  const existing=[...await f.search("company"),...await f.search("equipment"),...await f.search("prop","Ada prop")];
  assert.equal(existing.length,3);
  f.records.blocks.push({blocker_id:owner,blocked_id:viewer});
  assert.deepEqual(await f.resolveFocusTargets(existing,viewer),[]);
  f.records.companies[0].published=false;
  assert.deepEqual(await f.resolveFocusTargets(existing,null),[]);
});
test("pending, removed, invalid and non-fundus results are no longer resolved",async()=>{
  const f=fixture();
  const kinds=["school","organization","equipment","location","news","app","spotlight","fundus"];
  const existing=(await Promise.all(kinds.map(kind=>f.search(kind)))).flat();
  const r=f.records;
  r.organizations[0].moderation_status="pending";
  r.organizations[1].school_details={private:true};
  r.company_equipment[0].published=false;
  r.privacy_visible_listings[0].published=false;
  r.app_catalog_entries[0].status="withdrawn";
  r.focus_publications[0].content={};
  r.profile_fundus_items[0].mode="service";
  assert.deepEqual(await f.resolveFocusTargets(existing,null),[]);
  r.profile_fundus_items[0].mode="display";
  r.profile_fundus_items[0].category="unknown";
  assert.deepEqual(await f.search("fundus"),[]);
});
test("reference order survives batched reads and vehicles keep their own page",async()=>{
  const f=fixture();
  const refs=[...(await f.search("prop")).reverse(),...await f.search("company")];
  f.records.companies[0].slug="new-name";
  assert.deepEqual((await f.resolveFocusTargets(refs,viewer)).map(result=>result.href),["/vehicles/"+id(14),urls.prop,"/companies/new-name"]);
});
test("news searches include editions but reviews use the original label regardless of locale",async()=>{
  const f=fixture();
  const [article]=await f.search("news","Meldung");
  assert.match(f.titleQuery,/language_editions->variants->de->>title/);
  assert.equal(article.label,"Ada News");
  assert.equal(article.hint,"Ada Meldung");
  f.locale="fr";
  f.records.organization_entries[0].edition_title="Autre texte";
  assert.equal((await f.resolveFocusTargets([article],viewer))[0].label,"Ada News");
  f.records.organization_entries[0].moderation_status="pending";
  assert.deepEqual(await f.resolveFocusTargets([article],viewer),[]);
});
test("bounds and malformed references fail closed, without database requests",async()=>{
  const f=fixture();
  for(const query of ["A","**","  ","%_","A".repeat(101)]) assert.deepEqual(await f.search("company",query),[]);
  assert.deepEqual(await f.search("unknown"),[]);
  assert.deepEqual(await f.searchFocusTargets("profile","Ada",""),[]);
  assert.deepEqual(await f.resolveFocusTargets([{kind:"company",id:"bad"},{kind:"profile",id:owner}],null),[]);
  assert.deepEqual(await f.resolveFocusTargets(Array(31).fill({kind:"app",id:id(8)}),viewer),[]);
  assert.deepEqual(f.queries,[]);
  f.records.projects=Array.from({length:15},(_,i)=>({id:id(i),title:"Ada_100%"}));
  assert.equal((await f.search("project","Ada_100%")).length,12);
  assert.equal(f.pattern,"%Ada\\_100\\%%");
});
test("permission failures return no private fallbacks or raw diagnostics",async()=>{
  const f=fixture();
  f.fail="user_settings";
  assert.equal(await f.selfFocusTarget(owner),null);
  f.fail="blocks";
  await assert.rejects(f.search("project"),{message:"Spotlight targets unavailable"});
});

test("international slug paths are safe to open in a redirect, malformed slugs are skipped",async()=>{
  const f=fixture();
  f.records.companies[0].slug="日本";
  assert.equal((await f.search("company"))[0].href,"/companies/"+encodeURIComponent("日本"));
  f.records.companies[0].slug="../external";
  assert.deepEqual(await f.search("company"),[]);
  assert.deepEqual(await f.search("equipment"),[]);
});
