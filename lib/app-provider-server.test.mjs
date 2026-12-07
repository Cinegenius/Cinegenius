import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {appUuid} from './app-catalog.ts';
const id='b0063000-0000-4000-8000-000000000001',companyId='b0063000-0000-4000-8000-000000000002';
function fixture(overrides={}){
 const state={association:{kind:'person'},blocked:false,visible:true,member:true,person:{slug:'person-name'},company:{slug:'studio-name',published:true},status:'approved',revision:3,...overrides},calls=[];
 const result=(data,error=null)=>({data,error});
 const db={from(table){const filters={};const q={select(fields){calls.push({table,fields,filters});return q;},eq(k,v){filters[k]=v;return q;},abortSignal(){return q;},async maybeSingle(){
  if(state.fail===table)return result(null,{code:'XX000'});
  if(table==='app_catalog_entries')return result(filters.id===id&&filters.status===state.status&&filters.revision===state.revision?{owner_user_id:'owner',content:{profileAssociation:state.association}}:null);
  if(table==='profiles'){assert.equal(filters.user_id,'owner');return result(state.person);}
  if(table==='companies'){assert.equal(filters.id,companyId);assert.equal(filters.published,true);return result(state.company?.published?state.company:null);}
  throw Error(table);
 }};return q;},rpc(name,args){calls.push({name,args});return {abortSignal:async()=>{
  if(state.fail===name)return result(null,{code:'XX000'});
  if(name==='workspace_team_file_actor_blocked'){assert.deepEqual(args,{actor:'owner'});return result(state.blocked);}
  assert.equal(name,'app_catalog_company_access');assert.deepEqual(args,{p_actor:'owner',p_company:companyId});return result(state.member);
 }};}};
 const mocks={'server-only':{},'@/lib/db':{db},'@/lib/app-catalog':{appUuid},'@/lib/profile-privacy-server':{profileAccessFor:async(ids,viewer,options)=>{calls.push({ids,viewer});assert.equal(options.throwOnError,true);assert.ok(options.signal);if(state.fail==='privacy')throw Error('unavailable');return new Map([['owner',{profile:state.visible}]]);}}};
 const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(new URL('./app-provider-server.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(n=>{if(!(n in mocks))throw Error(n);return mocks[n];},m,m.exports);
 return {state,calls,link:(viewer=null,app={id,revision:3})=>m.exports.appProviderHref(app,viewer)};
}
test('explicit visible person uses current viewer policy and returns only public destination',async()=>{const f=fixture();assert.equal(await f.link('viewer'),'/profile/person-name');assert.ok(f.calls.some(c=>c.viewer==='viewer'));});
test('catalog-only and malformed association never infer a profile from publisher text or owner',async()=>{for(const association of[null,undefined,[],{},'person',{kind:'person',userId:'someone'},{kind:'company',companyId:'wrong'}]){const f=fixture({association});assert.equal(await f.link(),null);assert.equal(f.calls.length,1);}});
test('private, ghost, blocked relationships, missing profile and erasure return no identity',async()=>{for(const state of[{visible:false},{person:null},{blocked:true},{blocked:null}])assert.equal(await fixture(state).link(),null);});
test('current app revision and approval are mandatory; invalid request never reads',async()=>{for(const state of[{revision:4},{status:'hidden'},{status:'pending'}])assert.equal(await fixture(state).link(),null);for(const app of[{id:'bad',revision:3},{id,revision:-1},{id,revision:1.5}]){const f=fixture();assert.equal(await f.link(null,app),null);assert.equal(f.calls.length,0);}});
test('published company requires current accepted editing rights',async()=>{const association={kind:'company',companyId};assert.equal(await fixture({association}).link(),'/companies/studio-name');for(const state of[{member:false},{member:null},{company:null},{company:{slug:'hidden',published:false}},{blocked:true}])assert.equal(await fixture({association,...state}).link(),null);});
test('database and policy failures fail closed',async()=>{for(const fail of['app_catalog_entries','workspace_team_file_actor_blocked','profiles','privacy'])assert.equal(await fixture({fail}).link(),null);for(const fail of['companies','app_catalog_company_access'])assert.equal(await fixture({association:{kind:'company',companyId},fail}).link(),null);});
test('withdrawal is applied on the next call; no cached personal identity',async()=>{const f=fixture();assert.equal(await f.link(),'/profile/person-name');f.state.visible=false;assert.equal(await f.link(),null);});
test('company rights revocation is applied on the next call',async()=>{const f=fixture({association:{kind:'company',companyId}});assert.equal(await f.link(),'/companies/studio-name');f.state.member=false;assert.equal(await f.link(),null);});
test('legacy missing slugs resolve existing destinations; unsafe personal slug is not linked',async()=>{assert.equal(await fixture({person:{slug:null}}).link(),'/profile/owner');assert.equal(await fixture({person:{slug:'../hidden'}}).link(),null);assert.equal(await fixture({association:{kind:'company',companyId},company:{slug:null,published:true}}).link(),'/companies/'+companyId);});
