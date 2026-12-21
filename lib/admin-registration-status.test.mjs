import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const {NextResponse} = require('next/server');
function compile(path) {
  return ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText;
}
const reader = compile('./admin-registration-status.ts');
const route = compile('../app/api/admin/registration-status/route.ts');
const sent = 'sign_up.email_address.verification.code_sent';
const verified = 'sign_up.email_address.verified';
const group = (id, status, events = [sent]) => ({
  group_id:id, object:'log_group', group_type:'sign_up', started_at:Date.now()-3000, status,
  matched_event_count:events.length, events:events.map(type=>({type})), has_more_events:false,
  private:'sensitive-address@example.invalid',
});
const page = (data=[], more='false') => Response.json({data, cursor:{
  next_page_status:more, starting_after:more==='false'?null:'page-two', retention_limit_reached:false,
}});
function fixture({admin=true, allowed=true, load=()=>page(), key='test-key'}={}) {
  const reads=[], limits=[];
  const mod={exports:{}};
  new Function('require','module','exports','process','fetch',reader)(name=>{assert.equal(name,'server-only');return {}},mod,mod.exports,
    {env:{CLERK_SECRET_KEY:key}}, async (url,init) => {
      const parsed=new URL(url);
      reads.push({parsed,init});
      const q=parsed.searchParams;
      return load(q.get('type'),q.get('starting_after'));
    });
  const deps={
    'next/server':{NextResponse},
    'next-intl/server':{getTranslations:async namespace=>key=>namespace+'.'+key},
    '@/lib/auth':{requireAdmin:async()=>admin?{userId:'staff'}:NextResponse.json({}, {status:403})},
    '@/lib/rateLimit':{rateLimit:async(...args)=>{limits.push(args);return {allowed}}},
    '@/lib/admin-registration-status':mod.exports,
  };
  const api={exports:{}};
  new Function('require','module','exports',route)(name=>deps[name],api,api.exports);
  return {reads,limits, get:()=>api.exports.GET(new Request('https://example.invalid/api/admin/registration-status?identifier=never-forward'))};
}

test('only a global, unlocked admin can request the summary and denied requests do not query Clerk',async()=>{
  for(const [input,status,n] of [[{admin:false},403,0],[{allowed:false},429,1],[{key:''},503,1]]) {
    const f=fixture(input);
    assert.equal((await f.get()).status,status);
    assert.equal(f.limits.length,n);
    assert.equal(f.reads.length,0);
  }
});

test('the one-day check keeps open verifications, input errors, service errors and other rejections distinct',async()=>{
  const f=fixture({load(type,cursor){
    if(type==='sign_up.*') {
      if(!cursor) return page([group('open',null,[sent,sent]),group('done','completed',[sent,verified])],'unknown');
      return page([group('open',null),group('verified',null,[sent,verified]),group('old','abandoned'),group('failed','failed'),group('external',null,['sign_up.created']),group('new',null)]);
    }
    const codes=type==='sign_up.failed'?['form_identifier_exists','unknown_failure','service_unavailable']:['form_password_incorrect','form_identifier_not_found','user_banned',null];
    return page(codes.map((error_code,i)=>({id:String(i),event_time:Date.now()-1500,object:'log',type,payload:{error_code,identifier:'never-forward'}})));
  }});
  const result=await f.get();
  assert.equal(result.status,200);
  const {checkedAt,...counts}=await result.json();
  assert.deepEqual(counts,{unconfirmed:2,input:3,technical:1,other:3});
  for(const header of ['cache-control','cdn-cache-control','vercel-cdn-cache-control'])assert.match(result.headers.get(header),/no-store/);
  assert.equal(f.reads.length,4);
  for(const {parsed,init} of f.reads) {
    assert.equal(parsed.host,'api.clerk.com');
    assert.equal(parsed.pathname,'/v1/logs');
    assert.equal(parsed.searchParams.get('event_time_before'),String(checkedAt));
    assert.equal(parsed.searchParams.get('event_time_after'),String(checkedAt-86400000));
    assert.equal(parsed.searchParams.get('payload_fields'),parsed.searchParams.get('view')==='flat'?'error_code':null);
    assert.doesNotMatch(parsed.href,/never-forward|test-key/);
    assert.equal(init.cache,'no-store');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer test-key');
  }
});

for (const [reason,load] of [
  ['missing cursor',()=>Response.json({data:[]})],
  ['expired access',()=>Response.json({secret:'private-failure'},{status:403})],
  ['truncated events',type=>type==='sign_up.*'?page([{...group('a',null),has_more_events:true}]):page()],
  ['short retention',()=>Response.json({data:[],cursor:{retention_limit_reached:true,next_page_status:'false'}})],
  ['wrong log type',()=>page([{object:'wrong'}])],
  ['stalled cursor',()=>page([],'true')],
  ['page limit',(_type,cursor)=>Response.json({data:[],cursor:{retention_limit_reached:false,next_page_status:'unknown',starting_after:(cursor??'')+'a'}})],
  ['request failure',()=>{throw new Error('private-failure')}],
]) test('partial results never appear as zero or expose provider data: '+reason,async()=>{
  const f=fixture({load});
  const response=await f.get();
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:'AdminRegistration.unavailable'});
  assert.ok(f.reads.length <= 12);
  assert.match(response.headers.get('cache-control'),/no-store/);
});
