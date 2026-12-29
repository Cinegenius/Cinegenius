import {NextRequest} from 'next/server.js';
import {createTranslator} from 'next-intl';
import {resolveLocale} from './i18n/locales.ts';
import {messagesFor} from './i18n-test-fixture.mjs';
import { mediaOptimizerBlockStatus } from "./media-optimizer-guard.ts";
import { trustedMutationOrigin } from "./request-origin.ts";
import * as protectedMedia from "./protected-media.ts";
import * as adminPasswordPolicy from './admin-password-policy.ts';
import * as adminPasswordToken from './admin-password-token.ts';
import * as editorialAgentPolicy from './editorial-agent-policy.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {isProtectedCreatePath,isPublicProfilePath} from './public-access.ts';
const require=createRequire(import.meta.url),ts=require('typescript');
const compiled=ts.transpileModule(readFileSync(new URL('../proxy.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const loaded={exports:{}};
let currentAuth;
const deps={
  '@/lib/admin-password-policy':adminPasswordPolicy,
  '@/lib/admin-password-token':adminPasswordToken,
  '@/lib/editorial-agent-policy':editorialAgentPolicy,
  '@/lib/app-restore-maintenance':{restoreMaintenanceResponse:async()=>null},
  'next-intl':{createTranslator},
  '@/lib/i18n/locales':{resolveLocale},
  '@/lib/i18n/messages':{loadMessages:async locale=>messagesFor(locale)},
 "@/lib/media-optimizer-guard": {mediaOptimizerBlockStatus},
 "@/lib/request-origin": {trustedMutationOrigin},
 "@/lib/protected-media": protectedMedia,
 '@clerk/nextjs/server':{clerkMiddleware:fn=>request=>fn(currentAuth,request),createRouteMatcher:paths=>req=>paths.some(p=>(p instanceof RegExp ? p : new RegExp(`^${p}$`)).test(req.nextUrl.pathname))},
 '@/lib/public-access':{isProtectedCreatePath,isPublicProfilePath},
};
new Function('require','module','exports',compiled)(name=>deps[name]??require(name),loaded,loaded.exports);
async function visit(path){
 const auth=async()=>({userId:null});let protectedCall=null;
 auth.protect=async options=>{protectedCall=options??{};throw new Error('test-sign-in-required')};
 currentAuth=auth;
 const url=new URL(path,'https://www.cinegenius.co');
 try{return {response:await loaded.exports.default(new NextRequest(url,{method:'GET'}),{}),protectedCall}}catch(error){assert.equal(error.message,'test-sign-in-required');return {protectedCall};}
}
test('all company and legal footer information pages reach the security-header response without authentication',async()=>{
 for(const path of ['/about','/help','/trust','/pricing','/datenschutz','/agb','/impressum','/ki-transparenz','/bildrechte']){
  const result=await visit(path);assert.equal(result.protectedCall,null,path);assert.equal(result.response.status,200,path);assert.equal(result.response.headers.get('X-Frame-Options'),'DENY',path);
 }
});
test('making the trust information page public does not open management, messages or neighboring paths',async()=>{
 for(const path of ['/trust/settings','/trustworthy','/bildrechte/settings','/ki-transparenz/settings','/ki-transparenz-extra','/dashboard','/profile','/messages','/projects/neu']){
  const {protectedCall}=await visit(path);assert.equal(protectedCall.unauthenticatedUrl,`https://www.cinegenius.co/sign-in?redirect_url=${encodeURIComponent(path)}`,path);
 }
 assert.equal((await visit('/admin')).response.status,307);
});
test('organization discovery routes are public while workspace, APIs and neighboring routes stay protected',async()=>{
 for(const path of ['/news','/news/test-organization/test-entry','/organizations/test-organization']){
  const result=await visit(path);assert.equal(result.protectedCall,null,path);assert.equal(result.response.status,200,path);
 }
 for(const path of ['/organization-dashboard','/organizations/test-organization/settings','/newsroom','/news/test-organization/test-entry/edit']){
  const {protectedCall}=await visit(path);assert.equal(protectedCall.unauthenticatedUrl,`https://www.cinegenius.co/sign-in?redirect_url=${encodeURIComponent(path)}`,path);
 }
 for(const path of ['/api/organizations','/api/organizations/workspace','/api/organizations/entries','/api/admin/organizations']){
  assert.equal((await visit(path)).response.status,401,path);
 }
});

test('tool discovery is public while private tool paths and AI generation remain protected',async()=>{
 const result=await visit('/tools');
 assert.equal(result.protectedCall,null);
 assert.equal(result.response.status,200);
 for(const path of ['/tools/private-scan','/tools-extra','/dashboard']){
  const {protectedCall}=await visit(path);
  assert.equal(protectedCall.unauthenticatedUrl,`https://www.cinegenius.co/sign-in?redirect_url=${encodeURIComponent(path)}`);
 }
 assert.equal((await visit('/api/genie')).response.status,401);
});

test('Native42 Network hub is exactly public without opening any Work, member or adjacent route',async()=>{
 const publicHub=await visit('/app/network');assert.equal(publicHub.protectedCall,null);assert.equal(publicHub.response.status,200);
 for(const path of ['/app/network/edit','/app/network-other','/app/workspace','/work','/work/teams','/schools/manage','/favorites','/messages?view=friends']){
  const {protectedCall}=await visit(path);assert.ok(protectedCall,path);
 }
});

test('a published Spotlight profile is reachable by guests while contact and private routes require sign-in', async()=>{
 const path='/spotlight/ab126429-0001-4332-8720-f832117b9124';
 for(const target of [path,path+'/profil']){
  const result=await visit(target);
  assert.equal(result.protectedCall,null,target);
  assert.equal(result.response.status,200,target);
 }
 for(const target of [path+'/kontakt',path+'/profil/edit',path+'/edit','/spotlight/einreichen','/spotlight/meine-beitraege','/spotlight/not-an-id/profil']){
  const {protectedCall}=await visit(target);
  assert.equal(protectedCall.unauthenticatedUrl,'https://www.cinegenius.co/sign-in?redirect_url='+encodeURIComponent(target),target);
 }
});
