import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import * as policy from './admin-policy.ts';
import {intlServerFor} from './i18n-test-fixture.mjs';
const require=createRequire(import.meta.url),id='10000000-0000-4000-8000-000000000001';
function load(path,mocks){const m={exports:{}};const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(n=>Object.hasOwn(mocks,n)?mocks[n]:require(n),m,m.exports);return m.exports;}
function fixture({code,route=true,photoAccess=false}={}){
 const calls={fallback:0,profiles:0,rpc:[]};
 const db={rpc:async(name,args)=>{calls.rpc.push({name,args});return{data:name==='service_public_routes'?(route?[{listing_id:id,scope_id:id,service:'location',country:'MX'}]:[]):[{id,service:'location'}],error:code?{code}:null}},from(){calls.profiles++;return{select:()=>({in:async()=>({data:[{user_id:'colleague',avatar_url:'/owned-photo.webp'}]})})}}};
 const api=load('./managed-services-server.ts',{'server-only':{},'@/lib/db':{db},'@/lib/listing-provider':{getListingProvider:async()=>{calls.fallback++;return{name:'Original provider'}}},'@/lib/managed-services':{serviceName:key=>key==='location'?'CineGenius Location Service':'CineGenius Marktservice'},'@/lib/profile-privacy-server':{profileAccessFor:async()=>new Map([['colleague',{profile:photoAccess}]])},'@/lib/support-identity':{SUPPORT_NAME:'CineGenius Support',SUPPORT_ACTOR_ID:'cinegenius-support'}});
 return{...api,calls};
}
test('managed public contact contains only the official service; private owner and responsible person never leak through fallback',async()=>{
 const f=fixture();const p=await f.getServiceListingProvider({id,user_id:'private-owner',company_id:id,responsible_person:{email:'private@example.test'}},null);
 assert.equal(p.name,'CineGenius Location Service');assert.equal(p.href,null);assert.equal(p.responsible,null);assert.equal(p.contactUserId,'cinegenius-support');assert.equal(f.calls.fallback,0);assert.ok(!JSON.stringify(p).includes('private'));
});
test('only an absent migration or genuinely unassigned offer retains the original provider path',async()=>{
 for(const options of [{route:false},{code:'PGRST202'},{code:'42883'}]){const f=fixture(options);assert.equal((await f.getServiceListingProvider({id},null)).name,'Original provider');assert.equal(f.calls.fallback,1);}
 for(const code of ['42501','57014','XX000']){const f=fixture({code});await assert.rejects(()=>f.getServiceListingProvider({id},null));assert.equal(f.calls.fallback,0);}
});
test('customer conversation labels name the original service without retrieving any private provider record',async()=>{const f=fixture();assert.equal(await f.serviceConversationName(id),'CineGenius Location Service');assert.deepEqual(f.calls.rpc[0],{name:'service_conversation_labels',args:{p_ids:[id]}});assert.equal(f.calls.profiles,0);});
test('employee photos require explicit opt-in and visibility to the current colleague',async()=>{const row={user_id:'colleague',use_photo:true};assert.equal((await fixture().serviceTeamPhotos([row],'viewer'))[0].avatar,null);assert.equal((await fixture({photoAccess:true}).serviceTeamPhotos([row],'viewer'))[0].avatar,'/owned-photo.webp');const f=fixture();await f.serviceTeamPhotos([{...row,use_photo:false}],'viewer');assert.equal(f.calls.profiles,0);});
test('service attachments recheck scoped access before storage and never use a client storage path',async()=>{
 for(const denied of [true,false]){
  let downloads=0,args;
  const route=load('../app/api/managed-services/attachments/[id]/route.ts',{'next/server':{NextResponse},'@/lib/auth':{requireStaff:async()=>({userId:'staff'})},'@/lib/admin-policy':policy,'@/lib/managed-services':{serviceUuid:s=>s===id},'@/lib/protected-media':{PROTECTED_MEDIA_BUCKET:'protected-media'},'@/lib/db':{db:{rpc:async(name,input)=>{assert.equal(name,'service_attachment');args=input;return denied?{error:{code:'42501'}}:{data:{mime_type:'application/pdf',storage_path:'private-checked-key',filename:'document.pdf'}}},storage:{from:bucket=>({download:async path=>{downloads++;assert.equal(bucket,'message-documents');assert.equal(path,'private-checked-key');return{data:new Blob(['synthetic pdf'])}}})}}}});
  const res=await route.GET(new NextRequest('https://fixture.test/api/managed-services/attachments/'+id+'?path=foreign-key'),{params:Promise.resolve({id})});assert.equal(res.status,denied?403:200);assert.equal(downloads,denied?0:1);assert.equal(args.p_actor,'staff');assert.match(res.headers.get('cache-control'),/no-store/);
 }
});
test('country media denial happens before any private image or proof-document read',async()=>{
 class ReviewError extends Error{constructor(code,status){super(code);this.code=code;this.status=status;}}
 let reads=0;
 const route=load('../app/api/managed-services/reviews/[kind]/[id]/media/route.ts',{'next/server':{NextResponse},'next-intl/server':intlServerFor(),'@/lib/admin-review-server':{ReviewError,REVIEW_HEADERS:{'Cache-Control':'private, no-store'},loadReviewSource:async(_kind,_id,country)=>{assert.equal(country,true);throw new ReviewError('forbidden',403)}},'@/lib/admin-review-media':{readReviewImage:async()=>{reads++;}},'@/lib/verification':{verificationDocument:()=>null},'@/lib/protected-media':{},'@/lib/db':{db:{from(){reads++;throw Error('Must not access storage')}}}});
 for(const query of ['?index=0','?document=true&version=1']){const response=await route.GET(new NextRequest('https://fixture.test/api/managed-services/reviews/profile/'+id+'/media'+query),{params:Promise.resolve({kind:'profile',id})});assert.equal(response.status,403);assert.match(response.headers.get('cache-control'),/no-store/);}
 assert.equal(reads,0);
});
