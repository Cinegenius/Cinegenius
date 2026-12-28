import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import * as siteNavigation from './site-navigation.ts';
import * as logoBackground from './company-logo-background.ts';
import * as browseGeography from './browse-geography.ts';
import * as occupationForm from './occupation-form.ts';
import {homeCrewFixture} from './home-crew-fixture.mjs';
import * as occupationFocus from './crew-occupations.ts';
import * as profilePrivacy from './profile-privacy.ts';
import {marketplaceFixture} from './home-marketplace-fixture.mjs';
import {homeCompaniesFixture} from './home-companies-fixture.mjs';
import * as providerFilters from './profile-provider-filters.ts';
import {taxonomyLabel} from './departments.ts';
import * as companyCategories from './companyCategories.ts';
import {messagesFor} from './i18n-test-fixture.mjs';
import {createTranslator} from 'next-intl';
import * as logoMotion from './company-logo-motion.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import React from 'react';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
// Reuse one catalogue at a time across the many server and client translation calls.
let catalog;
function translatorFor(locale, namespace) {
  if (catalog?.locale !== locale) catalog = {locale, messages: messagesFor(locale)};
  return createTranslator({...catalog, namespace, onError(error) { throw error; }});
}
const intlServerFor = locale => ({
  getLocale: async () => locale,
  getTranslations: async namespace => translatorFor(locale, namespace),
});
const homeText=translatorFor('de','home');
const nativePattern=(key,before='',after='')=>new RegExp(before+renderToStaticMarkup(React.createElement(React.Fragment,null,homeText(key))).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+after);
// Retired runtime copy stays only as a fixed baseline for negative rendering checks.
const retiredMarketingSections = {
  "de": {
    "offerTitle": "Auch dein Ort, dein Können oder deine Ausrüstung ist gefragt.",
    "howTitle": "Einfach finden oder anbieten",
    "ctaTitle": "Dein nächstes Projekt"
  },
  "en": {
    "offerTitle": "Your space, skills or equipment are welcome here.",
    "howTitle": "Easy to find or offer",
    "ctaTitle": "Your next project"
  },
  "es": {
    "offerTitle": "Tu espacio, tus habilidades o tu equipo también son bienvenidos.",
    "howTitle": "Fácil de encontrar u ofrecer",
    "ctaTitle": "Tu próximo proyecto"
  },
  "it": {
    "offerTitle": "Anche il tuo spazio, le tue capacità o la tua attrezzatura sono richiesti.",
    "howTitle": "Facile da trovare o proporre",
    "ctaTitle": "Il tuo prossimo progetto"
  },
  "cs": {
    "offerTitle": "Hodí se i tvůj prostor, schopnosti nebo vybavení.",
    "howTitle": "Snadno najít nebo nabídnout",
    "ctaTitle": "Tvůj příští projekt"
  },
  "hu": {
    "offerTitle": "A helyedre, tudásodra vagy felszerelésedre is szükség lehet.",
    "howTitle": "Egyszerű keresni és kínálni",
    "ctaTitle": "A következő projekted"
  },
  "nl": {
    "offerTitle": "Ook jouw locatie, talent of uitrusting is gewild.",
    "howTitle": "Eenvoudig vinden of aanbieden",
    "ctaTitle": "Je volgende project"
  },
  "nl-BE": {
    "offerTitle": "Ook jouw locatie, talent of uitrusting is gewild.",
    "howTitle": "Eenvoudig vinden of aanbieden",
    "ctaTitle": "Je volgende project"
  },
  "sv": {
    "offerTitle": "Även din plats, din kompetens eller din utrustning behövs.",
    "howTitle": "Enkelt att hitta eller erbjuda",
    "ctaTitle": "Ditt nästa projekt"
  }
};
const retiredPattern=(text,before='',after='')=>new RegExp(before+renderToStaticMarkup(React.createElement(React.Fragment,null,text)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+after);

const crew = { user_id: 'own-crew', slug: 'own-crew', display_name: 'Own Crew', profile_type: 'lighting', profile_types: [], positions: [], created_at: '2026-10-30T08:00:00Z' };

const compiledModules = new Map();
function loadComponent(path, locale, mocks = {}) {
  if (!compiledModules.has(path)) {
    const source = readFileSync(new URL('../' + path + '.tsx', import.meta.url), 'utf8');
    const {outputText} = ts.transpileModule(source, {compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
    }});
    const exposeData = path === 'app/page' ? '\nmodule.exports.getHomeData = getHomeData;' : '';
    compiledModules.set(path, new Function('require', 'module', 'exports', outputText + exposeData));
  }
  const mod = {exports:{}};
  const deps = {
    'next-intl/server': intlServerFor(locale),
    'next-intl': {useTranslations: namespace => translatorFor(locale,namespace)},
    'next/link': {default: ({href, children, ...props}) => React.createElement('a', {href, ...props}, children)},
    'next/image': {default: ({src,alt}) => React.createElement('img', {src,alt})},
    ...mocks,
  };
  const styles = new Proxy({}, {get: (_target, key) => String(key)});
  compiledModules.get(path)(name => name.endsWith('.module.css') ? {default:styles} : deps[name] ?? require(name),mod,mod.exports);
  return mod.exports;
}

function filterParts(expression) {
  let depth=0,start=0; const parts=[];
  for(let index=0;index<expression.length;index++) {
    if(expression[index]==='(')depth++;
    else if(expression[index]===')')depth--;
    else if(expression[index]===','&&depth===0){parts.push(expression.slice(start,index));start=index+1;}
  }
  return [...parts,expression.slice(start)];
}
function matchesGeography(row, expression) {
  if(expression.startsWith('and('))return filterParts(expression.slice(4,-1)).every(part=>matchesGeography(row,part));
  if(expression.startsWith('or('))return filterParts(expression.slice(3,-1)).some(part=>matchesGeography(row,part));
  const match=/^(place_[a-z_]+)\.(eq|neq|is)\.(.*)$/.exec(expression);
  assert.ok(match,`Controlled geographic filter: ${expression}`);
  const [,column,operator,value]=match;
  return operator==='is'?row[column]==null:operator==='neq'?row[column]!=null&&row[column]!==value:row[column]===value;
}

function fixture({ external = [], queryResult, photoError = false, profiles = [], listings = [], companies = [], photoResult, privateIds = [], locale = 'de', viewerId = null, authResult, preferred = null } = {}) {
  const queries = [], queryCalls = [], photoCalls = [], ratingCalls = [], selections = [], companyCalls = [], privacyCalls = [];
  let ratingsStarted;
  const ratingsReady = new Promise(resolve => { ratingsStarted = resolve; });
  let started;
  const queriesStarted = new Promise(resolve => { started = resolve; });
  const db = { from(table) {
    const predicates=[],filters=[],orders=[];
    let rowLimit, rowRange;
    const query = {
      select(fields) { selections.push({table,fields}); return query; }, eq(key,value) { filters.push(['eq',key,value]);predicates.push(row=>row[key]===value); return query; }, in(key,values) { filters.push(['in',key,values]);predicates.push(row=>values.includes(row[key])); return query; }, not(key,operator,value) { assert.equal(operator,'is'); assert.equal(value,null); predicates.push(row=>row[key]!=null); return query; },
      or(expression) {predicates.push(row=>filterParts(expression).some(part=>matchesGeography(row,part)));return query;},
      neq(key,value) {predicates.push(row=>row[key]!=null&&row[key]!==value);return query;}, order(key,options) { orders.push({key,...options});return query; }, limit(value) { rowLimit=value;return query; }, range(from,to) {rowRange=[from,to];return query;}, abortSignal() { return query; },
      then(resolve, reject) {
        queries.push(table);
        queryCalls.push({table,filters,orders,limit:rowLimit});
        started();
        let rows=(table==='profiles'?profiles:table==='privacy_visible_listings'?listings:table==='companies'?companies:[]).filter(row=>predicates.every(predicate=>predicate(row)));
        for(const {key,ascending} of orders.toReversed())rows=[...rows].sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''))*(ascending===false?-1:1));
        if(rowRange)rows=rows.slice(rowRange[0],rowRange[1]+1);
        if(rowLimit!==undefined)rows=rows.slice(0,rowLimit);
        return Promise.resolve(queryResult ?? {data:rows,error:null}).then(resolve,reject);
      },
    };
    return query;
  } };
  const empty = () => null;
  const partners = loadComponent('components/HomeCompanyPartners',locale,{
    '@/lib/company-logo-motion':logoMotion,
    '@/components/CompanyLogo':{default:({src})=>React.createElement('img',{src,alt:''})},
  });
  const mocks = {
    '@/components/focus/FocusHome':{default:empty},
    '@/lib/external-job-feed':{externalFeed: async surface => { assert.equal(surface,'home'); return external; }},
    '@/components/HomeDiscovery':loadComponent('components/HomeDiscovery',locale,{'@/lib/site-navigation':siteNavigation}),
    '@/components/app/NativeHomePresentation':loadComponent('components/app/NativeHomePresentation',locale,{
      '@/lib/use-native-simple-app':{useNativeSimpleApp:()=>false,useNativeFilmjournal:()=>false},
      '@/components/HomeMap':{default:()=>React.createElement('div',{'data-home-map':'true'})},
      './NativeSimpleAreas':{default:empty},
    }),
    '@/components/app/NativeHomePhotos':{default:empty},
    '@/components/HomeCommunityNote':{default:empty},
    '@/lib/home-showreels':{homeShowreels:async()=>[]},
    '@/components/FreshFrames':{
      default:({photos})=>photos.length ? React.createElement('div',{'data-photo-count':photos.length}) : null,
      FreshFramesLoading:()=>React.createElement('div',{'data-frames-pending':true}),
    },
    '@/lib/company-logo-background':logoBackground,
    '@/lib/browse-geography':browseGeography,
    '@/lib/browse-preference-server':{preferredBrowsePlace:async()=>({place:preferred})},
    '@/components/ContentTranslation':{TranslatedText:({children})=>children},
  '@/lib/occupation-form':occupationForm,'@/lib/crew-occupations':occupationFocus, '@/lib/profile-privacy':profilePrivacy, '@/lib/profile-privacy-server':{profileAccessFor:async ids=>{privacyCalls.push(ids);return new Map(ids.map(id=>[id,profilePrivacy.profileAccess(privateIds.includes(id)?{ghost_mode:true}:null,id,null)]));}},
  '@/lib/home-marketplace': marketplaceFixture(db),
  '@/lib/home-companies': homeCompaniesFixture(db),
  '@/lib/home-crew':homeCrewFixture(db,async ids=>{privacyCalls.push(ids);return new Map(ids.map(id=>[id,profilePrivacy.profileAccess(privateIds.includes(id)?{ghost_mode:true}:null,id,null)]));}),
    '@/components/HomeCardRail':loadComponent('components/HomeCardRail',locale),
    '@/components/organizations/HomeOrganizations':{default:()=>null},
    '@/components/apps/HomeApps':{default:()=>null},
    '@/components/AiDisclosureBadge': {default:()=>null},
    '@/lib/profile-provider-filters':providerFilters,'@/lib/db': { db }, '@/lib/listing-price': { listingPriceLabel: () => 'VB' },
    '@/lib/listing-provider': { getListingProviders: async () => [] }, '@/lib/listing-routes': { listingDetailPath: () => '/props/own-prop' },
    '@clerk/nextjs/server': { auth: async () => authResult ?? ({ userId: viewerId }) },
    'next-intl/server': intlServerFor(locale),
    'next/link': { default: ({ href, children }) => React.createElement('a', { href }, children) },
    '@/components/ListingImage': { default: ({src,alt}) => React.createElement('img',{src,alt}) }, '@/components/MediaImage': { default: empty }, '@/components/PageHeader': { SiteBackdrop: empty },
    '@/components/HeroSearch': { default: () => React.createElement('form', { action: '/search', 'data-home-search': true }) },
    '@/components/HomeCommunityBoard': { default: () => React.createElement('div',{'data-home-community-lazy':true}) }, '@/components/HomeCompanyPartners': { default: props => {companyCalls.push(props.companies);return React.createElement(partners.default,props);} },
    '@/components/HomePhotoDiscovery': { HomePhotoDiscovery: ({ newPhotos }) => React.createElement('div', { 'data-photo-count': newPhotos.length }) },
    '@/components/Skeleton': { SkeletonBox: () => React.createElement('div', { 'data-home-skeleton': true }) },
    '@/lib/companyCategories': companyCategories, '@/lib/departments':{taxonomyLabel},
    '@/lib/profile-types': { PROFILE_CATEGORY_MAP: { lighting: 'crew' }, PROFILE_TYPE_LABELS: { lighting: 'Lighting' } },
    '@/lib/trust': { getPrivateProfileIds: async ids => {privacyCalls.push(ids);return new Set(privateIds);} }, '@/lib/ratings': { fetchRatingSummaries: async (ids,type) => {ratingCalls.push({ids,type});ratingsStarted();return {};} },
    '@/lib/rating-ranking': { rankByRatingConfidence: rows => rows },
    '@/lib/community-media-server': { getCommunityMedia: async options => {
      photoCalls.push(options);
      if (photoError) throw new Error('Own fixture media failure');
      return photoResult ?? { photos: [] };
    } },
  };
  return { ...loadComponent('app/page',locale,mocks), queries, queryCalls, queriesStarted, photoCalls, selections, ratingCalls, ratingsReady, companyCalls, privacyCalls };
}

function startStream(Page, {waitForAll = false} = {}) {
  const output = new PassThrough(), errors = [];
  let html = '', ready;
  output.on('data', chunk => { html += chunk.toString(); });
  const finished = new Promise((resolve, reject) => { output.on('end', resolve); output.on('error', reject); });
  const shell = new Promise(resolve => { ready = resolve; });
  const stream = renderToPipeableStream(React.createElement(Page), {
    [waitForAll ? 'onAllReady' : 'onShellReady']() { stream.pipe(output); ready(); },
    onError(error) { errors.push(error); },
  });
  return { shell, finished, errors, html: () => html, abort: () => stream.abort() };
}

function assertPositioningBeforeFrames(html, locale, frameMarker) {
  const t = translatorFor(locale, 'home');
  const frames = html.indexOf(frameMarker);
  assert.ok(frames >= 0, `${locale}: Fresh Frames present`);
  const first = html.slice(0, frames);
  const heading = first.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/)?.[0];
  assert.ok(heading, `${locale}: title before Fresh Frames`);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, locale);
  assert.doesNotMatch(heading, /\bsr-only\b|\bhidden\b/);
  const plain = part => part.replace(/<[^>]*>/g, '').trim();
  const copy = key => renderToStaticMarkup(React.createElement(React.Fragment, null, t(key)));
  assert.equal(plain(heading), copy('positioningFrom') + ' ' + copy('positioningFor'), locale);
  const benefits = ['positioningProfiles', 'positioningCommission', 'positioningContact'].map(copy);
  const description = copy('positioningDescription');
  assert.ok(first.indexOf(description) > first.indexOf('</h1>'), locale);
  const list = first.slice(first.indexOf(description)).match(/<ul\b[^>]*>[\s\S]*?<\/ul>/)?.[0];
  assert.ok(list, `${locale}: benefits before Fresh Frames`);
  assert.deepEqual([...list.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map(([item]) => plain(item)), benefits, locale);
  for (const value of [description, ...benefits]) assert.equal(html.split(value).length, 2, `${locale}: unique ${value}`);
}

test('compact hero and search stream without a project link or empty job band while recommendations are pending', { timeout: 3000 }, async context => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const home = fixture({ queryResult: pending });
  const stream = startStream(home.default);
  context.after(() => { release({ data: [], error: null }); stream.abort(); });
  await stream.shell;
  await home.queriesStarted;
  assert.ok(home.queries.length > 0, 'the recommendation queries actually started and remain pending');
  assert.match(stream.html(), nativePattern('positioningFrom','<h1[^>]*>'));
  assert.match(stream.html(), nativePattern('positioningFor','<span[^>]*>','</span>'));
  assert.match(stream.html(), /data-home-search="true"/);
  assert.doesNotMatch(stream.html(), /href="\/projects|home-projects|home-opportunities/);
  for (const [key, text] of Object.entries(retiredMarketingSections.de)) assert.doesNotMatch(stream.html(), retiredPattern(text), key);
  assert.match(stream.html(), /data-home-skeleton="true"/);
  assert.doesNotMatch(stream.html(), /id="home-crew-title"/);
  release({ data: [], error: null });
  await stream.finished;
  assert.doesNotMatch(stream.html(), /id="home-crew-title"/,'empty data must not invent a crew section');
  assert.ok(home.queries.every(table=>table!=='projects'),'the homepage must not query projects');
  assert.deepEqual(stream.errors, []);
});

test('database recommendation failure keeps the static homepage and renders its translated notice', { timeout: 3000 }, async context => {
  context.mock.method(console, 'error', () => {});
  const home = fixture({ queryResult: { data: null, error: { code: 'PGRST003' } } });
  const stream = startStream(home.default);
  context.after(stream.abort);
  await stream.finished;
  assert.match(stream.html(), nativePattern('positioningFrom'));
  assert.match(stream.html(), /data-home-search="true"/);
  assert.match(stream.html(), nativePattern('recommendationsUnavailable','role="status"[^>]*>'));
  assert.deepEqual(stream.errors, []);
});

test('an optional photo failure retains other recommendations and uses a bounded count-free photo request', { timeout: 3000 }, async context => {
  context.mock.method(console, 'error', () => {});
  const home = fixture({ profiles: [crew], photoError: true });
  const stream = startStream(home.default);
  context.after(stream.abort);
  await stream.finished;
  assert.match(stream.html(), /data-home-map="true"/);assert.doesNotMatch(stream.html(),/Own Crew/);
  assert.doesNotMatch(stream.html(), /data-photo-count=/,'optional photo failure should omit the photo section');
  assert.doesNotMatch(stream.html(), nativePattern('recommendationsUnavailable'));
  assert.equal(home.photoCalls[0].homeSelection, true);
  assert.equal(home.photoCalls[0].includeTotal, false);
  assert.ok(home.photoCalls[0].signal instanceof AbortSignal);
  assert.deepEqual(stream.errors, []);
});

test('the recommendation failure notice is present in every supported locale', () => {
  for (const locale of SUPPORTED_LOCALES) {
    const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
    assert.ok(messages.home.recommendationsUnavailable?.trim(), locale);
  }
});


test('anonymous map shell streams before pending photos without reading or serializing member identities',async context=>{
 let release;const photoResult=new Promise(resolve=>{release=resolve});const home=fixture({photoResult,profiles:[crew]}),stream=startStream(home.default);context.after(()=>{release({photos:[]});stream.abort()});await stream.shell;await home.queriesStarted;await new Promise(resolve=>setImmediate(resolve));assert.match(stream.html(),/data-home-map="true"/);assert.doesNotMatch(stream.html(),/Own Crew|own-crew/);assert.ok(home.queries.every(table=>table!=='profiles'));assert.deepEqual(home.ratingCalls,[]);release({photos:[]});await stream.finished;assert.deepEqual(stream.errors,[]);
});

test('the location rail requests and server renders the ten newest published locations, excluding drafts and other offer types',{timeout:5000},async()=>{
  const locations=Array.from({length:12},(_,index)=>({id:`own-location-${index}`,type:'location',title:`Own location ${index}`,published:true,city:'Own city',price:0,metadata:{},created_at:new Date(Date.UTC(2026,10,10,index)).toISOString()}));
  const listings=[...locations.slice(0,6),{...locations[0],id:'private-location-canary',title:'Private location canary',published:false,created_at:'2027-01-01T00:00:00Z'},...locations.slice(6),{...locations[0],id:'own-prop',type:'prop',title:'Own prop'}];
  const before=JSON.stringify(listings);
  const home=fixture({listings}),stream=startStream(home.default);await stream.finished;
  const locationQuery=home.queryCalls.find(query=>query.table==='privacy_visible_listings'&&query.filters.some(filter=>filter[0]==='eq'&&filter[1]==='type'&&filter[2]==='location'));
  assert.ok(locationQuery);assert.equal(locationQuery.limit,10);assert.deepEqual(locationQuery.orders,[{key:'created_at',ascending:false},{key:'id'}]);
  assert.ok(locationQuery.filters.some(filter=>filter[0]==='eq'&&filter[1]==='published'&&filter[2]===true));
  assert.deepEqual([...stream.html().matchAll(/href="\/locations\/own-location-(\d+)"/g)].map(match=>match[1]),Array.from({length:10},(_,index)=>String(11-index)));
  assert.doesNotMatch(stream.html(),/Private location canary|private-location-canary/);
  assert.match(stream.html(),/id="home-locations-rail"[^>]*role="region"[^>]*aria-labelledby="home-locations-title"/);
  assert.deepEqual(home.queryCalls.filter(query=>query.table==='privacy_visible_listings'&&query!==locationQuery).map(query=>query.limit).sort(),[4,undefined,undefined].sort());
  assert.equal(JSON.stringify(listings),before);assert.deepEqual(stream.errors,[]);
});

test('empty locations reserve no rail and a single public location has no redundant scroll controls',{timeout:5000},async()=>{
  for(const listings of [[],[{id:'own-only-location',type:'location',title:'Own only location',published:true,city:'Own city',price:0,metadata:{},created_at:'2026-11-10T12:00:00Z'}]]){
    const home=fixture({listings}),stream=startStream(home.default);await stream.finished;
    assert.equal(stream.html().includes('id="home-locations-rail"'),listings.length===1);
    assert.doesNotMatch(stream.html(),/id="home-locations-rail-hint"|aria-controls="home-locations-rail"/);
    if(listings.length)assert.match(stream.html(),/href="\/locations\/own-only-location"/);
    assert.deepEqual(stream.errors,[]);
  }
});

test('pending photos cannot delay public location, marketplace, job cards or anonymous map and retain the exact viewer boundary', {timeout:5000}, async context=>{
  for (const viewerId of [null,'own-signed-in-viewer']) {
    let release;const photoResult=new Promise(resolve=>{release=resolve});
    const listings=['location','prop','job'].map((type,index)=>({id:`own-public-${index}`,type,title:`Own public ${type}`,published:true,city:'Own city',price:100,metadata:{},created_at:'2026-11-10T12:00:00Z'}));
    const home=fixture({photoResult,listings,profiles:[crew],viewerId}),stream=startStream(home.default);
    context.after(()=>{release({photos:[]});stream.abort()});
    await stream.shell;await home.queriesStarted;
    for(let n=0;n<3;n++)await new Promise(resolve=>setImmediate(resolve));
    for(const type of ['location','prop','job'])assert.match(stream.html(),new RegExp(`Own public ${type}`));
    assert.match(stream.html(), /data-home-map="true"/);assert.doesNotMatch(stream.html(),/Own Crew/);assert.doesNotMatch(stream.html(),/data-photo-count=/);
    assert.equal(home.photoCalls.length,1);assert.equal(home.photoCalls[0].viewerId,viewerId);
    assert.equal(home.photoCalls[0].limit,24);assert.equal(home.photoCalls[0].diverse,true);assert.equal(home.photoCalls[0].includeTotal,false);
    assert.ok(home.photoCalls[0].signal instanceof AbortSignal);assert.equal(home.photoCalls[0].signal.aborted,false);
    assert.ok(home.queries.every(table=>table!=='projects'));
    assertPositioningBeforeFrames(stream.html(), 'de', 'data-frames-pending="true"');
    release({photos:[{profileId:'own-public-work',imageUrl:'/images/work.jpg'}]});
    await stream.finished;
    assert.match(stream.html(),/data-photo-count="1"/);
    assert.deepEqual(stream.errors,[]);
  }
});

test('every locale renders one introduction before Fresh Frames and omits film projects from the homepage', {timeout:10000},async()=>{
  for(const locale of SUPPORTED_LOCALES){
    const listings=Array.from({length:2},(_,index)=>({id:`own-native-location-${index}`,type:'location',title:`Own native location ${index}`,published:true,city:'Own city',price:0,metadata:{},created_at:'2026-11-10T12:00:00Z'}));
    const profiles=[crew,{...crew,user_id:'own-native-person',slug:'own-native-person'}];
    const photoResult = {photos:[{profileId:'own-public-work',imageUrl:'/images/work.jpg'}]};
    const home=fixture({locale,listings,profiles,photoResult}),stream=startStream(home.default,{waitForAll:true});await stream.finished;
    const t=translatorFor(locale,'home'),text=stream.html().replace(/<[^>]*>/g,'').replace(/<!--.*?-->/g,'');
    assertPositioningBeforeFrames(stream.html(), locale, 'data-photo-count="1"');
    for(const [key, previousText] of Object.entries(retiredMarketingSections[locale] ?? {}))assert.ok(!text.includes(previousText),`${locale}: ${key} is absent`);
    assert.doesNotMatch(stream.html(),/href="\/projects|home-projects/);
    assert.match(stream.html(),/data-home-community-lazy="true"/);
    for(const key of ['locationScrollHint'])assert.ok(stream.html().includes(renderToStaticMarkup(React.createElement(React.Fragment,null,t(key)))),`${locale}: ${key}`);
    assert.ok(stream.html().includes(renderToStaticMarkup(React.createElement(React.Fragment,null,t('railPage',{page:1,total:2})))),`${locale}: localized page dots`);
    assert.ok(stream.html().indexOf('data-photo-count="1"')<stream.html().indexOf('data-home-community-lazy='),locale+' Fresh Frames precedes optional community');
    assert.ok(home.queries.every(table=>table!=='projects'));assert.deepEqual(stream.errors,[]);
  }
});

test('real HeroSearch preserves fields, GET fallback and destinations in every language',()=>{
  for(const locale of SUPPORTED_LOCALES){
    const values=[],destinations=[];let index=0;
    const react={...React,useContext:()=>null,useEffect(){},useId:()=>"member-hint",useRef:()=>({current:null}),useState(initial){const slot=index++;if(!(slot in values))values[slot]=initial;return [values[slot],value=>{values[slot]=typeof value==='function'?value(values[slot]):value}];}};
    const mocks = {'@/lib/company-logo-background':logoBackground,
    '@/components/ContentTranslation':{TranslatedText:({children})=>children},'@/components/SmartSearchExamples':{__esModule:true,default:()=>null},'@/components/SmartSearchPreview':{default:()=>null},'@/lib/server-smart-context':{ServerSmartContext:{}},react,'@clerk/nextjs':{useAuth:()=>({isLoaded:true,userId:null})},'next/navigation':{useRouter:()=>({push:value=>destinations.push(value)})},'next-intl':{useTranslations:namespace=>translatorFor(locale,namespace)}};
    const HeroSearch=loadComponent('components/HeroSearch',locale,mocks).default;
    const render=()=>{index=0;return HeroSearch();};
    const find=(element,predicate,result=[])=>{if(!element||typeof element!=='object')return result;if(predicate(element))result.push(element);for(const child of React.Children.toArray(element.props?.children))find(child,predicate,result);return result;};
    let tree=render(),inputs=find(tree,node=>node.type==='input');
    inputs.find(node=>node.props.name==='q').props.onChange({target:{value:' PUBLIC EXAMPLE camera & sound '}});
    const t=translatorFor(locale);
    for (const [key, parameter, value] of [['nav.allAreas',null,null],['nav.companies','type','company'],['UnifiedSearch.tab','smart','1']]) {
      const option=find(tree,node=>node.type==='button'&&node.props.children===t(key))[0];
      assert.ok(option,locale+' '+key);
      if (!parameter) assert.equal(option.props['aria-pressed'],true);
      option.props.onClick();tree=render();
      const form=find(tree,node=>node.type==='form')[0];
      assert.equal(form.props.action,'/search');
      assert.equal(find(form,node=>node.props.name==='cityText').length,0);
      form.props.onSubmit({preventDefault(){}});
      const url=new URL(destinations.at(-1),'https://www.cinegenius.co');
      assert.equal(new URLSearchParams(url.hash.slice(1)).get('q'),'PUBLIC EXAMPLE camera & sound');
      assert.equal(url.searchParams.has('q'),false);
      assert.equal(url.searchParams.has('cityText'),false);
      if (parameter) {
        assert.equal(url.searchParams.get(parameter),value);
        assert.equal(find(form,node=>node.props.name===parameter)[0].props.value,value);
      } else assert.deepEqual([...url.searchParams.keys()],[]);
    }
    find(tree,node=>node.type==='button'&&node.props.children===t('nav.locations'))[0].props.onClick();
    inputs=find(render(),node=>node.type==='input');
    inputs.find(node=>node.props.name==='cityText').props.onChange({target:{value:' München '}});
    assert.equal(t('home.locationsTitle'),t('nav.locations'));
    assert.equal(t('Ui.text_00d91ff46043ce'),'Fresh Frames');
    for(const [key,path] of [['nav.locations','/locations'],['nav.crew','/creators'],['nav.marketplace','/props'],['nav.jobs','/jobs']]){
      tree=render();const tab=find(tree,node=>node.type==='button'&&node.props.children===t(key))[0];
      assert.ok(tab,`${locale}: ${key}`);assert.equal(tab.props.type,'button');tab.props.onClick({currentTarget:{scrollIntoView(){}}});tree=render();
      const tabs=find(tree,node=>node.type==='button'&&typeof node.props['aria-pressed']==='boolean');
      assert.equal(tabs.length,7);assert.equal(tabs.filter(node=>node.props['aria-pressed']).length,1);assert.equal(tabs.find(node=>node.props['aria-pressed']).props.children,t(key));
      inputs=find(tree,node=>node.type==='input');
      assert.equal(inputs.find(node=>node.props.name==='q').props.value,' PUBLIC EXAMPLE camera & sound ');
      assert.equal(inputs.find(node=>node.props.name==='cityText').props.value,' München ');
      assert.ok(inputs.every(node=>node.props['aria-label']?.trim()),locale+' all inputs remain named');
      const form=find(tree,node=>node.type==='form')[0];assert.equal(form.props.method,'get');assert.equal(form.props.action,path);
      let prevented=false;form.props.onSubmit({preventDefault(){prevented=true}});assert.equal(prevented,true);
      const destination=new URL(destinations.at(-1),'https://www.cinegenius.co');
      assert.equal(destination.pathname,path);assert.equal(destination.searchParams.get('q'),'PUBLIC EXAMPLE camera & sound');assert.equal(destination.searchParams.get('cityText'),'München');assert.equal(destination.searchParams.has('city'),false);
    }
  }
});

test('homepage company categories use native catalogue labels while company identities and member names remain exact in nine languages',{timeout:5000},async()=>{
  const companies=[{id:'own-public-company',slug:'own-public-company',name:'Own member company name',published:true,logo_url:'/logos/own.svg',city:'Own city',categories:['lichtverleih']}];
  const before=JSON.stringify(companies);
  for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv']){
    const home=fixture({locale,companies}),stream=startStream(home.default);await stream.finished;
    assert.deepEqual(stream.errors,[]);assert.equal(home.companyCalls.length,1);
    assert.equal(home.companyCalls[0][0].category,translatorFor(locale)('Taxonomy.extra.x_a47a5b95a07c'));
    assert.equal(home.companyCalls[0][0].id,'own-public-company');assert.equal(home.companyCalls[0][0].name,'Own member company name');
    assert.equal(home.companyCalls[0][0].href,'/companies/own-public-company');assert.equal(JSON.stringify(companies),before);
  }
});

test('anonymous map replaces Crew while remaining homepage rails keep one shared data read and their order',async()=>{
 const listings=['location','prop','job'].map((type,index)=>({id:'own-shared-'+index,type,title:'Own shared '+type,published:true,city:'Own city',price:100,metadata:{},created_at:'2026-11-10T12:00:00Z'}));const companies=[{id:'own-company',slug:'own-company',name:'Own company',published:true,logo_url:'/logos/own.svg',city:'Own city',categories:[]}];const home=fixture({listings,companies,profiles:[crew]}),stream=startStream(home.default,{waitForAll:true});await stream.finished;assert.deepEqual(stream.errors,[]);assert.equal(home.queries.length,6);assert.equal(home.queries.filter(t=>t==='privacy_visible_listings').length,4);assert.ok(!home.queries.includes('profiles'));assert.doesNotMatch(stream.html(),/Own Crew|own-crew/);const order=[stream.html().indexOf('data-home-map="true"'),...['home-jobs-title','home-locations-title','home-companies-title','home-marketplace-title'].map(id=>stream.html().indexOf('aria-labelledby="'+id+'"'))];assert.ok(order.every(n=>n>=0));assert.deepEqual([...order].sort((a,b)=>a-b),order);
});

test('shared data rejection is handled before delayed auth and renders one native status',{timeout:4000},async context=>{
  context.mock.method(console,'error',()=>{});
  let releaseAuth;const authResult=new Promise(resolve=>{releaseAuth=resolve});
  const home=fixture({queryResult:{data:null,error:{code:'OWN_SYNTHETIC_FAILURE'}},authResult}),stream=startStream(home.default);
  context.after(()=>{releaseAuth({userId:null});stream.abort()});
  await home.queriesStarted;await new Promise(resolve=>setImmediate(resolve));
  assert.equal(stream.html(),'','auth remains the known shell boundary');
  releaseAuth({userId:null});await stream.finished;
  assert.deepEqual(stream.errors,[]);assert.match(stream.html(),nativePattern('positioningFrom'));
  assert.equal((stream.html().match(/role="status"/g)??[]).length,1);
  assert.match(stream.html(),nativePattern('recommendationsUnavailable'));assert.equal(home.queries.length,4);
});

test('approved Equipment card map bytes retain the reviewed thumbnail media choice',()=>{
  const source=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
  const file=ts.createSourceFile('homepage.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),found={};
  const visit=node=>{if(ts.isCallExpression(node)&&['newCrew.map','data.newCrew.map','data.liveProps.map'].includes(node.expression.getText(file)))found[node.expression.getText(file)]=createHash('sha256').update(node.getText(file)).digest('hex');ts.forEachChild(node,visit);};visit(file);
  // The current data.liveProps map uses mediaSize="thumbnail" and object-contain.
  // Keep that thumbnail, the offer links, provider, city and price locked.
  // The former Crew cards are replaced by the anonymous map.
  assert.deepEqual(found,{'data.liveProps.map':'7da5ed3fa6de4cbf1b1f9d8bfc6636866e96b8b833568da646b3b1abbce9db35'});
});

test('homepage discovery follows search with four distinct public destinations in every language',{timeout:5000},async()=>{
  for(const locale of SUPPORTED_LOCALES){
    const home=fixture({locale}),stream=startStream(home.default);await stream.finished;
    const html=stream.html(),search=html.indexOf('data-home-search="true"'),find=html.indexOf('<nav ');
    assert.ok(search>=0&&find>search,locale);assert.doesNotMatch(html.slice(search,find),/<a\b/);
    const section=html.slice(find,html.indexOf('</nav>',find));
    assert.deepEqual([...section.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(match=>match[1]),['/creators','/companies','/locations','/props'],locale+' has one direct link per choice');
    const t=translatorFor(locale,'home');assert.ok(section.includes('aria-label="' + renderToStaticMarkup(React.createElement(React.Fragment,null,t('findTitle'))) + '"'));
    assert.equal((section.match(/<svg\b/g)??[]).length,4);assert.deepEqual(stream.errors,[]);
  }
});

test('missing public recommendation groups do not reserve empty sections',{timeout:5000},async()=>{
  const listing=type=>({id:`own-${type}`,type,title:`Own ${type}`,published:true,city:'Own city',price:1,metadata:{},created_at:'2026-11-10T12:00:00Z'});
  const company={id:'own-company',slug:'own-company',name:'Own company',published:true,logo_url:'/logos/own.svg',city:'Own city',categories:[]};
  const cases=[[{profiles:[crew]},[]],[{companies:[{...company,logo_url:null}]},[]],[{listings:[listing('prop')]},['home-marketplace-title']],[{companies:[company]},['home-companies-title']],[{listings:[listing('job')]},['home-jobs-title']],[{profiles:[crew],companies:[company]},['home-companies-title']],[{},[]]];
  for(const [data,expected] of cases){
    const home=fixture(data),stream=startStream(home.default);await stream.finished;
    assert.equal(stream.html().includes('class="home-opportunities"'),expected.includes('home-jobs-title'));
    for(const id of ['home-marketplace-title','home-crew-title','home-companies-title','home-jobs-title'])assert.equal(stream.html().includes(`id="${id}"`),expected.includes(id),id);
    assert.equal(home.queries.length,4 + Number(Boolean(data.listings?.some(row=>row.type==='prop'))) + Number(Boolean(data.companies?.some(row=>row.logo_url))));assert.deepEqual(stream.errors,[]);
  }
});


test('regional homepage includes older local public items and fills globally',async()=>{
  const types=['location','job','prop'];
  const listings=types.flatMap(type=>Array.from({length:24},(_,i)=>({id:`${type}-foreign-${String(i).padStart(2,'0')}`,type,title:`Foreign ${type} ${i}`,published:true,city:'Berlin',place_country_code:'DE',price:0,metadata:{},created_at:`2026-11-${String(i+1).padStart(2,'0')}T12:00:00Z`})));
  for(const type of types) for(let i=0;i<2;i++)listings.push({...listings.find(row=>row.type===type),id:`${type}-local-${i}`,title:`Local ${type} ${i}`,place_country_code:'MX',city:'Ciudad de México',created_at:`2026-01-0${i+1}T12:00:00Z`});
  listings.push({...listings.find(row=>row.type==='location'),id:'private-local-canary',published:false,place_country_code:'MX'});
  const companies=Array.from({length:24},(_,i)=>({logo_url:`/logos/foreign-${i}.svg`,id:`company-foreign-${i}`,name:`Foreign company ${i}`,published:true,place_country_code:'DE',created_at:'2026-11-20T12:00:00Z'}));
  companies.push({id:'company-local',logo_url:'/logos/local.svg',name:'Empresa original',published:true,place_country_code:'MX',created_at:'2026-01-01T12:00:00Z'}, {id:'private-company-canary',logo_url:'/logos/private.svg',published:false,place_country_code:'MX'});
  const profiles=Array.from({length:24},(_,i)=>({...crew,user_id:`crew-foreign-${i}`,display_name:`Foreign crew ${i}`,place_country_code:'DE',created_at:'2026-11-20T12:00:00Z'}));
  profiles.push({...crew,user_id:'crew-local',display_name:'Nombre original',place_country_code:'MX',created_at:'2026-01-01T12:00:00Z'}, {...crew,user_id:'ghost-local-canary',place_country_code:'MX'});
  const before=JSON.stringify({listings,companies,profiles});
  const home=fixture({listings,companies,profiles,preferred:{country:'MX',region:'',city:''},privateIds:['ghost-local-canary']});
  const result=await home.getHomeData();
  for(const [key,limit]of [['liveLocations',10],['liveJobs',4],['liveProps',4]]) {
    assert.equal(result[key].length,limit,key);
    assert.ok(result[key].slice(0,2).every(row=>row.id.includes('-local-')),key+' starts with both older Mexican items');
    assert.ok(result[key].slice(2).every(row=>row.id.includes('-foreign-')),key+' fills from other countries');
  }
  assert.equal(result.companies.length,12,'six initial logos and six reserves');assert.equal(result.companies[0].id,'company-local');assert.equal(result.companies[0].name,'Empresa original');
  assert.equal('newCrew' in result,false);
  assert.doesNotMatch(JSON.stringify(result),/private-local-canary|private-company-canary|ghost-local-canary/);
  assert.equal(JSON.stringify({listings,companies,profiles}),before);
});

test('homepage displays four domestic and two international companies and keeps six public logos in reserve',async()=>{
  const companies=Array.from({length:14},(_,i)=>({logo_url:`/logos/de-${i}.svg`,id:`de-company-${i}`,name:`Domestic ${i}`,published:true,place_country_code:'DE',city:'Berlin',categories:[]}));
  companies.push({id:'it-company',logo_url:'/logos/it.svg',slug:'it-company',name:'Italian company',published:true,place_country_code:'IT',city:'Pisa',categories:[]},
    {id:'ma-company',logo_url:'/logos/ma.svg',slug:'ma-company',name:'Moroccan company',published:true,place_country_code:'MA',city:'Marrakech',categories:[]},
    {id:'private-company',logo_url:'/logos/private.svg',name:'Private canary',published:false,place_country_code:'IT'});
  const home=fixture({companies,preferred:{country:'DE',region:'',city:''}}),stream=startStream(home.default);
  await stream.finished;
  assert.deepEqual(stream.errors,[]);
  assert.equal(home.companyCalls.length,1);
  const pool=home.companyCalls[0];
  assert.equal(pool.length,12);
  assert.doesNotMatch(JSON.stringify(pool),/private-company|Private canary/);
  const cards=pool.slice(0,6);
  const shown=[...stream.html().matchAll(/href="(\/companies\/[^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(shown,cards.map(row=>row.href));
  assert.equal(shown.length,6);
  assert.equal(cards.filter(row=>row.id.startsWith('de-company-')).length,4);
  assert.deepEqual(new Set(cards.slice(4).map(row=>row.href)),new Set(['/companies/it-company','/companies/ma-company']));
  assert.doesNotMatch(JSON.stringify(cards),/private-company|Private canary/);
});

test('all supported homepage shells replace personal Crew cards with the map independently of visitor country',async()=>{
 for(const locale of SUPPORTED_LOCALES)for(const country of ['DE','BR']){const home=fixture({locale,profiles:[crew],preferred:{country,region:'',city:''}});const data=await home.getHomeData();assert.equal('newCrew' in data,false);const stream=startStream(home.default);await stream.finished;assert.match(stream.html(),/data-home-map="true"/);assert.doesNotMatch(stream.html(),/own-crew|Own Crew|home-crew-rail/);assert.deepEqual(stream.errors,[]);}
});

test('external job rows appear with no member jobs and alongside member jobs in every locale',async()=>{
  const notice={id:'00000000-0000-4000-8000-000000000001',title:'Stage manager',employer:'Studio One',city:'Stockholm',country:'SE',pay:'paid',deadline:'2035-01-06'};
  for(const locale of SUPPORTED_LOCALES) {
    const home=fixture({locale,external:[notice],listings:locale==='de' ? [{id:'member',title:'Member job',city:'Berlin',published:true,type:'job',price:200}] : []});
    const stream=startStream(home.default,{waitForAll:true});
    await stream.finished;
    assert.deepEqual(stream.errors,[]);
    const html=stream.html();
    assert.doesNotMatch(html,/href="\/projects|home-projects/);
    assert.equal((html.match(/<section class="home-opportunities"/g)??[]).length,locale==='de' ? 2 : 1);
    assert.ok(html.includes('id="home-external-jobs-title"'));
    assert.ok(html.includes('/jobs/external?job='+notice.id));
    assert.ok(html.includes('Studio One') && html.includes('Stockholm') && html.includes('Stage manager'));
    assert.equal(html.includes('/jobs/member'),locale==='de');
    assert.ok(!html.includes('/jobs/'+notice.id));
  }
});
