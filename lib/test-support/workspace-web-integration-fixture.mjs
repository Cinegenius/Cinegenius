/** Synthetic only. Review a read-only WEB candidate using actual GET/access code
 * and the local SQL fixture. No hosted auth, database, storage or writes.
 * CINEGENIUS_WEB_REVIEW_ROOT optionally selects an unmerged WEB checkout. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {createWorkspaceBrowserFixture} from './workspace-browser-fixture.mjs';

export async function createWebIntegrationFixture(){
 const f=await createWorkspaceBrowserFixture({library:true}),root=resolve(process.env.CINEGENIUS_WEB_REVIEW_ROOT||process.cwd());
 try{
 await f.h.pg.exec(`ALTER TABLE listings ADD COLUMN blocked_dates text[],ADD COLUMN floor_plan_url text,ADD COLUMN synthetic_unselected_secret text;
 ALTER TABLE profiles ADD COLUMN location text,ADD COLUMN positions text[],ADD COLUMN role text,ADD COLUMN profile_type text,ADD COLUMN profile_types text[];
 ALTER TABLE companies ADD COLUMN responsible_person jsonb;`);
 const state={actor:'user_Alpha',reads:[],rpcs:[],afterRead:null,rpcFailure:null,clerkCalls:[]},sources=new Map(),cache=new Map(),require=createRequire(import.meta.url);
 const digest=text=>createHash('sha256').update(text).digest('hex');
 const env={...f.env};
 const db={from(table){
   const original=f.db.from(table),entry={table,columns:null};let proxy;
   proxy=new Proxy(original,{get(target,name){
    if(name==='then')return(resolve,reject)=>Promise.resolve(target).then(async value=>{state.reads.push({...entry});if(state.afterRead)await state.afterRead({...entry},value);return value;}).then(resolve,reject);
    const member=target[name];if(typeof member!=='function')return member;
    return(...args)=>{if(name==='select')entry.columns=args[0];const value=member.apply(target,args);return value===target?proxy:value;};
   }});return proxy;
  },async rpc(name,p){
   state.rpcs.push({name,...p});if(state.rpcFailure)return{data:null,error:{code:'SYNTHETIC'}};
   const names={workspace_team_file_actor_blocked:['actor'],workspace_team_draft_access:['p_actor','p_kind','p_id'],workspace_team_file_browser_collaboration_draft:['p_actor','p_project','p_folder']};
   if(!names[name])throw Error('Unexpected review RPC '+name);
   await f.h.pg.exec('SAVEPOINT review_rpc');
   try{await f.h.pg.exec('SET LOCAL ROLE service_role');const args=names[name].map(k=>p[k]);const r=await f.h.pg.query('SELECT '+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args);await f.h.pg.exec('RESET ROLE;RELEASE SAVEPOINT review_rpc');return{data:r.rows[0].v,error:null};}
   catch(error){await f.h.pg.exec('ROLLBACK TO SAVEPOINT review_rpc;RELEASE SAVEPOINT review_rpc');return{data:null,error:{code:error.code,message:error.message}};}
  }};
 const mocks={'server-only':{},'@/lib/db':{db},'@/lib/auth':{requireAuth:async()=>state.actor?{userId:state.actor}:NextResponse.json({error:'SYNTHETIC signed out'},{status:401})},'next/server':{NextRequest,NextResponse},'next-intl/server':{getTranslations:async()=>key=>key},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async id=>{state.clerkCalls.push(id);return{firstName:'Synthetic',lastName:'Account',privateMetadata:{}};}}})}};
 function load(file){
  const path=resolve(root,file);if(cache.has(path))return cache.get(path);
  assert.ok(path.startsWith(root+'/'),'Source must stay inside reviewed checkout');
  const text=readFileSync(path,'utf8');sources.set(path,digest(text));
  if(path.endsWith('.json')){const v=JSON.parse(text);cache.set(path,v);return v;}
  const loaded={exports:{}};cache.set(path,loaded.exports);
  const compiled=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  function dependency(id){
   if(Object.hasOwn(mocks,id))return mocks[id];
   if(id==='next/cache')return new Proxy({},{get(){throw Error('Read-only review must not revalidate');}});
   if(id.startsWith('node:'))return require(id);
   let target;if(id.startsWith('@/'))target=resolve(root,id.slice(2));else if(id.startsWith('.'))target=resolve(dirname(path),id);else throw Error('Unexpected review import '+id);
   if(!target.endsWith('.json')&&!target.endsWith('.ts'))target+='.ts';
   // Unused PATCH imports are never invoked. Every dependency actually used by
   // GET or draft authorization is loaded from the real candidate source.
   return new Proxy({},{get:(_,name)=>load(target)[name]});
  }
  new Function('require','module','exports','process',compiled)(dependency,loaded,loaded.exports,{env});return loaded.exports;
 }
 const get=load('app/api/listings/[id]/route.ts').GET,drafts=load('lib/form-draft-access.ts'),keys=load('lib/form-draft.ts');
 return{...f,review:state,reviewEnv:env,reviewLoad:load,drafts,keys,async editor(id,header=state.actor){
  const headers=header===null?{}:{'X-Listing-Account':header};return get(new NextRequest('https://synthetic.example.test/api/listings/'+id,{headers}),{params:Promise.resolve({id})});
 },sourceManifest(){return [...sources].map(([path,sha256])=>({file:relative(root,path),sha256}));},assertSourcesUnchanged(){for(const [path,hash]of sources)assert.equal(digest(readFileSync(path,'utf8')),hash,'Review source changed during test: '+path);}};
 }catch(error){await f.close();throw error;}
}
