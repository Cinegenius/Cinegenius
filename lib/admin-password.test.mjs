import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve, dirname} from 'node:path';
import ts from 'typescript';
import {NextRequest, NextResponse} from 'next/server.js';
import {issueAdminPasswordToken, adminPasswordTokenExpiry} from './admin-password-token.ts';
import * as policy from './admin-password-policy.ts';
const require = createRequire(import.meta.url), root = process.cwd();
const key = 'synthetic-secret-for-tests-only';
const identity = {userId: 'main', sessionId: 'session-main'};
function load(file, mocks, env = {}) {
  const path = resolve(root, file), mod = {exports: {}};
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','module','exports','process',compiled)(id => {
    if (id in mocks) return mocks[id];
    if (id.startsWith('@/') || id.startsWith('.')) {let p = id.startsWith('@/') ? resolve(root,id.slice(2)) : resolve(dirname(path),id); if (!existsSync(p)) p += '.ts'; return load(p,mocks,env);}
    return require(id);
  },mod,mod.exports,{env}); return mod.exports;
}
test('unlock is signed, session/account-bound, expires exactly, and cannot be extended or forged', () => {
  const now = 1800000000000, issued = issueAdminPasswordToken(identity,key,now);
  assert.equal(adminPasswordTokenExpiry(issued.token,identity,key,now),issued.expires);
  assert.equal(adminPasswordTokenExpiry(issued.token,identity,key,issued.expires-1),issued.expires);
  for (const [token, who, secret, time] of [
    [issued.token,identity,key,issued.expires], [issued.token,identity,'rotated-key',now],
    [issued.token,{...identity,userId:'other'},key,now], [issued.token,{...identity,sessionId:'new-session'},key,now],
    [issued.token,{...identity,sessionId:null},key,now], [issued.token,identity,undefined,now],
    [issued.token.replace('v1.','v2.'),identity,key,now], [issued.token.replace(/.$/,'!'),identity,key,now],
    [issued.token.replace(String(issued.expires/1000),String(issued.expires/1000+1)),identity,key,now],
    [issued.token,identity,key,now-1000], ['x'.repeat(200),identity,key,now],
  ]) assert.equal(adminPasswordTokenExpiry(token,who,secret,time),null);
  assert.doesNotMatch(issued.token,/main|session|password/);
});

function fixture({userId='main',sessionId='session-main',access=true,dbError=false,allowed=true,passwordEnabled=true,verify=true,banned=false,locked=false}={}) {
  const calls=[]; const state={userId,sessionId,access,dbError,allowed,passwordEnabled,verify,banned,locked};
  const env={NODE_ENV:'production',ADMIN_USER_IDS:'main',CLERK_SECRET_KEY:key};
  const route=load('app/api/access/admin/route.ts',{
    'next/server':{NextResponse},
    '@clerk/nextjs/server':{auth:async()=>({userId:state.userId,sessionId:state.sessionId}),clerkClient:async()=>({users:{
      getUser:async()=>({passwordEnabled:state.passwordEnabled,banned:state.banned,locked:state.locked}),
      verifyPassword:async args=>{calls.push(['verify',args]);if(state.verify instanceof Error)throw state.verify;return {verified:state.verify};},
    }})},
    '@/lib/db':{db:{rpc:async(name,args)=>{calls.push(['db',name,args]);return {data:state.access,error:state.dbError?{message:'PRIVATE DATABASE'}:null};}}},
    '@/lib/rateLimit':{rateLimit:async(...args)=>{calls.push(['rate',...args]);return {allowed:state.allowed};}},
  },env);
  const req=(body={},options={})=>new NextRequest('https://www.cinegenius.co/api/access/admin',{method:options.method??'POST',headers:{origin:options.origin??'https://www.cinegenius.co','Content-Type':'application/json',...(options.cookie?{cookie:options.cookie}:{})},...(options.method==='GET'||options.method==='DELETE'?{}:{body:typeof body==='string'?body:JSON.stringify({accountId:state.userId,sessionId:state.sessionId,password:'synthetic-password',...body})})});
  return {...route,state,calls,req};
}
test('verified main admin receives only a secure, host-only, HttpOnly unlock',async()=>{
  const f=fixture(),res=await f.POST(f.req()); assert.equal(res.status,200);
  const cookie=res.headers.get('set-cookie'); assert.match(cookie,/^__Host-cg-admin-unlock=/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=strict/i);assert.match(cookie,/Path=\//);assert.match(cookie,/Max-Age=1800/);assert.doesNotMatch(cookie,/Domain=/i);
  assert.match(res.headers.get('cache-control'),/private.*no-store/); assert.deepEqual(f.calls.find(c=>c[0]==='verify')[1],{userId:'main',password:'synthetic-password'});
  assert.doesNotMatch(await res.text(),/synthetic-password|session-main|secret/);
});
test('country staff can unlock but receives no additional permission; revoked grants cannot unlock',async()=>{
  const f=fixture({userId:'mexico',sessionId:'session-mx'});assert.equal((await f.POST(f.req({p_admin:true,admin:true}))).status,200);
  const args=f.calls.filter(c=>c[0]==='db').map(c=>c[2]);assert.equal(args.length,2);args.forEach(a=>assert.deepEqual(a,{p_actor:'mexico',p_admin:false,p_scope:null}));
  f.state.access=false;const res=await f.POST(f.req());assert.equal(res.status,403);assert.equal(res.headers.get('set-cookie'),null);
});
test('missing/changed sessions, foreign origins, malformed bodies, bans, missing passwords and rate limits never issue a token',async()=>{
  for(const [options,body,status] of [[{userId:null},{},401],[{sessionId:null},{},401],[{access:false,userId:'ordinary'},{},403],[{dbError:true,userId:'staff'},{},503],[{allowed:false},{},429],[{passwordEnabled:false},{},409],[{banned:true},{},403],[{locked:true},{},403],[{},{accountId:'other'},409],[{},{sessionId:'other-session'},409],[{},{password:''},400],[{},{password:'x'.repeat(1025)},400],[{},'not json',400],[{},'null',400]]) {
    const f=fixture(options),res=await f.POST(f.req(body));assert.equal(res.status,status,JSON.stringify(options));assert.equal(res.headers.get('set-cookie'),null);assert.ok(!f.calls.some(c=>c[0]==='verify'));
  }
  const f=fixture();assert.equal((await f.POST(f.req({}, {origin:'https://evil.invalid'}))).status,403);assert.equal(f.calls.length,0);
});
test('wrong passwords and provider failures fail closed without leaking provider diagnostics',async()=>{
  for(const [verify,status] of [[false,400],[Object.assign(new Error('PRIVATE PASSWORD'),{errors:[{code:'form_password_incorrect'}]}),400],[new Error('PRIVATE PASSWORD'),503]]) {
    const f=fixture({verify}),res=await f.POST(f.req());assert.equal(res.status,status);assert.equal(res.headers.get('set-cookie'),null);assert.doesNotMatch(await res.text(),/PRIVATE|PASSWORD/);
  }
});
test('status requires current staff rights, lock deletes only the unlock cookie',async()=>{
  const f=fixture(),issued=issueAdminPasswordToken(identity,key),cookie=`${policy.adminPasswordCookie(true)}=${issued.token}`;
  assert.equal((await (await f.GET(f.req({}, {method:'GET',cookie}))).json()).expires,issued.expires);
  assert.equal((await (await f.GET(f.req({}, {method:'GET'}))).json()).expires,null);
  const res=await f.DELETE(f.req({}, {method:'DELETE'}));assert.match(res.headers.get('set-cookie'),/Max-Age=0/);assert.doesNotMatch(res.headers.get('set-cookie'),/__session|cg_locale/);
  assert.equal((await f.DELETE(f.req({}, {method:'DELETE',origin:'https://evil.invalid'}))).status,403);
  assert.ok(!f.calls.some(c=>c[0]==='verify'));
});

test('handler guards require both the existing permission and the session-bound unlock',async()=>{
  for(const [who,token,adminStatus,staffStatus] of [[identity,null,403,403],[identity,issueAdminPasswordToken(identity,key).token,200,200],[{userId:'staff',sessionId:'s'},issueAdminPasswordToken({userId:'staff',sessionId:'s'},key).token,403,200],[{userId:null,sessionId:null},null,401,401]]){
    const mocks={'server-only':{},'@clerk/nextjs/server':{auth:async()=>who},'next/server':{NextResponse},'next/headers':{cookies:async()=>({get:()=>token?{value:token}:undefined})},'next-intl/server':{getTranslations:async()=>key=>key},'next/navigation':{redirect:()=>{throw new Error('redirect');}}};
    const api=load('lib/auth/index.ts',mocks,{ADMIN_USER_IDS:'main',CLERK_SECRET_KEY:key});
    const admin=await api.requireAdmin(),staff=await api.requireStaff();assert.equal(admin instanceof NextResponse?admin.status:200,adminStatus);assert.equal(staff instanceof NextResponse?staff.status:200,staffStatus);
    assert.equal(await api.isAdminSession(),adminStatus===200);
  }
});

function proxyFixture(who=identity, token) {
  let protections=0;
  const auth=Object.assign(async()=>who,{protect:async()=>{protections++;if(!who.userId)throw new Error('sign_in_required');}});
  const mocks={
    '@/lib/app-restore-maintenance':{restoreMaintenanceResponse:async()=>null},
    '@/lib/editorial-agent-policy':{editorialCredentialValid:()=>false,editorialRouteAllowed:()=>false},
    'next-intl':{createTranslator:()=>key=>key},'@/lib/i18n/messages':{loadMessages:async()=>({System:{}})},'@/lib/i18n/locales':{resolveLocale:()=> 'de'},
    '@/lib/request-origin':{trustedMutationOrigin:({requestUrl,origin})=>new URL(requestUrl).origin===origin},
    '@/lib/media-optimizer-guard':{mediaOptimizerBlockStatus:async()=>null},
    'next/server':{NextRequest,NextResponse},
    '@clerk/nextjs/server':{clerkMiddleware:fn=>request=>fn(auth,request),createRouteMatcher:require('@clerk/nextjs/server').createRouteMatcher},
  };
  const api=load('proxy.ts',mocks,{NODE_ENV:'production',ADMIN_USER_IDS:'main',CLERK_SECRET_KEY:key});
  return {get protections(){return protections;},run:(path,method='GET')=>api.default(new NextRequest('https://www.cinegenius.co'+path,{method,headers:{origin:'https://www.cinegenius.co',...(token?{cookie:`${policy.adminPasswordCookie(true)}=${token}`}:{})}}),{})};
}
test('real proxy gates admin and country pages, private APIs and RSC paths without losing the safe return path',async()=>{
  const locked=proxyFixture();
  for(const path of ['/admin','/admin/team?country=MX&_rsc=test','/services','/services/admin','/services/offers','/mitgestalten/koordination']){
    const res=await locked.run(path);assert.equal(res.status,307,path);const url=new URL(res.headers.get('location'));assert.equal(url.pathname,'/access/admin');assert.doesNotMatch(url.searchParams.get('returnTo'),/_rsc/);assert.match(res.headers.get('cache-control'),/no-store/);
  }
  for(const path of ['/api/admin/accounts','/api/admin/team','/api/managed-services','/api/managed-services/admin','/api/managed-services/country','/api/managed-services/offers','/api/apps/review-media']){
    const res=await locked.run(path,'POST');assert.equal(res.status,403,path);assert.equal((await res.json()).code,'admin_password_required');
  }
  const staff=proxyFixture({userId:'staff',sessionId:'s'});assert.equal((await staff.run('/services/admin')).status,307);assert.equal(new URL((await staff.run('/admin')).headers.get('location')).pathname,'/');
});
test('valid unlock retains main-admin restrictions and does not gate public/member pages, inquiries or recovery',async()=>{
  const open=proxyFixture(identity,issueAdminPasswordToken(identity,key).token);
  for(const path of ['/admin','/services/admin','/api/admin/accounts','/api/managed-services'])assert.equal((await open.run(path)).headers.get('x-middleware-next'),'1');
  const staffIdentity={userId:'staff',sessionId:'s'},staff=proxyFixture(staffIdentity,issueAdminPasswordToken(staffIdentity,key).token);
  assert.equal((await staff.run('/api/admin/team')).status,403);
  const ordinary=proxyFixture({userId:'member',sessionId:'member-session'});
  for(const path of ['/locations','/companies','/dashboard','/access/admin','/sign-in?recovery=1'])assert.equal((await ordinary.run(path)).headers.get('x-middleware-next'),'1',path);
  assert.equal((await ordinary.run('/api/managed-services/inquiries','POST')).headers.get('x-middleware-next'),'1');
  const copied=proxyFixture(staffIdentity,issueAdminPasswordToken(identity,key).token);assert.equal((await copied.run('/api/managed-services')).status,403);
});

test('customer inquiry drafts remain usable while service-team drafts need the password and keep current permissions',async()=>{
 const calls=[],id='11111111-1111-4111-8111-111111111111';
 const api=load('app/api/managed-services/drafts/route.ts',{
  'next/server':{NextResponse},'@/lib/auth':{requireAuth:async()=>({userId:'main'})},
  '@/lib/admin-password-server':{requireAdminPassword:async()=>NextResponse.json({code:'admin_password_required'},{status:403})},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},
  '@/lib/db':{db:{rpc:(name,args)=>{calls.push({name,args});return {abortSignal:async()=>({data:{revision:0},error:null})}}}},
 },{ADMIN_USER_IDS:'main'});
 const request=kind=>new NextRequest('https://www.cinegenius.co/api/managed-services/drafts?key='+encodeURIComponent(`service:${id}:${kind}:${id}`),{headers:{'X-Draft-Account':'main'}});
 assert.equal((await api.GET(request('inquiry'))).status,200);assert.equal(calls[0].args.p_admin,false);
 for(const kind of ['vendor','listing','case','reply','chat','profile'])assert.equal((await api.GET(request(kind))).status,403,kind);
 assert.equal(calls.length,1);
});
