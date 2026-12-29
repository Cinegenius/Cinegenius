import * as browseGeography from './browse-geography.ts';
import {homeCrewFixture} from './home-crew-fixture.mjs';
import {homeCompaniesFixture} from './home-companies-fixture.mjs';
import * as logoBackground from './company-logo-background.ts';
import * as occupationForm from "./occupation-form.ts";
import * as occupationFocus from './crew-occupations.ts';
import * as profilePrivacy from './profile-privacy.ts';
import {intlServerFor,translatorFor} from './i18n-test-fixture.mjs';
import * as marketplaceOffer from "./marketplace-offer.ts";
import * as marketplaceCatalog from "./marketplaceCategories.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as taxonomy from './profile-types.ts';
import {taxonomyLabel} from './departments.ts';
import * as providerFilters from './profile-provider-filters.ts';
import * as ranking from './rating-ranking.ts';
const require=createRequire(import.meta.url);
const checked='/api/media/profile-media/avatars/user_test/0123456789abcdef0123456789abcdef.webp';
const legacy='https://storage-test.supabase.co/storage/v1/object/public/listing-images/own-test.webp';
const clerk='https://img.clerk.com/own-test-avatar';
const rows=[checked,legacy,clerk,null,checked].map((avatar_url,index)=>({
 user_id:index===4?'private-test':`own-test-${index}`,slug:`own-test-${index}`,display_name:`Own Test ${index}`,
 avatar_url,location:'Own city',profile_type:'lighting',profile_types:['lighting'],positions:['Best Boy Electric'],
 created_at:new Date(Date.UTC(2026,9,28,12,index)).toISOString(),verified:false,role:null,tagline:null,
}));
function loadHomeCardRail(locale = "de"){
 const source=readFileSync(new URL('../components/HomeCardRail.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}},styles=new Proxy({},{get:(_target,key)=>String(key)});
 new Function('require','module','exports',code)(name=>name==='next-intl'?{useTranslations:namespace=>translatorFor(locale,namespace)}:name.endsWith('.module.css')?{default:styles}:require(name),mod,mod.exports);
 return mod.exports;
}
function fixture(listings=[],profileRows=rows,locale="de"){
 const db={from(table){const predicates=[];const q={select(){return q},eq(key,value){predicates.push(row=>row[key]===value);return q},in(key,values){predicates.push(row=>values.includes(row[key]));return q},not(key,_op,value){predicates.push(row=>row[key]!==value);return q},neq(){return q},order(){return q},limit(){return q},range(){return q},abortSignal(){return q},then(resolve){return Promise.resolve({data:table==='profiles'?profileRows.filter(row=>predicates.every(predicate=>predicate(row))):table==='privacy_visible_listings'?listings.filter(row=>predicates.every(predicate=>predicate(row))):[],error:null}).then(resolve)}};return q}};
 const noop=()=>null;
 const mocks = {...Object.fromEntries(['HomeCommunityNote','app/NativeHomePresentation','app/NativeHomePhotos','HomeDiscovery','HomeCommunityBoard','HomeCompanyPartners','HeroSearch','PageHeader'].map(name=>['@/components/'+name,{default:noop}])), '@/components/apps/HomeApps':{default:noop},'@/lib/home-companies':homeCompaniesFixture(db),'@/lib/company-logo-background':logoBackground,'@/components/HomeMap':{default:()=>React.createElement('div',{'data-home-map':'true'})},
    '@/lib/browse-geography':browseGeography,
    '@/lib/browse-preference-server':{preferredBrowsePlace:async()=>({place:null})},
    '@/components/ContentTranslation':{TranslatedText:({children})=>children},
  '@/lib/occupation-form':occupationForm, '@/lib/crew-occupations':occupationFocus, '@/lib/profile-privacy':profilePrivacy, '@/lib/profile-privacy-server':{profileAccessFor:async ids=>new Map(ids.map(id=>[id,profilePrivacy.profileAccess(id==='private-test'?{ghost_mode:true}:null,id,null)]))},
  '@/components/JobDataCredit':{default:noop}, '@/components/FreshFrames':{default:noop,FreshFramesLoading:noop},'@/lib/home-showreels':{homeShowreels:async()=>[]},'@/components/focus/FocusHome':{default:noop}, '@/lib/external-job-feed':{externalFeed:async()=>[]},
  '@/lib/home-crew':homeCrewFixture(db,async ids=>new Map(ids.map(id=>[id,profilePrivacy.profileAccess(id==='private-test'?{ghost_mode:true}:null,id,null)]))),
  '@/components/HomeCardRail':loadHomeCardRail(locale),
    '@/components/organizations/HomeOrganizations':{default:()=>null},
    '@/components/AiDisclosureBadge': {default:()=>null},
  '@/lib/listing-price':{listingPriceLabel:()=> 'VB'},'@/lib/db':{db},'@/lib/listing-provider':{getListingProviders:async()=>[]},'@/lib/listing-routes':{listingDetailPath:(type,id)=>`/${type==='vehicle'?'vehicles':'props'}/${id}`},
  '@clerk/nextjs/server':{auth:async()=>({userId:null})},'next/link':{default:({href,children})=>React.createElement('a',{href},children)},
  '@/components/ListingImage': { default: ({src,alt}) => React.createElement('img',{src,alt}) }, '@/components/MediaImage':{default:({src,alt})=>React.createElement('img',{src,alt})},'next-intl/server':intlServerFor(locale),
  '@/components/HeroSearch':{default:noop},'@/components/HomeCommunityBoard':{default:noop},'@/components/HomeCompanyPartners':{default:noop},
  '@/components/PageHeader':{PageBackdrop:noop},'@/lib/companyCategories':{COMPANY_CATEGORIES:[]},'@/components/HomePhotoDiscovery':{HomePhotoDiscovery:noop},
  '@/components/Skeleton':{SkeletonBox:noop},
  '@/lib/profile-types':taxonomy,'@/lib/departments':{taxonomyLabel},'@/lib/profile-provider-filters':providerFilters,'@/lib/trust':{getPrivateProfileIds:async()=>new Set(['private-test'])},
  '@/lib/ratings':{fetchRatingSummaries:async()=>({})},'@/lib/community-media-server':{getCommunityMedia:async()=>({photos:[]})},
  '@/lib/rating-ranking':ranking,
 };
 const source=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8')+'\nexport {getHomeData,HomeLocations};';
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(mocks,name)?mocks[name]:name==="@/lib/marketplace-offer"?marketplaceOffer:name==="@/lib/marketplaceCategories"?marketplaceCatalog:require(name),mod,mod.exports);return mod.exports;
}
test('homepage recommendation payload no longer serializes Crew names, avatars, links or private fields',async()=>{const data=await fixture().getHomeData();assert.equal('newCrew' in data,false);assert.doesNotMatch(JSON.stringify(data),/Own Test|own-test|private-test|img.clerk.com|avatars\/user_test/);});

test('locations without images stay discoverable while product and vehicle listings leave the homepage',async()=>{
 const listings=['prop','vehicle','location'].map((type,index)=>({id:`own-no-photo-${index}`,type,title:`Own media-free ${type}`,city:'Own city',price:0,published:true,image_url:null,metadata:{},created_at:'2026-10-29T08:00:00Z'}));
 const home=fixture(listings),data=await home.getHomeData(null);
 assert.equal('liveProps' in data,false);assert.equal(data.liveLocations.length,1);
 const dataPromise=Promise.resolve(data);
 const html=renderToStaticMarkup(React.createElement(React.Fragment,null,await home.HomeLocations({dataPromise})));
 assert.match(html,/Own media-free location/);assert.doesNotMatch(html,/Own media-free (prop|vehicle)/);
 assert.doesNotMatch(html,/src=""|src="null"/);
});
