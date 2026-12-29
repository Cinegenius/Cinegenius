import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const req=createRequire(import.meta.url),{NextResponse}=req('next/server');
const id='10000000-0000-4000-8000-000000000001';
const preview={version:'b'.repeat(64),companies:1,listings:0,equipment:0,services:0,files:0,posts:0,names:['Studio'],review:false};
const receipt={id,state:'pending',requestedAt:'2026-12-21T10:00:00Z'};
function fixture(){
 const calls=[],options={user:'actor',admin:false,prior:null,expired:false};
 const db={rpc:async(name,p)=>{
  calls.push([name,p]);
  if(name==='account_owned_content')return {data:p.p_confirm?receipt:preview};
  if(name==='account_review_queue')return {data:{counts:{all:2},requests:[{id,owner_id:'actor'},{id:'other',owner_id:'gone',active_removed_at:'2026-12-20',notice_unavailable:true}]}};
  if(name==='workspace_team_file_restore_account_ack')return {data:{acknowledged:true}};
  assert.equal(name,'account_erasure');
  switch(p.p_action){
   case 'read_own':return {data:options.prior};
   case 'policy_read':return {data:{enabled:false}};
   case 'admin_read':return {data:{id,inventory:[],owner_id:'actor',rate_digests:['private']}};
   case 'external_deleted':case 'request':return {data:receipt};
   default:throw Error('Unexpected account action');
  }
 },from:()=>({delete:()=>({eq:async()=>({error:null})})})};
 const mocks={'server-only':{},'next/server':{NextResponse},'next/cache':{revalidatePath:()=>{},revalidateTag:()=>{}},
 'node:crypto':req('node:crypto'),'next-intl/server':{getTranslations:async()=>key=>key},
 '@/lib/auth':{requireAuth:async()=>({userId:options.user}),requireAdmin:async()=>options.admin?{userId:options.user}:NextResponse.json({},{status:403})},
 '@clerk/nextjs/server':{auth:async()=>({userId:options.user,sessionId:'test'}),clerkClient:async()=>({users:{getUserList:async({userId})=>{
  calls.push(['identities',userId]);return {data:[{id:'actor',firstName:'Test',lastName:'User',emailAddresses:[]}]};
 }}})},'./admin-policy':{isConfiguredAdmin:()=>options.admin},'@/lib/db':{db},
 './app-restore-ledger':{appRestoreLedger:()=>({recordIntent:async()=>{calls.push(['intent']);return {subjectHash:'a'.repeat(64)};}})},
 './work-team-restore-server':{revalidateRestoreSession:async()=>{if(options.expired)throw Error();}},
 './country-admin-erasure':{},'./account-erasure-files':{},'./i18n/locales':{},'./account-erasure-email':{},'./account-team-files-erasure-server':{}};
 function load(path){
  const mod={exports:{}};
  const js=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','module','exports','process',js)(name=>{assert.ok(Object.hasOwn(mocks,name),name);return mocks[name];},mod,mod.exports,{env:{}});
  return mod.exports;
 }
 mocks['@/lib/account-erasure']=mocks['./account-erasure']=load('./account-erasure.ts');
 const server=mocks['@/lib/account-erasure-server']=load('./account-erasure-server.ts');
 const member=load('../app/api/account/route.ts'),admin=load('../app/api/admin/privacy-requests/route.ts');
 const request=(url,headers={},method='GET')=>new Request('https://example.test/api/'+url,{method,headers:{'X-Account-Id':'actor',...headers}});
 return {calls,options,server,read:()=>member.GET(request('account',{'X-Owned-Preview':'1'})),
   send:(version,user='actor')=>member.DELETE(request('account',{'X-Account-Id':user,'X-Erase-Owned':version},'DELETE')),
   list:(query='filter=all')=>admin.GET(request('admin/privacy-requests?'+query))};
}
test('opt-in rechecks scope before the ledger and uses the same actor for the atomic request',async()=>{
 const f=fixture(),r=await f.read();assert.match(r.headers.get('cache-control'),/no-store/);assert.deepEqual((await r.json()).owned,preview);
 assert.equal((await f.send(preview.version)).status,202);
 assert.deepEqual(f.calls.map(([n])=>n),['account_erasure','account_owned_content','account_erasure','account_owned_content','intent','workspace_team_file_restore_account_ack','account_owned_content']);
 assert.deepEqual(f.calls.at(-1)[1],{p_actor:'actor',p_confirm:preview.version});
});
test('wrong account, malformed or stale choices, admins and existing receipts never start another deletion',async()=>{
 const f=fixture();
 assert.equal((await f.send(preview.version,'other')).status,403);
 assert.equal((await f.send('yes')).status,400);assert.equal((await f.send('a'.repeat(64))).status,409);
 f.options.admin=true;assert.equal((await f.send(preview.version)).status,409);
 f.options.admin=false;f.options.prior=receipt;assert.equal((await f.send(preview.version)).status,409);
 assert.ok(!f.calls.some(([name])=>name==='intent'));
});
test('expired session or provider webhook cannot authorize optional deletion',async()=>{
 const f=fixture();f.options.expired=true;assert.equal((await f.send(preview.version)).status,403);
 await assert.rejects(()=>f.server.requestErasure('actor','deleted_webhook',preview.version));
 assert.ok(!f.calls.some(([name,p])=>name==='account_owned_content'&&p.p_confirm));
});
test('review list requires admin access and omits private identifiers and removed accounts from lookup',async()=>{
 const f=fixture();assert.equal((await f.list()).status,403);assert.equal(f.calls.length,0);
 f.options.admin=true;assert.equal((await f.list('filter=wrong')).status,400);
 const response=await f.list();assert.match(response.headers.get('cache-control'),/no-store/);
 const q=await response.json();assert.equal(q.requests[0].label,'Test User');assert.equal(q.requests[1].label,null);
 assert.equal(q.requests[1].notice_unavailable,true);
 assert.ok(!JSON.stringify(q).includes('owner_id'));assert.deepEqual(f.calls.find(c=>c[0]==='identities')[1],['actor']);
 assert.deepEqual((await (await f.list('inventory=1&id='+id)).json()).request,{id,inventory:[]});
});
