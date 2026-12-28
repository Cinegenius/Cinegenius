import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest, NextResponse} from 'next/server.js';
import * as jobs from './external-jobs.ts';
import * as origins from './request-origin.ts';

const id='00000000-0000-4000-a000-000000000001';
const valid={title:'Sound editor', employer:'Studio',city:'Berlin',country:'de',pay:'unknown',permission:'required',
  deadline:'2035-02-01',last_checked_at:'2026-02-01T09:00:00Z',source_url:'https://www.studio.example/roles/1?utm_source=web',
  apply_url:'https://studio.example/roles/1/apply'};
test('normalize source identity without changing the original application link',()=>{
  const parsed=jobs.parseProposal(valid);
  assert.equal(parsed.country,'DE');assert.equal(parsed.source_identity,'https://studio.example/roles/1');
  assert.equal(parsed.apply_url,valid.apply_url);
  assert.equal(jobs.parseProposal({...valid,source_url:'https://studio.example/roles/1/#section'}).source_identity,parsed.source_identity);
  assert.notEqual(jobs.parseProposal({...valid,source_url:'https://studio.example/roles/1?job=2'}).source_identity,parsed.source_identity);
  assert.equal(jobs.parseProposal({...valid,permission:'granted',evidence:'Email ID 678'}).permission,'granted');
});
for(const key of Object.keys(valid)) test('missing '+key+' rejected',()=>{
  const candidate={...valid};delete candidate[key];assert.equal(jobs.parseProposal(candidate),null);
});
for(const [key,bad] of Object.entries({pay:'maybe',permission:'granted',source_key:'x'.repeat(170),country:'XX',
  deadline:'2030-02-30',last_checked_at:'2099-01-01T12:00:00Z',created_by_agent:true,created_by:'other',
  status:'approved',agent_source:'bogus',source_identity:'bogus',description:'full text',user_id:'member'})){
  test('reject invalid or privileged '+key,()=>assert.equal(jobs.parseProposal({...valid,[key]:bad}),null));
}
for(const url of ['https://www.cinegenius.co/jobs','https://cinegenius.co./','https://careers.crew-united.com/job','http://studio.example',
  'javascript:alert(1)','https://foo:pass@example.org','https://localhost/','https://127.0.0.1/','https://[::1]/']){
  test('disallowed employer and source '+url,()=>{
    for(const field of ['apply_url','source_url'])assert.equal(jobs.parseProposal({...valid,[field]:url}),null);
  });
}

function load(file,mocks){
  const js=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}};
  new Function('require','module','exports','process',js)(name=>{
    assert.ok(Object.hasOwn(mocks,name),name);return mocks[name];
  },mod,mod.exports,{env:{JOB_PROPOSAL_AGENT_USER_IDS:'job-agent'}});
  return mod.exports;
}
function fixture(actor,admin=false,audited=true){
  const calls=[];
  const mocks={
    'server-only':{},'next/server':{NextResponse},'next-intl/server':{getTranslations:async()=>key=>key},
    '@/lib/request-origin':origins,'@/lib/external-jobs':jobs,'@/lib/bounded-request':{readRequestBody:req=>req.json()},
    '@/lib/auth':{requireAdmin:async()=>admin?{userId:actor}:new NextResponse(null,{status:403}),
      requireAuth:async()=>actor?{userId:actor}:new NextResponse(null,{status:401})},
    '@/lib/db':{db:{rpc:async(name,params)=>{calls.push({name,params});return {data:name==='submit_job_proposal'?id:true};}}},
    '@/lib/admin-audit':{startAdminAudit:async()=>audited?{id}:null,finishAdminAudit:async()=>true},
  };
  mocks['@/lib/external-jobs-server']=load('external-jobs-server.ts',mocks);
  return {calls,agent:load('../app/api/job-proposals/route.ts',mocks),admin:load('../app/api/admin/job-proposals/route.ts',mocks)};
}
const req=(body,origin='https://cinegenius.co')=>new NextRequest('https://cinegenius.co/api/job-proposals',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('agent can only submit and cannot self-attribute, self-approve, or read even with overlapping roles',async()=>{
  const f=fixture('job-agent',true);
  assert.deepEqual(Object.keys(f.agent),['POST']);
  assert.equal((await f.agent.POST(req({...valid,status:'approved'}))).status,400);
  assert.equal((await f.admin.GET(req({}))).status,403);
  assert.equal((await f.admin.PATCH(req({}))).status,403);
  assert.equal((await f.agent.POST(req(valid))).status,201);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].params.p_actor,'job-agent');assert.equal(f.calls[0].params.p_agent,true);
});
test('guests, members and foreign origins have no writes',async()=>{
  for(const actor of [null,'member']){
    const f=fixture(actor);
    assert.equal((await f.agent.POST(req(valid))).status,actor?403:401);
    assert.equal((await f.admin.POST(req(valid))).status,403);assert.deepEqual(f.calls,[]);
  }
  const f=fixture('reviewer',true);
  assert.equal((await f.admin.POST(req(valid,'https://elsewhere.example'))).status,400);assert.deepEqual(f.calls,[]);
});
test('review is separate, requires reason, revision and available audit',async()=>{
  const action={id,action:'approve',verified:'yes',reason:'Checked with employer',revision:1};
  const f=fixture('editor',true);
  assert.equal((await f.admin.POST(req(valid))).status,201);assert.equal(f.calls[0].params.p_agent,false);
  for(const patch of [{verified:undefined},{verified:'no'},{reason:'x'},{revision:null},{p_actor:'elsewhere'},{action:'publish'}])
    assert.equal((await f.admin.PATCH(req({...action,...patch}))).status,400);
  assert.equal(f.calls.length,1);
  assert.equal((await f.admin.PATCH(req(action))).status,200);
  assert.equal(f.calls.at(-1).name,'review_job_proposal');
  const denied=fixture('editor',true,false);
  assert.equal((await denied.admin.PATCH(req(action))).status,503);assert.deepEqual(denied.calls,[]);
});
