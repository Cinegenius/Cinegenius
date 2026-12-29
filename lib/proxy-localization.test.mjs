import * as adminPasswordPolicy from './admin-password-policy.ts';
import * as adminPasswordToken from './admin-password-token.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {createTranslator} from 'next-intl';
import {resolveLocale,SUPPORTED_LOCALES} from './i18n/locales.ts';
import {editorialCredentialValid,editorialRouteAllowed} from './editorial-agent-policy.ts';
import {trustedMutationOrigin} from './request-origin.ts';
import {isProtectedCreatePath, isPublicProfilePath} from './public-access.ts';
import {messagesFor, translatorFor} from './i18n-test-fixture.mjs';

const compiled = ts.transpileModule(readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;

function proxy(locale, userId = null) {
  let loads = 0, protections = 0;
  class NextResponse extends Response {
    static json(data, init) {return Response.json(data, init);}
    static redirect(url) {return new Response(null, {status: 307, headers: {location: String(url)}});}
    static next() {return new NextResponse(null);}
  }
  const mocks = {'@/lib/admin-password-policy':adminPasswordPolicy,'@/lib/admin-password-token':adminPasswordToken,'@/lib/app-restore-maintenance':{restoreMaintenanceResponse:async()=>null},
    '@/lib/editorial-agent-policy': {editorialCredentialValid,editorialRouteAllowed},
    'next-intl': {createTranslator},
    '@/lib/i18n/messages': {loadMessages: async selected => {loads++; return messagesFor(selected);}},
    '@/lib/i18n/locales': {resolveLocale},
    '@/lib/request-origin': {trustedMutationOrigin},
    '@/lib/media-optimizer-guard': {mediaOptimizerBlockStatus: async () => null},
    '@/lib/public-access': {isProtectedCreatePath, isPublicProfilePath},
    'next/server': {NextResponse},
    '@clerk/nextjs/server': {
      clerkMiddleware: callback => request => callback(auth, request),
      createRouteMatcher: patterns => request => patterns.some(pattern => typeof pattern === 'string'
        ? new RegExp('^' + pattern.replaceAll('(.*)', '.*') + '$').test(request.nextUrl.pathname)
        : pattern.test(request.nextUrl.pathname)),
    },
  };
  const mod = {exports: {}};
  const context = vm.createContext({exports: mod.exports, module: mod, require: id => {
    assert.ok(Object.hasOwn(mocks, id), `unexpected dependency ${id}`); return mocks[id];
  }, Response, Headers, URL, Uint8Array, crypto, btoa, process: {env: {NODE_ENV: 'test', ADMIN_USER_IDS: 'designated-admin'}}});
  vm.runInContext(compiled, context);
  const auth = Object.assign(async () => ({userId}), {protect: async () => {protections++;}});
  const request = (path, method = 'GET', origin) => ({url: 'https://cinegenius.test' + path,
    nextUrl: new URL('https://cinegenius.test' + path), method,
    cookies: {get: name => name === 'cg_locale' ? {value: locale} : undefined},
    headers: new Headers({'accept-language': locale === 'de' ? 'sv' : 'de', ...(origin ? {origin} : {})}),
  });
  return {run: (path, method, origin) => mod.exports.default(request(path, method, origin), {}), loads: () => loads, protections: () => protections};
}

test('guest access is scoped to GET and HEAD on the exact profile preview route with its own limit', async () => {
  const route='/api/profile/vimeo';
  const guest=proxy('en');
  for (let count=0;count<20;count++) {
    assert.equal((await guest.run(route+'?profile=member',count%2?'GET':'HEAD')).status,200);
  }
  assert.equal(guest.protections(),0);
  assert.equal((await guest.run(route+'?profile=other')).status,429);
  const write=proxy('en');
  await write.run(route,'POST','https://www.cinegenius.co');
  assert.equal(write.protections(),1);
  for (const path of ['/api/profile',route+'/more']) {
    assert.equal((await proxy('en').run(path)).status,401,path);
  }
});

test('only the three deliberate public editorial videos open for guests; publisher tools and other video paths remain protected', async () => {
  for (const path of ['/editorial-videos/locations-27d74b93.mp4', '/editorial-videos/marketplace-1f56edca.mp4', '/editorial-videos/discover-e60f2521.mp4']) {
    for (const method of ['GET', 'HEAD']) {
      const guest = proxy('en'); await guest.run(path, method);
      assert.equal(guest.protections(), 0, `${method} ${path}`);
    }
  }
  for (const path of ['/organization-dashboard', '/editorial-videos/other.mp4', '/editorial-videos/locations-27d74b93Xmp4', '/editorial-videos/locations-27d74b93.mp4/private']) {
    const guest = proxy('en'); await guest.run(path);
    assert.equal(guest.protections(), 1, path);
  }
});

test('school catalogue and school slugs are public while management and nested paths stay protected', async () => {
  for (const path of ['/schools', '/schools/film-academy', '/schools/manageable-academy']) {
    const guest = proxy('de');
    await guest.run(path);
    assert.equal(guest.protections(), 0, path);
  }
  for (const path of ['/schools/manage', '/schools/manage/edit', '/schools/film-academy/private', '/schools-other']) {
    const guest = proxy('de');
    await guest.run(path);
    assert.equal(guest.protections(), 1, path);
  }
  const admin = proxy('de');
  assert.equal((await admin.run('/api/admin/organizations')).status, 401);
});

for (const locale of SUPPORTED_LOCALES) {
  test(`${locale}: localized proxy failures preserve authentication, origin and rate-limit guards`, async () => {
    const t = translatorFor(locale, 'System');
    const signedOut = proxy(locale);
    const unauthorized = await signedOut.run('/api/admin/users');
    assert.equal(unauthorized.status, 401);
    assert.deepEqual(await unauthorized.json(), {error: t('m_352f63d9d1d9')});
    const ordinary = proxy(locale, 'ordinary-member');
    const forbidden = await ordinary.run('/api/admin/users');
    assert.equal(forbidden.status, 403);
    assert.deepEqual(await forbidden.json(), {error: t('m_cd2f7b0a21cd')});
    const csrf = await ordinary.run('/api/listings', 'POST', 'https://foreign.example');
    assert.equal(csrf.status, 403);
    assert.deepEqual(await csrf.json(), {error: t('m_cd2f7b0a21cd')});
    assert.equal(ordinary.protections(), 0);
    const limited = proxy(locale, 'ordinary-member');
    for (let i = 0; i < 60; i++) assert.equal((await limited.run('/api/conversations')).status, 200);
    assert.equal(limited.loads(), 0, 'normal requests must not load an error catalog');
    const rate = await limited.run('/api/conversations');
    assert.equal(rate.status, 429);
    assert.deepEqual(await rate.json(), {error: t('m_35bd89251439')});
    assert.equal(rate.headers.get('X-RateLimit-Limit'), '60');
    assert.ok(Number(rate.headers.get('Retry-After')) > 0);
    assert.equal(limited.loads(), 1);
    assert.equal(limited.protections(), 60);
    for (const response of [unauthorized, forbidden, csrf, rate]) {
      assert.match(response.headers.get('cache-control'), /private, no-store/);
      assert.equal(response.headers.get('cdn-cache-control'), 'no-store');
      assert.equal(response.headers.get('vercel-cdn-cache-control'), 'no-store');
    }
  });
}

test('regional browse preference is readable for guests without opening writes or private routes',async()=>{
 for(const locale of ['de','es','hu']){
  const guest=proxy(locale);
  for(const method of ['GET','HEAD'])assert.equal((await guest.run('/api/browse-preference',method)).status,200);
  assert.equal(guest.protections(),0);
  for(const method of ['POST','PUT','PATCH','DELETE']){
   const mutation=proxy(locale);await mutation.run('/api/browse-preference',method,'https://www.cinegenius.co');
   assert.equal(mutation.protections(),1);
  }
  assert.equal((await guest.run('/api/browse-preference','POST','https://foreign.example')).status,403);
  for(const path of ['/api/browse-preference/private','/api/browse-preference-other','/api/profile','/api/user-settings','/api/inbox']){
   const response=await guest.run(path);assert.equal(response.status,401);assert.match(response.headers.get('cache-control'),/no-store/);
  }
 }
});

test('public content translation permits only its exact origin-checked POST and retains flood/private-route guards',async()=>{
 const guest=proxy('de');
 assert.equal((await guest.run('/api/content-translations','POST','https://www.cinegenius.co')).status,200);
 assert.equal(guest.protections(),0);
 assert.equal((await guest.run('/api/content-translations','POST','https://evil.example')).status,403);
 for(const [path,method] of [['/api/content-translations','GET'],['/api/content-translations','PUT'],['/api/content-translations/private','POST'],['/api/messages','GET']]) {
   assert.equal((await guest.run(path,method,'https://www.cinegenius.co')).status,401);
 }
 const flood=proxy('en');
 for(let i=0;i<120;i++)assert.equal((await flood.run('/api/content-translations','POST','https://www.cinegenius.co')).status,200);
 assert.equal((await flood.run('/api/content-translations','POST','https://www.cinegenius.co')).status,429);
});

test('public Smart exact POSTs retain origin and private-path guards',async()=>{
 assert.equal((await proxy('de').run('/api/genie','POST','https://www.cinegenius.co')).status,401);
 for(const path of ['/api/search','/api/search/unified','/api/search/interpret']){
  for(const userId of [null,'member']){const f=proxy('de',userId);assert.equal((await f.run(path,'POST','https://www.cinegenius.co')).status,200);assert.equal(f.protections(),0);}
  assert.equal((await proxy('de').run(path,'POST','https://foreign.example')).status,403);
  const other=proxy('de');await other.run(path+'/mutate','POST','https://www.cinegenius.co');assert.equal(other.protections(),1);
  const mutation=proxy('de');await mutation.run(path,'DELETE','https://www.cinegenius.co');assert.equal(mutation.protections(),1);
 }
});

for(const locale of SUPPORTED_LOCALES)test(locale+': native sends share the legacy IP budget and origin protection',async()=>{
 const p=proxy(locale,'member');
 for(let n=0;n<60;n++)assert.equal((await p.run(n%2?'/api/native/v1/conversations/id':'/api/conversations','POST','https://www.cinegenius.co')).status,200);
 assert.equal((await p.run('/api/native/v1/conversations','POST','https://www.cinegenius.co')).status,429);
 assert.equal((await p.run('/api/conversations/id','POST','https://www.cinegenius.co')).status,429);
 for(const [path,method]of[['/api/native/v1/conversations','POST'],['/api/native/v1/conversations/id','POST'],['/api/native/v1/friendships/id/favorite','PUT']]){
  const denied=await proxy(locale,'member').run(path,method,'https://foreign.example');assert.equal(denied.status,403);assert.match(denied.headers.get('cache-control'),/no-store/);
  const own=proxy(locale,'member');assert.equal((await own.run(path,method,'https://www.cinegenius.co')).status,200);assert.equal(own.protections(),1);
 }
});

test('feedback remains private behind the shared session and admin guards',async()=>{
 for(const locale of SUPPORTED_LOCALES){
  assert.equal((await proxy(locale).run('/api/feedback')).status,401);
  const signedOut=await proxy(locale).run('/api/admin/feedback');
  assert.equal(signedOut.status,401);assert.match(signedOut.headers.get('cache-control'),/private, no-store/);
  const forbidden=await proxy(locale,'ordinary-member').run('/api/admin/feedback');
  assert.equal(forbidden.status,403);assert.match(forbidden.headers.get('cache-control'),/private, no-store/);
  const member=proxy(locale,'ordinary-member');
  assert.equal((await member.run('/api/feedback','POST','https://www.cinegenius.co')).status,200);
  assert.equal(member.protections(),1);
  assert.equal((await proxy(locale,'ordinary-member').run('/api/feedback','POST','https://foreign.example')).status,403);
  for(const path of ['/mitgestalten','/mitgestalten/koordination']){
   const guest=proxy(locale);await guest.run(path);assert.equal(guest.protections(),1);
  }
 }
});


test('school schedule cron reaches its independent secret check, while adjacent routes and other methods remain private',async()=>{
 const guest=proxy('de');const response=await guest.run('/api/cron/school-websites');assert.equal(response.status,200);assert.equal(guest.protections(),0);
 for(const path of ['/api/cron/school-websites-extra','/api/cron/school-websites/private','/api/organizations/website']){assert.equal((await proxy('de').run(path)).status,401);}
 for(const method of ['HEAD','POST','PUT','DELETE'])assert.equal((await proxy('de').run('/api/cron/school-websites',method,'https://cinegenius.test')).status,method==='HEAD'?401:403);
});
test('school website notification follows the existing signed-webhook boundary without a member login',async()=>{
 const guest=proxy('de');const response=await guest.run('/api/webhooks/school-website','POST');assert.equal(response.status,200);assert.equal(guest.protections(),0);
 assert.equal((await proxy('de').run('/api/organizations/website','POST','https://foreign.example')).status,403);
});

test('public catalogue entry is reachable without opening neighbouring APIs or cross-origin writes',async()=>{
 const guest=proxy('de');assert.equal((await guest.run('/api/company-catalog?slug=own-rental')).status,200);assert.equal(guest.protections(),0);
 const privateRoute=proxy('de');assert.equal((await privateRoute.run('/api/company-catalog/private')).status,401);
 const write=proxy('de','ordinary-member');assert.equal((await write.run('/api/company-catalog','POST','https://foreign.example')).status,403);
 // Same-origin manage/write authority is independently asserted in company-catalog-api.test.mjs.
});

test('guest reading is limited to the blog endpoint and never opens the Spotlight desk',async()=>{
  const visitor=proxy("de");
  assert.equal((await visitor.run("/api/focus/blog")).status,200);
  assert.equal(visitor.protections(),0);
  for (const route of ["/api/focus","/api/focus/blog/extra","/api/focus/targets"])
    assert.equal((await visitor.run(route)).status,401);
  for (const scope of ["mine","admin"]) assert.equal((await visitor.run("/api/focus/blog?scope="+scope)).status,401);
  assert.equal((await visitor.run("/api/focus/blog","POST","https://www.cinegenius.co")).status,401);
  assert.equal((await visitor.run("/api/focus/blog","POST","https://other.test")).status,403);
});

test('the malformed ampersand link returns 404 without turning protected paths into public routes', async () => {
  const guest = proxy('de');
  for (const method of ['GET', 'HEAD']) {
    const response = await guest.run('/&', method);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('location'), null);
  }
  assert.equal(guest.protections(), 0);
  await guest.run('/&/dashboard');
  await guest.run('/dashboard');
  assert.equal(guest.protections(), 2);
});

test('only the bare public registration form is crawlable to read its noindex', () => {
  const rules = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8').split(/\r?\n/);
  assert.ok(rules.includes('Allow: /sign-up$'));
  for (const path of ['/sign-up', '/sign-in', '/admin', '/api/', '/dashboard']) {
    assert.ok(rules.includes('Disallow: ' + path));
  }
  const page = readFileSync(new URL('../app/sign-up/[[...sign-up]]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /robots: \{ index: false, follow: false \}/);
});

test('guest marketplace search keeps origin checks, the listings limit and authentication for writers', async () => {
  const path = '/api/listings/search';
  const site = 'https://www.cinegenius.co';
  const guest = proxy('de');
  assert.equal((await guest.run(path, 'POST', 'https://foreign.invalid')).status, 403);
  const reads = proxy('de');
  for (let i = 0; i < 30; i++) assert.equal((await reads.run(path, 'POST', site)).status, 200);
  assert.equal(reads.protections(), 0);
  assert.equal((await reads.run(path, 'POST', site)).status, 429);
  for (const [url, method] of [['/api/listings', 'POST'], [path, 'PATCH'], [path + '/more', 'POST']]) {
    const writer = proxy('de');
    await writer.run(url, method, site);
    assert.equal(writer.protections(), 1, method + ' ' + url);
  }
});
