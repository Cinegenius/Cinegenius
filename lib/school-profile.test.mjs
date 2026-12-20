import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as schools from './schools.ts';
import * as media from './school-video.ts';
import * as videos from './shots-video.ts';
import * as protectedMedia from './protected-media.ts';
import {trustedMutationOrigin} from './request-origin.ts';

const photo='/api/media/owner/'+'a'.repeat(32)+'.webp';
const video={url:photo,video:true,title:'Film'};
const course={id:'one',title:'Regie',kind:'workshop',format:'onsite',languages:'DE',duration:'2',qualification:'',applicationUrl:'',start:'2028-02-29',end:'2028-03-01',teacher:'AB',price:'120 €'};
const project='c5b62b1f-ffee-49f1-be27-f75deedba885';
const school={...schools.emptySchool(),images:[photo],media:[video],courses:[course],projectIds:[project]};
test('course dates, links and gallery associations are validated before review',()=>{
  assert.deepEqual(schools.parseSchool(school),school);
  for(const c of [{start:'2027-02-29'},{end:'2028-02-27'},{start:''},{price:123},{applicationUrl:'javascript:alert(1)'}])
    assert.equal(schools.parseSchool({...school,courses:[{...course,...c}]}),undefined);
  for(const update of [{projectIds:['../admin']},{media:[video,video]},{media:[{...video,url:'/other'}]},{media:[{...video,title:'A'.repeat(161)}]}])
    assert.equal(schools.parseSchool({...school,...update}),undefined);
});
test('legacy edits preserve retained information and explicit removal works',()=>{
  const legacy={...school,courses:[{...course}]};
  delete legacy.media;delete legacy.projectIds;delete legacy.courses[0].teacher;
  assert.deepEqual(schools.schoolEdit(legacy,school),school);
  const cleared=schools.schoolEdit({...legacy,images:[],projectIds:[],courses:[{...course,teacher:''}]},school);
  assert.deepEqual(cleared.media,[]);assert.deepEqual(cleared.projectIds,[]);assert.equal(cleared.courses[0].teacher,'');
});
test('only exact private poster paths can address a clip',()=>{
  assert.equal(media.schoolClipKey(photo),'owner/'+'a'.repeat(32)+'.mp4');
  for(const p of [photo+'?x',photo.replace('owner','..'),photo.replace('webp','mp4'),'https://example.com'+photo,'/api/media/'+photo])assert.equal(media.schoolClipKey(p),null);
});
test('mobile playback supports single ranges, suffixes and seek bounds without caching',async()=>{
  for(const [range,status,bytes] of [[null,200,[1,2,3]],['bytes=0-1',206,[1,2]],['bytes=2-',206,[3]],['bytes=-1',206,[3]],['bytes=3-',416,[]],['bytes=0-1,2-3',416,[]],['bytes=-',416,[]]]){
    const r=media.clipResponse(Uint8Array.of(1,2,3),range);
    assert.equal(r.status,status);assert.deepEqual([...await r.bytes()],bytes);assert.match(r.headers.get('cache-control'),/no-store/);
  }
});
function load(file,mocks) {
  const out=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}};
  new Function('require','module','exports',out)(n=>{assert.ok(n in mocks,n);return mocks[n]},mod,mod.exports);
  return mod.exports;
}
function route() {
  const state={actor:null,review:false,manager:false,status:'submitted',school,attached:true,reads:0,writes:0};
  const bucket={async download(){state.reads++;if(state.withdraw)state.status='submitted';return {data:new Blob(['ok'])}},async upload(key,bytes){videos.inspectShotVideo(bytes);state.writes++;return {}}};
  const db={from(table){return {select(){return this},eq(){return this},async maybeSingle(){return {data:table==='media_assets'?{source_id:state.attached?'id':null,source_type:state.attached?'organization':null,owner_user_id:'owner'}:{moderation_status:state.status,school_details:state.school}}}}},storage:{from(name){assert.equal(name,media.SCHOOL_VIDEO_BUCKET);return bucket}}};
  const api=load('../app/api/media/school-video/route.ts',{
    '@/lib/auth':{getCurrentUser:async()=>state.actor?{userId:state.actor}:null,isAdminSession:async()=>state.review},
    '@/lib/db':{db},'@/lib/organization-access':{canManageOrganization:async()=>state.manager},
    '@/lib/protected-media-server':{storeProtectedMedia:async()=>photo},'@/lib/protected-media':protectedMedia,
    '@/lib/request-origin':{trustedMutationOrigin},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},
    '@/lib/schools':schools,'@/lib/school-video':media,'@/lib/shots-video':videos,
    '@/lib/uploadGuard':{buildStoragePath:()=>protectedMedia.protectedMediaKey(photo),validateUpload:async()=>({mime:'image/webp',ext:'webp',buffer:new ArrayBuffer(1)})}
  });
  const url='https://www.cinegenius.co'+schools.schoolVideoUrl(photo);
  return {state,get:async()=> (await api.GET(new Request(url))).status,
    post:async(bytes,origin='https://www.cinegenius.co')=>{
      const data=new FormData();data.set('video',new Blob([bytes],{type:'video/mp4'}),'test.mp4');data.set('poster',new Blob(['poster']),'poster.jpg');
      return (await api.POST(new Request(url,{method:'POST',headers:{origin,'content-length':String(bytes.length+800)},body:data}))).status;
    }};
}
test('only the uploader can preview an unassigned video, only managers and reviewers see drafts',async()=>{
  const {state,get}=route();state.attached=false;
  assert.equal(await get(),404);state.actor='stranger';assert.equal(await get(),404);
  assert.equal(state.reads,0);state.actor='owner';assert.equal(await get(),200);
  state.attached=true;assert.equal(await get(),404);state.manager=true;assert.equal(await get(),200);
  state.manager=false;state.actor='reviewer';state.review=true;assert.equal(await get(),200);
});
test('public playback rechecks review after download and denies removed clips',async()=>{
  const {state,get}=route();state.status='approved';assert.equal(await get(),200);
  state.withdraw=true;assert.equal(await get(),404);state.status='approved';state.school={...school,media:[]};
  assert.equal(await get(),404);assert.equal(state.reads,2);
});
test('upload requires a signed-in actor, trusted origin and validated MP4 before storage',async()=>{
  const {state,post}=route();
  const bytes=readFileSync(new URL('./fixtures/shots/synthetic-lime.mp4',import.meta.url));
  assert.equal(await post(bytes),401);state.actor='owner';
  assert.equal(await post(bytes,'https://other.test'),403);assert.equal(await post(Buffer.from('fake')),400);
  assert.equal(state.writes,0);assert.equal(await post(bytes),200);assert.equal(state.writes,1);
});
