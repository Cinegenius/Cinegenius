import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createTranslator} from 'next-intl';
import {QUICK_START_CATEGORIES, buildQuickStartScreens, normalizeQuickStartDraft, START_QUICK_START_DRAFT, createQuickStartIntentData, validateQuickStartDraft} from './quick-start-flow.ts';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/ProfileSetupWizard.tsx', import.meta.url), 'utf8');
const syntax = ts.createSourceFile('ProfileSetupWizard.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const compiled = ts.transpileModule(`${source}\nexport {ProfileSetupContent};`, {
  compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX},
}).outputText;
const libraries = {};
for (const statement of syntax.statements) {
  if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) continue;
  const name = statement.moduleSpecifier.text;
  if (name.startsWith('@/lib/') && !['use-setup-analytics', 'use-form-router', 'use-form-draft', 'use-exclusive-profile-art', 'compressImage'].includes(name.split('/').at(-1))) {
    libraries[name] = await import(new URL(`../${name.slice(2)}.ts`, import.meta.url));
  }
}

function draft(patch = {}) {
  return {...structuredClone(START_QUICK_START_DRAFT), welcomeAcknowledged: true, name: 'Fixture member',
    step: 'intro', intents: ['crew'], activeIntent: 'crew', personCity: 'Köln, Nordrhein-Westfalen', personCountry: 'DE',
    talentIntro: 'Preserve this introduction', profileAvatarUrl: '', showInHomeCrew: false,
    sections: {crew: {...createQuickStartIntentData(), departmentIds: ['kamera'], roles: [{departmentId: 'kamera', role: 'A-Kamera Operator'}]}},
    requestKeys: {company: '10000000-0000-4000-8000-000000000001'}, ...patch};
}

/** Actual wizard state, validation and event handlers; no real accounts or writes.
 * Unrelated child editors stay opaque, while PlaceField is tested separately. */
async function fixture(initial, {handler, locale = 'de', onReplace, query = 'welcome=1', allowFixtureProfile = false, frameBeforeCommit = false, invalidNestedFields = {}} = {}) {
  const slots = [], timers = new Map(), privacyWrites = [], writes = [], payloads = [], focused = [], frames = [], observations = [];
  let cursor = 0, timerId = 0, dirty = true, tree, effects = [], saved = structuredClone(initial);
  const equal = (a, b) => a?.length === b.length && b.every((value, index) => Object.is(value, a[index]));
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = {value: typeof initial === 'function' ? initial() : initial};
      return [slots[index].value, value => { slots[index].value = typeof value === 'function' ? value(slots[index].value) : value; dirty = true; }];
    },
    useRef(initial) { const index = cursor++; return slots[index] ??= {current: initial}; },
    useMemo(run, deps) { const index = cursor++; if (!slots[index] || !equal(slots[index].deps, deps)) slots[index] = {deps, value: run()}; return slots[index].value; },
    useCallback(callback, deps) { return react.useMemo(() => callback, deps); },
    useEffect(run, deps) {
      const index = cursor++, previous = slots[index];
      if (!previous || !equal(previous.deps, deps)) { slots[index] = {deps, cleanup: previous?.cleanup}; effects.push(() => {previous?.cleanup?.(); slots[index].cleanup = run();}); }
    },
  };
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
  const translators = new Map();
  const translate = namespace => { if (!translators.has(namespace)) translators.set(namespace, createTranslator({locale, messages, namespace, onError(error) {throw error;}})); return translators.get(namespace); };
  const router = {replace: onReplace ?? (() => {throw Error('Unexpected navigation outside setup');})};
  const params = new URLSearchParams(query);
  const user = {id: 'fixture-account', fullName: 'Fixture member'};
  const art = {props: {}, claim: async () => null, deletion: () => null, saved() {}, suggest() {if (initial) throw Error('Existing drafts must not generate images');}};
  const deps = {...libraries, react, 'react/jsx-runtime': require('react/jsx-runtime'),
    'next-intl': {useLocale: () => locale, useTranslations: translate},
    'next/navigation': {useSearchParams: () => params},
    '@clerk/nextjs': {useUser: () => ({user})},
    '@/lib/use-form-router': {useFormRouter: () => router},
    '@/lib/home-crew-preference': {async saveHomeCrewPreference(accountId, visible, privacy) {
      privacyWrites.push(privacy);
      assert.equal(accountId, user.id);
      assert.equal(visible, initial.showInHomeCrew);
    }},
    '@/lib/use-setup-analytics': {useSetupAnalytics: context => event => observations.push({event, ...context})},
    '@/lib/use-form-draft': {useExistingDraftProtection: () => ({complete() {}})},
    '@/lib/use-exclusive-profile-art': {useExclusiveProfileArt: () => art, useProfileArtSaveRequest: () => value => {if (allowFixtureProfile) return value; throw Error('No publication in navigation fixture');}},
    '@/lib/compressImage': {compressImage() {throw Error('No upload in navigation fixture');}},
  };
  for (const statement of syntax.statements) {
    if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) continue;
    const name = statement.moduleSpecifier.text;
    if (name.startsWith('@/components/') || name === 'next/link' || name === 'lucide-react') {
      deps[name] = {__esModule: true, default: name.split('/').at(-1)};
      for (const binding of statement.importClause?.namedBindings?.elements ?? []) deps[name][binding.propertyName?.text ?? binding.name.text] = binding.name.text === 'focusResponsiblePerson' ? () => {} : binding.name.text;
    }
  }
  const walk = node => node == null || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(walk) : [node, ...walk(node.props?.children)];
  const text = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(text).join(' ') : text(node.props?.children);
  const document = {getElementById(id) {
    const present = walk(tree).some(node => node.props?.id === id || node.type === 'PlaceField' && `${node.props.id}-country` === id);
    return present ? {
      scrollIntoView() {}, focus() {focused.push(id);},
      querySelector() {return invalidNestedFields[id] ? {closest() {return null;}, scrollIntoView() {}, focus() {focused.push(invalidNestedFields[id]);}} : null;},
    } : null;
  }, querySelector: () => null};
  const fetch = async (url, options) => {
    const custom = await handler?.(url, options); if (custom) return custom;
    if (url === '/api/profile' && !options?.method) return Response.json({exists: false, profile: null});
    if (url === '/api/user-settings' && !options?.method) return Response.json({hasSavedSettings: false, settings: {show_in_home_crew: true}});
    assert.equal(url, '/api/onboarding', 'No unrelated endpoint should run');
    if (!options?.method) return Response.json({draft: {intent: 'crew', setupComplete: false, quickStart: saved}});
    assert.equal(options.method, 'PUT');
    const payload = JSON.parse(options.body); writes.push(payload.quickStart); payloads.push(payload);
    const issue = payload.quickStart.step === 'review' ? validateQuickStartDraft(payload.quickStart, {requirePrimary: false, translate: translate()}) : null;
    if (issue) return Response.json({error: issue.message}, {status: 400});
    saved = payload.quickStart; return Response.json({saved: true});
  };
  deps["@/lib/setup-fetch"] = {fetchSetup: (url, options) => libraries["@/lib/setup-fetch"].fetchSetup(url, options, fetch)};
  const mod = {exports: {}};
  new Function('require', 'module', 'exports', 'fetch', 'window', 'document', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', compiled)(name => {
    assert.ok(Object.hasOwn(deps, name), `Uncontrolled dependency: ${name}`); return deps[name];
  }, mod, mod.exports, fetch, {scrollTo() {}}, document, run => frames.push(run), (run, delay) => {timers.set(++timerId, {run, delay}); return timerId;}, id => timers.delete(id));
  function render() {
    // A slow render can miss an animation frame queued by the response handler.
    if (frameBeforeCommit) frames.splice(0).forEach(run => run());
    let cycles = 0;
    do { assert.ok(++cycles < 30, 'Wizard effects must settle'); cursor = 0; dirty = false; tree = mod.exports.ProfileSetupContent(); const pending = effects; effects = []; pending.forEach(run => run()); } while (dirty);
    frames.splice(0).forEach(run => run());
  }
  async function settle() { for (let i = 0; i < 24; i++) {await Promise.resolve(); if (dirty) render();} }
  render(); await settle();
  return {
    writes, privacyWrites, payloads, focused, observations, render, settle,
    hasCopy: key => text(tree).includes(translate('FundusEntry')(key)),
    hasAreaHints: () => ['costume', 'props', 'equipment'].every(area => text(tree).includes(translate('FundusProfile')(area+'Hint'))),
    offerToggle: () => walk(tree).find(node => node.type === 'label' && text(node).includes(translate('ProviderSetup')('addOffer')))?.props.children[0],
    links: () => walk(tree).filter(node => node.type === 'link' || node.type === 'a').map(node => node.props.href),
    field: id => walk(tree).find(node => node.props?.id === id),
    component: name => walk(tree).find(node => node.type === name),
    reviewValues: () => walk(tree).filter(node => node.type?.name === 'ReviewRow').map(node => node.props.value),
    locationOptions: () => walk(tree).filter(node => node.type === 'input' && node.props.name === 'profile-city-audience'),
    paths: () => walk(tree).flatMap(node => node.props?.['data-setup-path'] ?? []),
    async start(id) {
      const button = walk(tree).find(node => node.props?.['data-setup-path'] === id);
      assert.ok(button); await button.props.onClick(); await settle();
    },
    extras: () => walk(tree).flatMap(node => node.props?.['data-setup-fundus'] ? ['fundus'] : node.props?.['data-setup-focus'] ? ['focus'] : []),
    area: id => walk(tree).find(node => node.props?.['data-setup-area'] === id),
    button: label => walk(tree).find(node => node.type === 'button' && text(node).trim() === label),
    choices: () => walk(tree).filter(node => node.type === 'input' && node.props.type === 'radio').map(node => node.props.value),
    draft: () => slots.find(slot => slot.value?.version === 3 && slot.value?.step)?.value,
    setupButton: key => walk(tree).find(node => node.type === 'button' && text(node).trim() === translate('setup')(key)),
    nextDisabled: () => walk(tree).find(node => node.type === "button" && text(node).trim() === translate("setup")("copy102"))?.props.disabled,
    place: () => walk(tree).find(node => node.type === 'PlaceField'),
    alerts: () => walk(tree).flatMap(node => node.props?.role === 'alert' ? [text(node)]
      : node.type === 'PlaceField' && node.props.issue ? [node.props.issue.message] : []),
    async chooseGoal(value) { const input = walk(tree).find(node => node.type === 'input' && node.props.type === 'radio' && node.props.value === value); assert.ok(input, 'Requested goal is available'); input.props.onChange(); await settle(); },
    async next() { const button = walk(tree).find(node => node.type === 'button' && text(node).trim() === translate('setup')('copy102')); assert.ok(button, 'Next is available'); await button.props.onClick(); await settle(); },
    async back() { const button = walk(tree).find(node => node.type === 'button' && text(node).trim() === translate('setup')('copy99')); assert.ok(button); await button.props.onClick(); await settle(); },
    async finish() { const button = walk(tree).find(node => node.type === 'button' && text(node).trim() === translate('setup')('publishProfile')); assert.ok(button, 'Finish is available'); await button.props.onClick(); await settle(); },
    async finishCompany(twice = false) {
      const button = walk(tree).find(node => node.type === 'button' && walk(node).some(child => child.type === 'CheckCircle2'));
      assert.ok(button, 'Company finish is available');
      button.props.onClick(); if (twice) button.props.onClick(); await settle();
    },
    locationIssue: () => walk(tree).find(node => node.type === 'ProfileLocationsEditor')?.props.issue,
    async editLocations(value) { const editor = walk(tree).find(node => node.type === 'ProfileLocationsEditor'); assert.ok(editor); editor.props.onChange(value); await settle(); },
    async editLinks(value) { const editor = walk(tree).find(node => node.type === 'ProfileLinksEditor'); assert.ok(editor); editor.props.onChange(value); await settle(); },
    finishDisabled: () => walk(tree).find(node => node.type === 'button' && walk(node).some(child => child.type === 'CheckCircle2'))?.props.disabled,
    async tickCooldown() { for (const [id, timer] of [...timers]) if (timer.delay === 1000) {timers.delete(id);timer.run();} await settle(); },
    cleanup() {slots.forEach(slot => slot?.cleanup?.()); timers.clear();},
  };
}

function companyDraft(patch = {}) {
  return draft({step: 'intro', intents: ['company'], activeIntent: 'company',
    sections: {company: {...createQuickStartIntentData(), title: 'Fixture studio', city: 'Berlin, Deutschland', categoryIds: ['filmproduktion'],
      responsible: {firstName: 'Fixture', lastName: 'Member', function: 'owner', customFunction: '', public: false}, ...patch}}});
}

test('unfinished optional links are corrected at the link step, before the final review, without losing other fields', async () => {
  for (const links of [[{label:'Website',url:'my studio.example.com'}], [{label:'Website',url:''}], [{label:'A',url:'example.com'},{label:'B',url:'https://example.com/'}]]) {
    const initial = companyDraft({profileLinks: links, description: 'Keep this description'});
    const f = await fixture(initial, {invalidNestedFields: {'quick-start-company-links': 'invalid-company-url'}});
    try {
      await f.next();
      assert.equal(f.draft().step, 'intro');
      assert.ok(f.alerts().length);
      assert.deepEqual(f.focused, ['invalid-company-url']);
      assert.equal(f.writes.length, 0);
      assert.equal(f.draft().sections.company.description, 'Keep this description');
      await f.editLinks([{label: 'Website', url: 'studio.example.com'}]);
      await f.next(); assert.equal(f.draft().step, 'review'); assert.deepEqual(f.alerts(), []);
    } finally {f.cleanup();}
  }
});

test('a recovered review with an invalid link focuses its editable input without publishing', async () => {
  const f = await fixture({...companyDraft({profileLinks:[{label:'Website',url:'my studio.example.com'}]}),step:'review'}, {invalidNestedFields: {'quick-start-company-links': 'invalid-company-url'}});
  try {await f.finishCompany();assert.equal(f.draft().step,'intro');assert.deepEqual(f.focused,['invalid-company-url']);assert.equal(f.writes.length,0);}
  finally {f.cleanup();}
});

test('two finish events in the same render start only one company save; failed saves keep one durable retry key', async () => {
  const initial = companyDraft(); initial.step = 'review'; initial.requestKeys = {};
  const keys = [];
  const f = await fixture(initial, {handler(url, options) {
    if (url === '/api/companies') {keys.push(JSON.parse(options.body).onboarding_request_key);return Response.json({error:'Retry this save'},{status:503});}
  }});
  try {
    await f.finishCompany(true); await f.settle();
    assert.equal(keys.length,1,'duplicate events must not create two companies');
    assert.ok(keys[0]);assert.equal(f.draft().requestKeys.company,keys[0]);
    assert.equal(f.draft().sections.company.title,initial.sections.company.title);
    await f.finishCompany();await f.settle();assert.deepEqual(keys,[keys[0],keys[0]]);
  } finally {f.cleanup();}
});

test('company rate limits show the cooldown, keep the draft and retry the same request only after waiting', async () => {
  const initial = companyDraft(); initial.step = 'review'; initial.requestKeys = {};
  const keys = []; let completions = 0;
  const f = await fixture(initial, {handler(url, options) {
    if (url === '/api/companies') {
      keys.push(JSON.parse(options.body).onboarding_request_key);
      return keys.length === 1 ? Response.json({error:'Wait briefly'},{status:429,headers:{'Retry-After':'2'}}) : Response.json({data:{id:'fixture-company',slug:'fixture-company'}});
    }
    if (options?.method === 'DELETE') {completions++;return Response.json({completed:true});}
  }});
  try {
    await f.finishCompany();await f.settle();assert.equal(keys.length,1);assert.equal(f.finishDisabled(),true);
    await f.finishCompany();assert.equal(keys.length,1,'even stale event handlers must respect the cooldown');
    await f.tickCooldown();assert.equal(f.finishDisabled(),true);
    await f.tickCooldown();assert.equal(f.finishDisabled(),false);
    await f.finishCompany();await f.settle();assert.deepEqual(keys,[keys[0],keys[0]]);assert.equal(completions,1);
    assert.ok(f.observations.some(o=>o.event==='setup_completed'));assert.deepEqual(f.alerts(),[]);
  } finally {f.cleanup();}
});

test('a lost company response followed by a failed completion never duplicates its saved request', async () => {
  const initial = companyDraft(); initial.step='review'; initial.requestKeys={};
  const keys=[];let completions=0;
  const f=await fixture(initial,{handler(url,options){
    if(url==='/api/companies') {keys.push(JSON.parse(options.body).onboarding_request_key);if(keys.length===1)throw new TypeError('Connection interrupted');return Response.json({data:{id:'fixture-company',slug:'fixture-company'}});}
    if(options?.method==='DELETE'){completions++;return completions===1?Response.json({error:'Try again'},{status:503}):Response.json({completed:true});}
  }});
  try {
    await f.finishCompany();await f.settle();assert.equal(f.finishDisabled(),false);assert.ok(f.alerts().length);
    await f.finishCompany();await f.settle();assert.equal(completions,1);assert.equal(f.draft().completed.company,'fixture-company');
    assert.ok(!f.observations.some(o=>o.event==='setup_completed'));
    await f.finishCompany();await f.settle();assert.equal(completions,2);assert.deepEqual(keys,[keys[0],keys[0]]);
    assert.ok(f.observations.some(o=>o.event==='setup_completed'));
  }finally{f.cleanup();}
});

test('saved personal profiles leave stale setup without overwriting progress and preserve the requested return path', async () => {
  for (const query of ['resume=1', 'resume=1&redirect=%2Fdashboard%3Ftab%3Dlistings']) {
    const redirects = [], methods = [];
    const f = await fixture(draft({step: 'location', personCity: ''}), {query, onReplace: url => redirects.push(url), handler(url, options) {
      methods.push(options?.method ?? 'GET');
      if (url === '/api/profile') return Response.json({exists: true, profile: {display_name: 'Saved member', location: 'Berlin', profile_type: 'camera'}});
    }});
    try {
      assert.deepEqual(redirects, [query.includes('redirect=') ? '/dashboard?tab=listings' : '/dashboard']);
      assert.ok(methods.every(method => method === 'GET'));
      assert.equal(f.writes.length, 0);
    } finally {f.cleanup();}
  }
});

test('an explicit new registration retains its selected goal and recoverable input even with a saved profile', async () => {
  const redirects = [], initial = draft({step: 'location', personCity: ''});
  const f = await fixture(initial, {query: 'welcome=1', onReplace: url => redirects.push(url), handler(url) {
    if (url === '/api/profile') return Response.json({exists: true, profile: {display_name: 'Saved member', location: 'Berlin', profile_type: 'camera'}});
  }});
  try {assert.deepEqual(redirects, []); assert.equal(f.draft().name, initial.name); assert.equal(f.draft().personCity, ''); assert.deepEqual(f.draft().intents, initial.intents); assert.equal(f.writes.length, 0);}
  finally {f.cleanup();}
});

test('existing Crew profiles with an unfinished company goal keep their recoverable wizard', async () => {
  const initial = draft({intents: ['crew', 'company'], sections: {company: createQuickStartIntentData()}, step: 'details', activeIntent: 'company'});
  const redirects = [];
  const f = await fixture(initial, {onReplace: url => redirects.push(url), handler(url) {
    if (url === '/api/profile') return Response.json({exists: true, profile: {display_name: 'Saved member', location: 'Berlin', profile_type: 'camera'}});
  }});
  try {assert.deepEqual(redirects, []); assert.deepEqual(f.draft().intents, ['crew', 'company']); assert.equal(f.writes.length, 0);}
  finally {f.cleanup();}
});

test('explicit new provider setup is available after a saved personal profile and preserves its existing content', async () => {
  for (const provider of ['equipment', 'location']) {
    const redirects = [];
    const f = await fixture(draft({step: 'location', personCity: ''}), {query: 'provider='+provider, onReplace: url => redirects.push(url), handler(url) {
      if (url === '/api/profile') return Response.json({exists: true, profile: {display_name: 'Saved member', location: 'Berlin', profile_type: 'camera'}});
    }});
    try {assert.deepEqual(redirects, []); assert.deepEqual(f.draft().intents, [provider]); assert.equal(f.draft().name, 'Saved member'); assert.equal(f.writes.length, 0);}
    finally {f.cleanup();}
  }
});

test('step five returns an incomplete saved draft to its missing city instead of repeating an unfixable warning', async () => {
  const f = await fixture(draft({personCity: ''}));
  try {
    await f.next();
    assert.equal(f.draft().step, 'location');
    assert.equal(f.writes.length, 0, 'Reject locally before sending an invalid review snapshot');
    assert.ok(f.alerts().length);
    assert.deepEqual(f.focused, ['quick-start-person-city']);
    const place = f.place();
    place.props.onChange('Köln, Nordrhein-Westfalen, DE', 'geonames:2886242'); f.render();
    assert.deepEqual(f.alerts(), [], 'Editing the relevant field clears the old warning');
    f.locationOptions()[1].props.onChange(); await f.settle();
    await f.next(); await f.next(); await f.next();
    assert.equal(f.draft().step, 'review');
    assert.equal(f.writes.at(-1).personPlaceCityId, 'geonames:2886242');
    assert.equal(f.draft().talentIntro, 'Preserve this introduction');
    assert.equal(f.draft().requestKeys.company, '10000000-0000-4000-8000-000000000001');
    assert.equal(f.draft().showInHomeCrew, false);
  } finally {f.cleanup();}
});

test('finishing a recovered draft explains and focuses a missing main occupation', async () => {
  const roles = ['Filmtonmeister*in', 'Musik Mischtonmeister*in', 'Re-Recording Mixer', 'Tonmeister / Sound Mixer'].map(role => ({departmentId: 'ton', role}));
  const f = await fixture(draft({step: 'review', primaryOccupation: null, additionalOccupation: null,
    sections: {crew: {...createQuickStartIntentData(), departmentIds: ['ton'], roles}}}));
  try {
    await f.finish();
    assert.equal(f.draft().step, 'review');
    assert.ok(f.alerts().some(message => message.includes('Haupttätigkeit')));
    assert.ok(f.alerts().every(message => !message.includes('occupation.')));
    assert.deepEqual(f.focused, ['quick-start-primary-occupation']);
    assert.equal(f.draft().sections.crew.roles.length, 4);
    assert.equal(f.writes.length, 0, 'Validation must not publish or overwrite the recovered draft');
  } finally {f.cleanup();}
});

test('the selected Crew path cannot leave the location step without a city', async () => {
  const f = await fixture(draft({step: 'location', personCity: ''}));
  try {await f.next(); assert.equal(f.draft().step, 'location'); assert.equal(f.writes.length, 0); assert.ok(f.alerts().length);}
  finally {f.cleanup();}
});

test('a missing country is focused in the real composite place field and other draft contents survive', async () => {
  const f = await fixture(draft({personCountry: ''}));
  try {await f.next(); assert.equal(f.draft().step, 'location'); assert.deepEqual(f.focused, ['quick-start-person-city-country']); assert.equal(f.draft().personCity, 'Köln, Nordrhein-Westfalen');}
  finally {f.cleanup();}
});

test('older location-first drafts choose a goal without losing entered location or introduction', async () => {
  const f = await fixture(draft({step: 'location', intents: [], activeIntent: null}));
  try {assert.equal(f.draft().step, 'goals'); assert.equal(f.draft().personCity, 'Köln, Nordrhein-Westfalen'); assert.equal(f.draft().talentIntro, 'Preserve this introduction');}
  finally {f.cleanup();}
});

test('new setup chooses the goal before the location so the city requirement is active', async () => {
  const f = await fixture(draft({step: 'name', intents: [], activeIntent: null, personCity: ''}));
  try {await f.next(); assert.equal(f.draft().step, 'goals'); assert.equal(f.writes.at(-1).step, 'goals');}
  finally {f.cleanup();}
});

test('search-only users can reach review without a personal location or provider creation', async () => {
  const f = await fixture(draft({intents: ['search'], activeIntent: 'search', sections: {}, personCity: '', personCountry: ''}));
  try {await f.next(); assert.equal(f.draft().step, 'review'); assert.equal(f.writes.at(-1).step, 'review');}
  finally {f.cleanup();}
});

test('company drafts with a missing business location return to the company fields without publishing anything', async () => {
  const f = await fixture(draft({intents: ['company'], activeIntent: 'company', personCity: '', sections: {company: {...createQuickStartIntentData(), title: 'Fixture company', city: '', categoryIds: ['filmproduktion']}}}));
  try {
    await f.next(); assert.equal(f.draft().step, 'details'); assert.equal(f.draft().activeIntent, 'company');
    assert.equal(f.draft().sections.company.title, 'Fixture company'); assert.equal(f.writes.length, 0);
    assert.deepEqual(f.focused, ['quick-start-company-city']);
  } finally {f.cleanup();}
});

for (const intent of ['company','equipment','location','crew','talent','search']) test(`${intent}: a disconnected name save stays visible, preserves inputs and allows Next again`,async()=>{
 let names=0;
 const original=draft({step:'name',intents:[intent],activeIntent:intent,accountPerson:{firstName:'Own',lastName:'Member'}});
 const f=await fixture(original,{handler:async(url)=>{if(url==='/api/responsible-person'){if(++names===1)throw new TypeError('Failed to fetch');return Response.json({saved:true});}}});
 try {await f.next();assert.equal(f.draft().step,'name');assert.equal(f.nextDisabled(),false);assert.equal(f.draft().name,original.name);assert.ok(f.alerts().some(x=>x.includes('gespeichert')));assert.ok(f.alerts().every(x=>!x.includes('TypeError')));await f.next();assert.equal(f.draft().step,'goals');assert.equal(names,2);assert.deepEqual(f.alerts(),[]);}
 finally{f.cleanup();}
});

test('malformed recovery replies cannot start an empty draft or overwrite saved inputs',async()=>{
 const f=await fixture(draft(),{handler:url=>url==='/api/onboarding'?new Response('{broken') : null});
 try{assert.equal(f.writes.length,0);assert.ok(f.alerts().length);assert.notEqual(f.draft().name,'Fixture member');}
 finally{f.cleanup();}
});


for (const locale of SUPPORTED_LOCALES) {
 test(`${locale}: legacy drafts retain the original five paths`, async () => {
  const f = await fixture(draft({step: 'name', intents: [], activeIntent: null}), {locale});
  try {
   await f.next();
   assert.equal(f.draft().step, 'goals');
   assert.deepEqual(f.choices(), ['crew','talent','location','equipment','company']);
   assert.ok(f.hasCopy('goal'));
   assert.ok(f.hasAreaHints());
   assert.equal(f.payloads.at(-1).intent, null);
   assert.deepEqual(f.alerts(), []);
  } finally {f.cleanup();}
 });
}

test('an existing saved search selection remains selected and can continue', async () => {
 const f = await fixture(draft({step: 'goals', intents: ['search'], activeIntent: 'search', sections: {}, personCity: ''}));
 try {
  assert.ok(f.choices().includes('search'));
  assert.deepEqual(f.draft().intents, ['search']);
  await f.next();
  assert.equal(f.draft().step, 'location');
  assert.equal(f.payloads.at(-1).intent, 'search');
  assert.deepEqual(f.alerts(), []);
 } finally {f.cleanup();}
});

test('changing the setup goal keeps saved sections and continues after moving company search into its picker', async () => {
  for (const intent of ['company', 'equipment', 'location', 'crew', 'talent']) {
    const f = await fixture(draft({step: 'goals'}));
    try {
      const savedSections = structuredClone(f.draft().sections);
      await f.chooseGoal(intent);
      assert.deepEqual(f.draft().intents, [intent]);
      for (const [key, section] of Object.entries(savedSections)) assert.deepEqual(f.draft().sections[key], section);
      await f.next();
      assert.equal(f.draft().step, intent === 'company' ? 'details' : 'location');
      assert.deepEqual(f.alerts(), []);
    } finally {f.cleanup();}
  }
});

test('a company draft with a long title, Munich, two postproduction categories and a named contact can continue without an optional function or photo', async () => {
 const section={...createQuickStartIntentData(),title:'Example - The Post Group Media Services GmbH',city:'München, Bavaria, DE',categoryIds:['postproduktion','color-grading'],responsible:{firstName:'Alex',lastName:'Example',function:'',customFunction:'',public:true}};
 const f=await fixture(draft({step:'details',intents:['company'],activeIntent:'company',personCity:'',personCountry:'',sections:{company:section},requestKeys:{}}));
 try {assert.equal(f.nextDisabled(),false);await f.next();assert.equal(f.draft().step,'intro');await f.next();assert.equal(f.draft().step,'review');assert.deepEqual(f.alerts(),[]);assert.equal(f.draft().sections.company.title,section.title);assert.deepEqual(f.draft().sections.company.responsible,section.responsible);assert.deepEqual(f.draft().completed,{profile:false,listings:{}});}
 finally{f.cleanup();}
});

test('old company location step resumes at company details, retains personal values and goes back to the goal', async () => {
 const f=await fixture(draft({step:'location',intents:['company'],activeIntent:'company',personCity:'Berlin',personCountry:'DE'}));
 try {
  assert.equal(f.draft().step,'details');assert.equal(f.draft().personCity,'Berlin');
  await f.back();assert.equal(f.draft().step,'goals');await f.chooseGoal('crew');await f.next();assert.equal(f.draft().step,'location');assert.equal(f.draft().personCity,'Berlin');
 } finally {f.cleanup();}
});

test('a company can finish after leaving multiple crew roles in an inactive draft', async () => {
  const initial = companyDraft();
  initial.step = 'review';
  initial.sections.crew = draft().sections.crew;
  initial.sections.crew.roles.push({departmentId: 'kamera', role: '1st AC (Focus Puller)'});
  const companies = [];
  const f = await fixture(initial, {handler(url, options) {
    if (url === '/api/companies') {
      companies.push(JSON.parse(options.body));
      return Response.json({data: {id: 'fixture-company'}});
    }
    if (options?.method === 'DELETE') return Response.json({completed: true});
  }});
  try {
    assert.equal(f.draft().sections.crew.roles.length, 2);
    await f.finishCompany(); await f.settle();
    assert.equal(companies.length, 1);
    assert.equal(companies[0].onboarding_request_key, initial.requestKeys.company);
    assert.equal(f.draft().sections.crew.roles.length, 2);
    assert.ok(f.observations.some(item => item.event === 'setup_completed'));
    assert.ok(f.links().includes('/company-dashboard?company_id=fixture-company&tab=catalog'));
    assert.ok(f.hasCopy('company'));
    assert.ok(!f.links().some(href => href.startsWith('/dashboard/fundus')));
  } finally { f.cleanup(); }
});

test('an unfinished additional company location is corrected before review and remains removable', async () => {
  const settings = {version: 1, primary: {mapVisible: false, label: ''}, additional: [
    {id: 'branch', label: 'Studio', kind: 'branch', location: ', , DE', selectedCityId: '', mapVisible: false},
  ]};
  const initial = {...companyDraft({locationSettings: settings}), step: 'details'};
  const f = await fixture(initial);
  try {
    await f.next();
    assert.equal(f.draft().step, 'details');
    assert.ok(f.locationIssue()?.message.includes('Stadt und Land'));
    assert.equal(f.writes.length, 0);
    assert.deepEqual(f.draft().sections.company.locationSettings, settings);
    await f.editLocations({...settings, additional: []});
    await f.next(); await f.next();
    assert.equal(f.draft().step, 'review');
    assert.deepEqual(f.alerts(), []);
  } finally { f.cleanup(); }
});

for (const [field, step, target] of [
  ['location_settings', 'details', 'quick-start-company-locations'],
  ['city', 'details', 'quick-start-company-city'],
  ['profile_links', 'intro', 'quick-start-company-links'],
  ['logo_url', 'intro', 'quick-start-company-photo'],
]) {
  test('company rejection returns to ' + field + ' and retry completes with the same key', async () => {
    const initial = {...companyDraft({description: 'Preserve description'}), step: 'review'};
    const keys = [];
    const f = await fixture(initial, {frameBeforeCommit: true, handler(url, options) {
      if (url === '/api/companies') {
        keys.push(JSON.parse(options.body).onboarding_request_key);
        if (keys.length === 1) return Response.json({error: 'Bitte Eingabe prüfen.', field}, {status: 400});
        return Response.json({data: {id: 'fixture-company'}});
      }
      if (options?.method === 'DELETE') return Response.json({completed: true});
    }});
    try {
      await f.finishCompany(); await f.settle();
      assert.equal(f.draft().step, step);
      assert.deepEqual(f.focused, [target]);
      assert.equal(f.draft().sections.company.description, 'Preserve description');
      assert.equal(f.draft().completed.company, undefined);
      assert.deepEqual(f.extras(), []);
      assert.deepEqual(f.alerts(), ['Bitte Eingabe prüfen.']);
      if (step === 'details') await f.next();
      await f.next();
      assert.equal(f.draft().step, 'review');
      await f.finishCompany(); await f.settle();
      assert.deepEqual(keys, [initial.requestKeys.company, initial.requestKeys.company]);
      assert.deepEqual(f.extras(), ['focus']);
      assert.ok(f.observations.some(item => item.event === 'setup_completed'));
    } finally { f.cleanup(); }
  });
}

test('finish later before choosing a path saves only a private draft and resumes on step one', async () => {
  const targets = [], calls = [];
  const f = await fixture(null, {query: 'welcome=1&redirect=%2Fdashboard', onReplace: url => targets.push(url),
    handler(url, options) {calls.push([url, options?.method ?? 'GET', options?.headers?.['X-Profile-Account']]);}});
  try {
    assert.deepEqual(f.paths(), ['crew','company','location']);
    assert.ok(!f.links().includes('/dashboard/fundus'));
    await f.setupButton('finishLater').props.onClick(); await f.settle();
    assert.deepEqual(targets, ['/']);
    assert.deepEqual(calls, [
      ['/api/onboarding', 'GET', 'fixture-account'], ['/api/profile', 'GET', 'fixture-account'],
      ['/api/user-settings', 'GET', 'fixture-account'], ['/api/onboarding', 'PUT', 'fixture-account'],
    ]);
    assert.equal(f.payloads[0].intent, null);
    assert.equal(f.payloads[0].setupComplete, false);
    assert.equal(f.writes[0].compactSetup, true);
    assert.ok(!f.observations.some(e => e.event === 'setup_completed'));
    const back = await fixture(f.writes[0], {query: 'resume=1&redirect=%2Fdashboard'});
    try {
      assert.equal(back.draft().step, 'goals');
      assert.deepEqual(back.paths(), ['crew','company','location']);
    } finally {back.cleanup();}
  } finally {f.cleanup();}
});

test('a crew member can open a personal collection after confirmation without a marketplace intent or an automatic redirect', async () => {
  const initial = draft({step:'review',completed:{profile:true,listings:{}}});
  const f = await fixture(initial, {handler(url, options) {
    if (url === '/api/profile' && !options?.method) return Response.json({exists:true,profile:{
      display_name: initial.name, location:'Köln, DE',positions:['A-Kamera Operator'],
    }});
    if (url === '/api/onboarding?type=quick-start' && options?.method === 'DELETE') return Response.json({completed:true});
  }});
  try {
    assert.ok(!f.links().includes('/dashboard/fundus'));
    await f.finish(); await f.settle();
    assert.deepEqual(f.alerts(),[]);
    assert.ok(f.observations.some(item=>item.event==='setup_completed'));
    assert.ok(f.hasCopy('open') && f.hasCopy('hint'));
    assert.ok(f.links().includes('/dashboard/fundus'));
    for (const area of ['costume', 'props', 'equipment']) assert.ok(f.links().includes('/dashboard/fundus?area='+area));
    assert.ok(f.links().includes('/'));
    assert.ok(!f.links().some(href=>href.startsWith('/company-dashboard')));
  } finally {f.cleanup();}
});

test('a wardrobe or props collection needs no equipment category, offer, price or extra setup step', async () => {
  const f = await fixture(draft({step: 'goals', intents: [], activeIntent: null, sections: {}}));
  try {
    await f.chooseGoal('equipment');
    await f.next();
    f.locationOptions()[1].props.onChange(); await f.settle();
    await f.next();
    assert.equal(f.draft().step, 'details');
    assert.equal(f.draft().sections.equipment.offerLater, true);
    assert.equal(f.offerToggle().props.checked, false);
    assert.ok(!f.component('MarketplaceCategoryPicker') && !f.component('ResponsiblePersonFields'));
    assert.ok(!f.field('quick-start-equipment-title'));
    f.offerToggle().props.onChange({target: {checked: true}});
    await f.settle();
    assert.ok(f.component('MarketplaceCategoryPicker'));
    f.offerToggle().props.onChange({target: {checked: false}});
    await f.settle();
    assert.ok(!f.component('MarketplaceCategoryPicker'));
    f.setupButton('toReview').props.onClick();
    await f.settle();
    assert.equal(f.draft().step, 'review');
    assert.equal(f.draft().sections.equipment.offerLater, true);
    assert.deepEqual(f.draft().completed.listings, {});
    assert.deepEqual(f.alerts(), []);
  } finally { f.cleanup(); }
});

test('pausing midway saves the last choice before navigation and resumes on the same screen', async () => {
  let release;
  const gate = new Promise(resolve => {release = resolve;});
  const targets = [];
  const f = await fixture(draft({step: 'goals', intents: [], activeIntent: null, personCity: ''}), {
    onReplace: url => targets.push(url),
    async handler(url, options) {if (url === '/api/onboarding' && options.method === 'PUT') await gate;},
  });
  try {
    await f.chooseGoal('company');
    const pause = f.setupButton('finishLater').props.onClick;
    const pending = pause(); await pause(); await f.settle();
    assert.equal(f.setupButton('finishLater').props.disabled, true);
    assert.deepEqual(targets, []);
    release(); await pending; await f.settle();
    assert.deepEqual(targets, ['/']);
    assert.equal(f.payloads.length, 1);
    assert.equal(f.payloads[0].intent, 'company');
    assert.equal(f.payloads[0].setupComplete, false);
    const back = await fixture(f.writes[0], {query: 'resume=1&redirect=%2Fdashboard'});
    try {
      assert.equal(back.draft().step, 'goals');
      assert.equal(back.draft().activeIntent, 'company');
      assert.equal(back.draft().talentIntro, 'Preserve this introduction');
    } finally {back.cleanup();}
  } finally {f.cleanup();}
});

test('returning to a draft repairs a missing earlier requirement without skipping optional work', async () => {
  for (const [initial, expected] of [
    [draft(), 'intro'], [draft({step: 'review'}), 'review'],
    [draft({step:'intro', personCity:''}), 'location'],
    [{...companyDraft({city:''}), step:'review'}, 'details'],
  ]) {
    const f = await fixture(initial, {query:'resume=1&redirect=%2Fdashboard'});
    try {
      assert.equal(f.draft().step, expected);
      assert.equal(f.draft().talentIntro, initial.talentIntro);
      assert.equal(f.writes.length, 0);
    } finally {f.cleanup();}
  }
});

test('an unconfirmed or stale-account save stays in setup and allows retrying', async () => {
  for (const status of [200,409,503]) {
    const targets = [];
    let calls = 0;
    const f = await fixture(draft({step: 'goals'}), {onReplace:url => targets.push(url), handler(url, options) {
      if (url === '/api/onboarding' && options.method === 'PUT' && ++calls === 1) return Response.json({saved:false}, {status});
    }});
    try {
      await f.chooseGoal('company');
      await f.setupButton('finishLater').props.onClick(); await f.settle();
      assert.ok(f.alerts().length);
      assert.equal(f.draft().activeIntent, 'company');
      assert.deepEqual(targets, []);
      await f.setupButton('finishLater').props.onClick(); await f.settle();
      assert.deepEqual(targets, ['/']);
      assert.equal(f.payloads[0].setupComplete, false);
    } finally {f.cleanup();}
  }
});

test('an old acknowledgement cannot navigate after newer input or wizard unmount', async () => {
  for (const action of ['edit','unmount']) {
    let release;
    const gate = new Promise(resolve => {release = resolve;});
    const targets = [];
    const f = await fixture(draft({step:'goals'}), {onReplace:url => targets.push(url), async handler(url, options) {
      if (url === '/api/onboarding' && options.method === 'PUT') await gate;
    }});
    try {
      await f.chooseGoal('company');
      const save = f.setupButton('finishLater').props.onClick();
      await f.settle();
      if (action === 'edit') await f.chooseGoal('crew'); else f.cleanup();
      release(); await save;
      assert.deepEqual(targets, []);
      if (action === 'edit') {
        await f.settle();
        await f.setupButton('finishLater').props.onClick(); await f.settle();
        assert.deepEqual(targets, ['/']);
        assert.equal(f.payloads.at(-1).intent,'crew');
      }
    } finally {f.cleanup();}
  }
});

test('one attempt highlights every missing company field and corrections clear only that hint', async () => {
  const initial = {...companyDraft({title:'',city:'',categoryIds:[]}), step:'details'};
  const f = await fixture(initial);
  try {
    assert.deepEqual(f.alerts(), []);
    await f.next();
    assert.equal(f.alerts().length,3);
    assert.equal(f.field('quick-start-company-title').props['aria-invalid'],true);
    assert.equal(f.place().props.issue.country,true);
    assert.equal(f.field('quick-start-company-categories').props['aria-invalid'],true);
    assert.deepEqual(f.focused,['quick-start-company-title']);
    f.field('quick-start-company-title').props.onChange({target:{value:'Fixture studio'}});
    await f.settle();
    assert.equal(f.alerts().length,2);
    assert.equal(f.field('quick-start-company-title').props['aria-invalid'],undefined);
    f.place().props.onChange('DE');
    await f.settle();
    assert.equal(f.place().props.issue.country,false);
    f.place().props.onChange('Berlin, DE');
    await f.settle();
    assert.equal(f.alerts().length,1);
    assert.equal(f.place().props.issue,undefined);
    assert.equal(f.draft().step,'details');
  } finally { f.cleanup(); }
});

test('direct review skips optional screens, keeps saved material and never publishes', async () => {
  for (const initial of [draft({step:'details'}), {...companyDraft({description:'Keep me'}),step:'details'}]) {
    const f = await fixture(initial);
    try {
      await f.setupButton('toReview').props.onClick(); await f.settle();
      assert.equal(f.draft().step,'review');
      assert.equal(f.draft().sections.company?.description,initial.sections.company?.description);
      assert.equal(f.draft().talentIntro,initial.talentIntro);
      assert.ok(!f.observations.some(item=>item.event==='setup_completed'));
    } finally { f.cleanup(); }
  }
});

test('direct review still checks required fields and invalid optional links', async () => {
  for (const [patch, expected] of [[{title:''},'details'],[{profileLinks:[{label:'Website',url:'not a link'}]},'intro']]) {
    const f = await fixture({...companyDraft(patch),step:'details'});
    try {
      await f.setupButton('toReview').props.onClick(); await f.settle();
      assert.equal(f.draft().step,expected);
      assert.ok(f.alerts().length);
      assert.ok(!f.observations.some(item=>item.event==='setup_completed'));
    } finally { f.cleanup(); }
  }
});

test('switching career stage replaces the missing occupation notice with the learning department notice', async () => {
  const f = await fixture(draft({step:'details', sections:{crew:createQuickStartIntentData()}}));
  try {
    await f.next();
    assert.equal(f.alerts().length,1);
    assert.match(f.alerts()[0],/Tätigkeit/);
    f.component('CareerStageField').props.onChange('training');
    await f.settle();
    assert.equal(f.alerts().length,1);
    assert.match(f.alerts()[0],/Gewerk/);
  } finally { f.cleanup(); }
});

test('direct review displays both previously entered public links before any confirmation', async () => {
  const links = [{label:'Website',url:'studio.example.com'}, {label:'',url:'portfolio.example.com'}];
  for (const initial of [draft({step:'details'}), {...companyDraft(),step:'details'}]) {
    initial.sections[initial.activeIntent].profileLinks = links;
    const f = await fixture(initial);
    try {
      await f.setupButton('toReview').props.onClick(); await f.settle();
      assert.equal(f.draft().step,'review');
      for (const link of links) assert.ok(f.reviewValues().includes(link.url));
    } finally { f.cleanup(); }
  }
});

for (const kind of ['crew', 'company']) {
  test(kind + ' can continue with a blank added place, but a selected country requires its town', async () => {
    const company = kind === 'company';
    const initial = company ? {...companyDraft(),step:'details'} : draft({step:'location'});
    const f = await fixture(initial);
    try {
      const row = {id:'place-1', label:'', location:'', selectedCityId:'', kind:company ? 'branch' : 'base', mapVisible:false};
      const settings = {version:1,primary:{label:'',mapVisible:false},additional:[row,{...row,id:'place-2',location:', , DE'}]};
      await f.editLocations(settings); await f.next();
      assert.equal(f.draft().step,initial.step);
      assert.equal(f.locationIssue().index,1);
      assert.equal(f.locationIssue().country,false);
      assert.equal(f.writes.length,0);
      if (!company) { f.locationOptions()[1].props.onChange(); await f.settle(); }
      await f.editLocations({...settings,additional:[row]}); await f.next();
      assert.equal(f.draft().step,company?'intro':'details');
      const after=f.writes.at(-1);
      assert.deepEqual((company?after.sections.company.locationSettings:after.personLocationSettings).additional,[]);
    } finally { f.cleanup(); }
  });
}

test('a general finalization error receives focus and does not mark the setup complete', async () => {
  const f = await fixture({...companyDraft(),step:'review'},{handler(url) {
    if(url==='/api/companies') return Response.json({error:'Please try again.'},{status:503});
  }});
  try {
    await f.finishCompany();
    assert.deepEqual(f.focused,['quick-start-error']);
    assert.deepEqual(f.alerts(),['Please try again.']);
    assert.equal(f.draft().step,'review');
    assert(!f.observations.some(event=>event.event==='setup_completed'));
  } finally { f.cleanup(); }
});

test('the confirmed legacy search flow exposes its promised search destination', async () => {
  const initial = draft({step:'review',intents:['search'],activeIntent:'search',sections:{}});
  const f = await fixture(initial,{handler(url,options) {
    if(url==='/api/onboarding?type=quick-start' && options?.method==='DELETE')return Response.json({completed:true});
  }});
  try {
    await f.finishCompany();
    assert(f.links().includes('/search'));
    assert(f.links().includes('/'));
    assert(!f.links().includes('/dashboard/fundus'));
  } finally { f.cleanup(); }
});

test('new profile location choices protect the city and keep the map independent in every language', async () => {
  for (const locale of SUPPORTED_LOCALES) {
    const f = await fixture(draft({step:'review',showInHomeCrew:true}), {locale});
    try {
      const [everyone, onlyMe] = f.locationOptions();
      assert.deepEqual([everyone.props.value, onlyMe.props.value], ['public', 'hidden'], locale);
      assert.equal(everyone.props.checked, false, locale);
      assert.equal(onlyMe.props.checked, false, locale);
      assert.equal(everyone.props.required, true, locale);
      await f.finish(); await f.settle();
      assert.equal(f.alerts().length, 1, locale);
      assert.equal(f.focused.at(-1), 'quick-start-city-audience', locale);
      assert.equal(f.privacyWrites.length, 0, locale);
      assert.equal(f.field('quick-start-profile-map'), undefined, locale);
      assert.equal(f.draft().showInHomeCrew, false, locale);
      everyone.props.onChange(); await f.settle();
      const map = f.field('quick-start-profile-map');
      assert.equal(map.props.checked, false, locale);
      map.props.onChange({target:{checked:true}}); await f.settle();
      assert.equal(f.draft().shareProfileMap, true, locale);
      onlyMe.props.onChange(); await f.settle();
      assert.equal(f.draft().shareProfileMap, false, locale);
      assert.equal(f.field('quick-start-profile-map'), undefined, locale);
      everyone.props.onChange(); await f.settle();
      assert.equal(f.field('quick-start-profile-map').props.checked, false, locale);
    } finally { f.cleanup(); }
  }
});

test('the location step and final review share the same choice and retain it on back and resume', async () => {
  const f = await fixture(draft({compactSetup:true,step:'name'}));
  try {
    assert.equal(f.component('ProfileLocationsEditor').props.mapManagedBySetup, true);
    await f.next();
    assert.equal(f.draft().step, 'name');
    assert.deepEqual(f.alerts(), ['Bitte wähle aus, wer deine Ortsangaben sehen darf.']);
    assert.equal(f.focused.at(-1), 'quick-start-city-audience');
    assert.deepEqual(f.privacyWrites, []);
    f.locationOptions()[0].props.onChange(); await f.settle();
    await f.next();
    assert.equal(f.draft().step, 'review');
    assert.ok(f.reviewValues().includes('Köln, Nordrhein-Westfalen, Deutschland'));
    assert.equal(f.locationOptions()[0].props.checked, true);
    assert.equal(f.field('quick-start-profile-map').props.checked, false);
    const recovered = normalizeQuickStartDraft(f.writes.at(-1));
    assert.equal(recovered.shareProfileCity, true);
    assert.equal(recovered.cityAudienceChosen, true);
    assert.equal(recovered.shareProfileMap, false);
    f.locationOptions()[1].props.onChange(); await f.settle();
    await f.back();
    assert.equal(f.locationOptions()[1].props.checked, true);
    assert.equal(f.field('quick-start-profile-map'), undefined);
  } finally { f.cleanup(); }
});

test('an old draft with a disabled primary pin never opts back into the map implicitly', async () => {
  const settings = {version:1, primary:{label:'', mapVisible:false}, additional:[]};
  const f = await fixture(draft({step:'review', shareProfileCity:true, shareProfileMap:true, personLocationSettings:settings}));
  try {
    assert.equal(f.locationOptions()[0].props.checked, true);
    assert.equal(f.field('quick-start-profile-map').props.checked, false);
    assert.equal(f.draft().personLocationSettings.primary.mapVisible, false);
    f.field('quick-start-profile-map').props.onChange({target:{checked:true}}); await f.settle();
    assert.equal(f.draft().personLocationSettings.primary.mapVisible, true);
    assert.equal(f.draft().shareProfileMap, true);
  } finally { f.cleanup(); }
});

for (const [location,map] of [[false,false], [true,false], [true,true]]) {
  test(`publishing a new profile saves the chosen city (${location}) and map (${map}) before the profile`, async () => {
    let submitted;
    const f = await fixture(draft({compactSetup:true,step:'review'}), {
      allowFixtureProfile: true,
      handler(url, options) {
        if (url === '/api/profile' && options?.method === 'POST') {
          assert.deepEqual(f.privacyWrites, [{location,map}]);
          submitted = JSON.parse(options.body);
          return Response.json({profile:{user_id:'fixture-account'}});
        }
        if (url === '/api/onboarding?type=quick-start' && options?.method === 'DELETE') return Response.json({completed:true});
      },
    });
    try {
      f.locationOptions()[location ? 0 : 1].props.onChange(); await f.settle();
      if (map) { f.field('quick-start-profile-map').props.onChange({target:{checked:true}}); await f.settle(); }
      await f.finish(); await f.settle();
      assert.equal(submitted?.location, 'Köln, Nordrhein-Westfalen, DE');
      assert.deepEqual(f.privacyWrites, [{location,map}]);
      assert.deepEqual(f.alerts(), []);
    } finally { f.cleanup(); }
  });
}

test('only a confirmed private draft selection is restored, never the old automatic default', async () => {
  for (const chosen of [false, true]) {
    const initial = normalizeQuickStartDraft(draft({step:'review',shareProfileCity:false,cityAudienceChosen:chosen,shareProfileMap:true}));
    const f = await fixture(initial);
    try {
      assert.deepEqual(f.locationOptions().map(input => input.props.checked), [false, chosen]);
      assert.equal(f.field('quick-start-profile-map'), undefined);
      assert.equal(f.draft().shareProfileMap, false);
    } finally {f.cleanup();}
  }
});

test('existing audience settings do not get replaced by setup defaults', async()=>{
  const f=await fixture(draft({step:'review'}),{handler(url){
    if(url==='/api/user-settings')return Response.json({hasSavedSettings:true,settings:{location_visibility:'friends',map_visibility:'members',show_in_home_crew:false}});
  }});
  try {assert.equal(f.locationOptions().length,0);assert.equal(f.draft().step,'review');}
  finally {f.cleanup()}
});


for (const locale of SUPPORTED_LOCALES) {
  test(`${locale}: three starting paths, full profession picker and four steps`, async () => {
    const f = await fixture(null, {locale});
    try {
      assert.deepEqual(f.paths(), ['crew','company','location']);
      assert.deepEqual(buildQuickStartScreens(f.draft()).map(item=>item.id), ['goals','details','name','review']);
      assert.ok(!f.hasCopy('goal') && !f.component('FocusInvitation') && !f.area('props'));
      await f.start('crew');
      const picker = f.component('SetupRolePicker');
      assert.equal(picker.props.includeCast, true);
      await f.next();
      assert.equal(f.draft().step, 'details');
      picker.props.onToggle({departmentId:'cast', role:'Model'}); await f.settle();
      await f.next();
      assert.equal(f.draft().step, 'name');
      assert.equal(f.draft().sections.crew.roles[0].role, 'Model');
      f.place().props.onChange('Berlin, , DE', ''); await f.settle();
      assert.equal(f.draft().personCity, 'Berlin');
      assert.deepEqual(f.locationOptions().map(option => option.props.checked), [false, false]);
      f.locationOptions()[1].props.onChange(); await f.settle();
      await f.next();
      assert.equal(f.draft().step, 'review');
      assert.equal(normalizeQuickStartDraft(f.writes.at(-1)).compactSetup, true);
      assert.deepEqual(f.alerts(), []);
      assert.ok(!f.component('FocusInvitation') && !f.area('costume'));
      await f.back(); assert.equal(f.draft().step,'name');
      await f.back(); assert.equal(f.draft().step,'details');
      await f.back(); assert.equal(f.draft().step,'goals');
      await f.start('company'); assert.ok(f.component('CompanyCategoryPicker'));
      assert.ok(!f.component('SetupRolePicker') && !f.field('quick-start-company-title'));
      await f.next(); assert.equal(f.draft().step,'details');
      f.component('CompanyCategoryPicker').props.onToggle(QUICK_START_CATEGORIES.company[0].value); await f.settle();
      await f.next(); assert.ok(f.field('quick-start-company-title'));
      assert.ok(!f.field('quick-start-person-city'));
      await f.back(); await f.back(); await f.start('location');
      assert.equal(f.draft().sections.location.offerLater,false);
      assert.ok(f.field('quick-start-location-category') && !f.field('quick-start-location-title'));
      await f.next(); assert.equal(f.draft().step,'details');
      await f.back(); await f.start('crew');
      assert.equal(f.draft().sections.crew.roles[0].role, 'Model');
      assert.equal(f.draft().personCity,'Berlin');
    } finally { f.cleanup(); }
  });
}

test('extras are independent and only appear after confirmed completion', async () => {
  const f = await fixture(draft({compactSetup:true,step:'review',shareProfileCity:false,cityAudienceChosen:true}), {
    allowFixtureProfile: true,
    handler(url, options) {
      if (url === '/api/profile' && options?.method === 'POST') return Response.json({profile:{user_id:'fixture-account'}});
      if (url === '/api/onboarding?type=quick-start' && options?.method === 'DELETE') return Response.json({completed:true});
    },
  });
  try {
    assert.ok(!f.component('FocusInvitation') && !f.area('props'));
    await f.finish(); await f.settle();
    assert.deepEqual(f.extras(), ['fundus','focus']);
    assert.equal(f.component('FocusInvitation').props.setup,true);
    assert.ok(f.component('FocusInvitation') && !f.component('FocusInvitation').props.collapsed);
    assert.ok(f.links().includes('/dashboard/fundus'));
    for (const key of ['costume','props']) {f.area(key).props.onClick(); await f.settle();}
    assert.ok(f.links().includes('/dashboard/fundus?area=costume&area=props'));
    assert.equal(f.area('equipment').props['aria-pressed'],false);
    f.button('Vielleicht später').props.onClick(); await f.settle();
    assert.ok(f.component('FocusInvitation') && !f.area('props'));
    assert.ok(f.writes.every(item=>item.step==='review'));
  } finally {f.cleanup();}
});
