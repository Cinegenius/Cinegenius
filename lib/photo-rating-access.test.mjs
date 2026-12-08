import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {intlServerFor} from './i18n-test-fixture.mjs';
import * as media from './protected-media.ts';

const image = 'https://test.supabase.co/storage/v1/object/public/images/owner/photo.jpg';
function fixture(options = {}) {
  const state = {viewer:'visitor', allowed:true, eligible:true, ...options};
  const profile = {user_id:'owner',profile_images:[{url:image,media_type:'bts'}],portfolio_images:[],...options.profile};
  const calls = [];
  class NextResponse extends Response {
    static json(body, init = {}) {const headers=new Headers(init.headers);headers.set('content-type','application/json');return new NextResponse(JSON.stringify(body), {...init,headers});}
  }
  const db = {from(table) {
    const call = {table, operations:[]}; calls.push(call);
    const q = {};
    for (const op of ['select','eq','upsert','order','limit']) q[op] = (...args) => {call.operations.push({op,args});return q;};
    const result = () => ({data:table === 'profiles' ? profile : [{reviewer_id:'visitor',rating:4}],error:null});
    q.maybeSingle = q.single = async () => result();
    q.then = (yes,no) => Promise.resolve(result()).then(yes,no);
    return q;
  }};
  const dependencies = {
    'server-only':{}, 'next/server':{NextResponse}, 'next/cache':{revalidatePath(){}},
    'next-intl/server':intlServerFor(options.locale ?? 'en'),
    '@clerk/nextjs/server':{auth:async()=>({userId:state.viewer})}, '@/lib/db':{db},
    '@/lib/trust':{canViewProfile:async()=>{if(state.permissionError)throw Error('unavailable');return state.allowed;},
      getPrivateProfileIds:async()=>new Set(state.privateProfile ? ['owner'] : []),anyBlockExists:async()=>!state.allowed},
    '@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},
    '@/lib/review-eligibility':{resolveReviewEligibility:async()=>state.eligible ? 'booking' : null},
    '@/lib/photo-rating-summary':{summarizePhotoRatings:rows=>({avg:rows.length?4:0,count:rows.length})},
    '@/lib/protected-media':media, '@/lib/protected-media-server':{readableProtectedMedia:async()=>null},
  };
  function load(path) {
    const m = {exports:{}};
    const js = ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    new Function('require','module','exports',js)(name=>{
      if(name === '@/lib/profile-comment-access') return load('./profile-comment-access.ts');
      if(Object.hasOwn(dependencies,name))return dependencies[name];
      throw Error('Unexpected import '+name);
    },m,m.exports);
    return m.exports;
  }
  const route=load('../app/api/profile-image-ratings/route.ts');
  const run=(method,url=image)=>route[method]({nextUrl:new URL('https://www.cinegenius.co/api/profile-image-ratings?'+new URLSearchParams({profile_id:'owner',image_url:url})),json:async()=>({profile_id:'owner',image_url:url,rating:4})});
  return {run,calls};
}

test('private photos, conflicting portfolio copies and withdrawn profile rights cannot reach rating reads or writes',async()=>{
  for(const method of ['GET','POST'])for(const options of [
    {profile:{profile_images:[{url:image,visibility:'private'}]}},
    {profile:{profile_images:[{url:image,public:false}],portfolio_images:[image]}},
    {allowed:false}, {allowed:false,privateProfile:true}, {permissionError:true},
    {profile:{profile_images:[],portfolio_images:[]}},
  ]){
    const f=fixture(options),response=await f.run(method);
    assert.equal(response.status,method==='POST'&&options.allowed===false?403:404,JSON.stringify(options));
    assert.equal(f.calls.some(c=>c.table==='profile_image_ratings'),false);
    assert.match(response.headers.get('cache-control'),/private.*no-store/);
    assert.equal(response.headers.get('vercel-cdn-cache-control'),'no-store');
  }
});

test('visible portfolio photos and permitted friends retain rating summaries and qualified writes',async()=>{
  for(const options of [{},{privateProfile:true},{profile:{profile_images:[],portfolio_images:[image]}}])for(const method of ['GET','POST']){
    const response=await fixture(options).run(method);
    assert.equal(response.status,200);
    assert.equal((await response.json()).count,1);
    assert.match(response.headers.get('cache-control'),/private.*no-store/);
  }
});

test('headshots, protected aliases, self-rating and unqualified reviewers remain excluded',async()=>{
  for(const method of ['GET','POST']){
    assert.equal((await fixture({profile:{profile_images:[{url:image,media_type:'headshot'}]}}).run(method)).status,404);
    assert.equal((await fixture().run(method,'https://www.cinegenius.co/api/media/owner/private.webp')).status,404);
  }
  assert.equal((await fixture({viewer:'owner'}).run('POST')).status,403);
  assert.equal((await fixture({eligible:false}).run('POST')).status,403);
  assert.equal((await fixture({viewer:null}).run('POST')).status,401);
});
