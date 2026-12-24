import { parseCompanyVideos } from './company-video.ts';
import {profileLinkUrl} from './profile-links.ts';
import * as places from './places/catalog.ts';
import * as placeCore from './places/core.ts';
import * as locations from './profile-locations-server.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
const require=createRequire(import.meta.url);
function fixture({managed = false} = {}){const calls=[];let visible=true;
 const db=createClient('https://fixture.invalid','own-test-key',{auth:{persistSession:false},global:{fetch:async input=>{
 const u=new URL(input),t=u.pathname.split('/').at(-1);calls.push(u);
 if(t==='company_catalog_summary')return Response.json({total:1,categories:['kamera']});
 if(t==='privacy_visible_listings'){
  const columns=new Set('place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id,title,type,category,price,city,image_url,created_at,metadata'.split(','));
  const requested=(u.searchParams.get('select')??'').split(',').map(s=>s.trim().split(':').at(-1).split('->')[0]);
  if(requested.some(name=>!columns.has(name)))return new Response(JSON.stringify({code:'42703',message:'Unknown listing column'}),{status:400,headers:{'content-type':'application/json'}});
  const rows=u.searchParams.get('published')==='eq.true'&&u.searchParams.get('company_id')==='eq.own-company'?[{id:'public-offer',title:'Own public lamp',type:'prop'}]:[{id:'private-offer'}];
  return new Response(JSON.stringify(rows),{headers:{'content-type':'application/json'}});
 }
 const rows=t==='company_members'?[{id:'public-member',user_id:'public',status:'accepted',public_titles:['Produktion']},{id:'private-member',user_id:'private',status:'accepted'}]:t==='profiles'?[{user_id:'public',display_name:'Own test member',slug:'own-test',avatar_url:null}]:t==='company_equipment'?(u.searchParams.get('published')==='eq.true'?[{id:'published-fixture'}]:[{id:'published-fixture'},{id:'private-fixture'}]):[];
 return new Response(JSON.stringify(rows),{headers:{'content-type':'application/json'}});
 }}});
 const code=ts.transpileModule(readFileSync(new URL('../app/companies/[slug]/page.tsx',import.meta.url),'utf8')+'\nexport {getCompanyPublicData,publicCatalogPreview};',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const deps={'@/lib/company-video':{parseCompanyVideos},'@/lib/managed-services-server': {servicePublicRoutes: async ids => managed ? ids.map(listing_id => ({listing_id})) : []},
    '@/lib/profile-links': {profileLinkUrl},
    '@/components/schools/WebsitePublic': {default: () => null},
    '@/components/companies/PublicCompanyNewsSection':{default:()=>null},'@/components/apps/PublicProfileApps':{default:()=>null},'@/lib/places/catalog':places,'@/lib/places/core':placeCore,'next-intl/server':{getLocale:async()=> 'de'},'@/lib/profile-locations-server':locations,'@/components/organizations/PublicOrganizationLinks':{default:()=>null},'@/lib/responsible-person-server':{publicResponsiblePerson:async()=>null},'@/lib/db':{db},'@/lib/linked-profile-access':{visibleLinkedProfileIds:async()=>new Set(visible?['public']:[])},'next/navigation':{},'@clerk/nextjs/server':{},'./CompanyDetail':{},'@/lib/company-membership-requests':{isPublicCompanyMembership:s=>s==='accepted'}};
 const m={exports:{}};new Function('require','module','exports',code)(n=>deps[n]??require(n),m,m.exports);
 return {...m.exports,calls,hide:()=>{visible=false;}};
}
test('company public page excludes private equipment and private linked identities, and rechecks changed permissions',async()=>{
 const f=fixture();let result=await f.getCompanyPublicData('own-company','owner');assert.equal(result.members.length,1);assert.equal(result.members[0].profile.display_name,'Own test member');assert.equal(result.equipment,undefined);assert.ok(!f.calls.some(u=>u.pathname.endsWith('/company_equipment')), 'catalogue is fetched separately with pagination and publication checks');
 assert.ok(f.calls.filter(u=>u.pathname.endsWith('/profiles')).every(u=>!u.searchParams.get('user_id').includes('private')));
 f.hide();result=await f.getCompanyPublicData('own-company','owner');assert.equal(result.members.length,0);
});

test('company profile loads its published offers with the listing schema, independent of company location settings',async()=>{
 const result=await fixture().getCompanyPublicData('own-company','owner');
 assert.deepEqual(result.listings,[{id:'public-offer',title:'Own public lamp',type:'prop'}]);
});

test('company links never attribute a managed service to the underlying provider', async () => {
  const f = fixture({managed:true});
  assert.deepEqual((await f.getCompanyPublicData('own-company','owner')).listings, []);
  assert.ok(f.calls.some(url=>url.pathname.endsWith('/privacy_visible_listings')));
  assert.ok(!f.calls.some(url=>url.pathname.endsWith('/listings')));
});

test('catalog preview uses published items of this company only and omits private equipment fields', async () => {
  const f = fixture();
  const page = await f.publicCatalogPreview('own-company');
  assert.deepEqual(page.data, [{id:'published-fixture'}]);
  const params = f.calls.find(url=>url.pathname.endsWith('/company_equipment')).searchParams;
  assert.equal(params.get('company_id'),'eq.own-company');
  assert.equal(params.get('published'),'eq.true');
  assert.equal(params.get('limit'),'24');
  assert.doesNotMatch(params.get('select'),/\*|catalog_reference|moderation|revision|user_id/);
});
