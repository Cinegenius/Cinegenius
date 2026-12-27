import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator } from 'next-intl';
import * as core from './places/core.ts';
import { discoveryCityOptions } from './discovery-place-options.ts';
import { readPlaceSearchCities } from './place-search-client.ts';
import { cityWriteFields } from './places/catalog.ts';

const require = createRequire(import.meta.url);
const source = ts.transpileModule(readFileSync(new URL('../components/PlaceField.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const regions = [
  { id: 'DE:geonames:2861876', name: 'Nordrhein-Westfalen', en: 'North Rhine-Westphalia', aliases: ['Nordrhein-Westfalen', 'North Rhine-Westphalia'] },
  { id: 'DE:geonames:2951839', name: 'Bayern', en: 'Bavaria', aliases: ['Bayern', 'Bavaria'] },
  { id: 'DE:geonames:2950157', name: 'Berlin', en: 'Berlin', aliases: ['Berlin'] },
  { id: 'DE:geonames:2911297', name: 'Hamburg', en: 'Hamburg', aliases: ['Hamburg'] },
];
const cities = [
  { id: 'geonames:2886242', country: 'DE', name: 'Köln', en: 'Cologne', canonicalName: 'Köln', aliases: ['Köln', 'Koeln', 'Cologne'], regionId: regions[0].id, district: 'Regierungsbezirk Köln' },
  { id: 'geonames:2950159', country: 'DE', name: 'Berlin', en: 'Berlin', canonicalName: 'Berlin', aliases: ['Berlin'], regionId: regions[2].id },
  { id: 'geonames:2911298', country: 'DE', name: 'Hamburg', en: 'Hamburg', canonicalName: 'Hamburg', aliases: ['Hamburg'], regionId: regions[3].id },
  { id: 'geonames:2656954', country: 'GB', name: 'Ashford', en: 'Ashford', canonicalName: 'Ashford', aliases: ['Ashford'], regionId: 'GB:geonames:6269131', district: 'Surrey' },
  { id: 'geonames:2656955', country: 'GB', name: 'Ashford', en: 'Ashford', canonicalName: 'Ashford', aliases: ['Ashford'], regionId: 'GB:geonames:6269131', district: 'Kent' },
];
function responseFor(url) {
  const params = new URL(url, 'https://own-fixture.invalid').searchParams, locale = params.get('locale') ?? 'de';
  if (params.get('mode') === 'cities') {
    return {version: 1, mode: 'cities', cities: discoveryCityOptions(params.get('q') ?? '', locale)};
  }
  if (params.has('resolve')) {
    const city = params.get('resolve').split(',')[0].trim();
    return { city: ['bayern', 'bavaria'].includes(core.placeKey(city)) ? '' : city, regionId: ['bayern', 'bavaria'].includes(core.placeKey(city)) ? regions[1].id : null };
  }
  const country = params.get('country'), regionId = params.get('region'), query = core.placeKey(params.get('q') ?? '');
  const regionRows = country === 'DE' ? regions : country === 'GB' ? [{ id: 'GB:geonames:6269131', name: 'England', en: 'England', aliases: ['England'] }] : [];
  return {
    regions: regionRows.map(region => ({ id: region.id, name: locale === 'en' ? region.en : region.name, aliases: region.aliases })),
    cities: query.length < 2 ? [] : cities.filter(city => city.country === country && (!regionId || regionId === city.regionId) && city.aliases.some(alias => core.placeKey(alias).includes(query))).map(city => ({
      ...city, name: locale === 'en' ? city.en : city.name, region: regionRows.find(region => region.id === city.regionId)?.[locale === 'en' ? 'en' : 'name'] ?? '',
    })),
  };
}
function fixture({ value = ', , DE', selectedCityId = '', controlled = true, deferred = false, filtering = false, cityFirst = false, personal = false, lockedCountry } = {}) {
  const slots = [], timers = new Map(), changes = [], selections = [], requests = [], filterChanges=[];
  let cursor = 0, timerId = 0, dirty = true, tree, locale = 'de', queuedEffects = [];
  let props = { id: 'own-place', cityFirst, personal, lockedCountry, value, ...(controlled ? { selectedCityId } : {}), required: true };
  const same = (a, b) => a?.length === b.length && b.every((value, i) => Object.is(value, a[i]));
  const react = {
    useId: () => 'own-place-generated',
    useState: initial => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { value: typeof initial === 'function' ? initial() : initial };
      return [slots[index].value, value => { const next = typeof value === 'function' ? value(slots[index].value) : value; if (!Object.is(next, slots[index].value)) { slots[index].value = next; dirty = true; } }];
    },
    useRef: initial => { const index = cursor++; if (!(index in slots)) slots[index] = { current: initial }; return slots[index]; },
    useMemo: (run, deps) => { const index = cursor++; if (!slots[index] || !same(slots[index].deps, deps)) slots[index] = { deps, value: run() }; return slots[index].value; },
    useEffect: (run, deps) => {
      const index = cursor++, previous = slots[index];
      if (!previous || !same(previous.deps, deps)) { slots[index] = { deps, cleanup: previous?.cleanup }; queuedEffects.push(() => { previous?.cleanup?.(); slots[index].cleanup = run(); }); }
    },
  };
  const messages = Object.fromEntries(['de', 'en', 'es', 'it', 'cs', 'hu'].map(language => [language, JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))]));
  const deps = { react, 'next-intl': { useLocale: () => locale, useTranslations: namespace => createTranslator({ locale, messages: messages[locale], namespace }) }, '@/lib/places/core': core, '@/lib/places/countries': require('./places/countries.ts') };
  const mod = { exports: {} };
  const fetch = (url, options) => {
    const request = { url, options }; requests.push(request);
    if (deferred) return new Promise((resolve, reject) => { request.resolve = () => resolve({ ok: true, json: async () => responseFor(url) }); request.reject = reject; });
    return Promise.resolve({ ok: true, json: async () => responseFor(url) });
  };
  deps['@/lib/place-search-client'] = {
    readPlaceSearchCities,
    fetchPlaceSearch: (params, signal) => fetch('/api/places/discovery?' + params, {signal}).then(response => response.json()),
  };
  new Function('require', 'module', 'exports', 'fetch', 'setTimeout', 'clearTimeout', source)(name => deps[name] ?? require(name), mod, mod.exports, fetch, run => { const id = ++timerId; timers.set(id, run); return id; }, id => timers.delete(id));
  props.onChange = (raw, id) => { changes.push({ value: raw, id }); props = { ...props, value: raw, ...(controlled ? { selectedCityId: id ?? '' } : {}) }; dirty = true; };
  props.onSelection = id => selections.push(id);
  if(filtering)props.onFilterChange=(place,label)=>filterChanges.push({place,label});
  function render() {
    let cycles = 0;
    do {
      assert.ok(++cycles < 30, 'component should settle without an effect loop');
      cursor = 0; dirty = false; tree = mod.exports.default(props);
      const effects = queuedEffects; queuedEffects = []; effects.forEach(run => run());
    } while (dirty);
    return tree;
  }
  function walk(predicate, element) {
    if (!element || typeof element !== 'object') return [];
    if (Array.isArray(element)) return element.flatMap(child => walk(predicate, child));
    return [...(predicate(element) ? [element] : []), ...walk(predicate, element.props?.children)];
  }
  const all = predicate => walk(predicate, render());
  const city = () => all(node => node.props?.role === 'combobox')[0];
  const options = () => all(node => node.props?.role === 'option');
  const markup = () => renderToStaticMarkup(render());
  async function flush() { for (let i = 0; i < 8; i++) await Promise.resolve(); render(); }
  async function settle() {
    for (let i = 0; i < 8; i++) { render(); if (!timers.size) { await flush(); if (!timers.size) return; } const jobs = [...timers.values()]; timers.clear(); jobs.forEach(run => run()); await flush(); }
    assert.fail('component should finish bounded fetch effects');
  }
  function key(name, composing = false) {
    const event = { key: name, nativeEvent: { isComposing: composing }, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    city().props.onKeyDown(event); render(); return event;
  }
  render();
  return {
    render, all, city, options, markup, changes, selections, requests, settle, flush, key, filterChanges,
    get props() { return props; },
    input(value) { city().props.onChange({ target: { value } }); render(); },
    focus() { city().props.onFocus(); render(); },
    blur() { render().props.onBlur({ currentTarget: { contains: () => false }, relatedTarget: null }); render(); },
    changeLocale(value) { locale = value; dirty = true; render(); },
    async respond(index) { requests[index].resolve(); await flush(); },
    cleanup() { slots.forEach(slot => slot?.cleanup?.()); timers.clear(); },
  };
}

test('rendered city combobox selects an explicit ID, confirms it, closes suggestions and clears the ID on manual editing', async () => {
  const f = fixture();
  try {
    assert.match(f.markup(), /role="combobox"/); assert.match(f.markup(), /placeholder="Stadt oder Gemeinde suchen"/);
    f.input('Cologne'); await f.settle();
    assert.equal(f.city().props['aria-expanded'], true); assert.equal(f.options().length, 1);
    assert.match(f.markup(), /role="listbox"/);
    f.options()[0].props.onClick(); f.render();
    assert.equal(f.changes.at(-1).id, 'geonames:2886242'); assert.deepEqual(f.selections, ['geonames:2886242']);
    assert.equal(f.city().props['aria-expanded'], false); assert.equal(f.options().length, 0);
    assert.match(f.markup(), /Ausgewählter Ort: Köln/);
    await f.settle(); assert.equal(f.options().length, 0);
    f.input('Köl'); assert.equal(f.changes.at(-1).id, undefined); assert.equal(f.props.selectedCityId, '');
    assert.doesNotMatch(f.markup(), /Ausgewählter Ort:/);
    await f.settle(); assert.equal(f.options().length, 1); assert.equal(f.props.selectedCityId, '');
  } finally { f.cleanup(); }
});

test('an unresolved saved city offers confirmation before focus and after blur without choosing automatically', async () => {
  const f = fixture({ value: 'Berlin, , DE' });
  try {
    await f.settle();
    const confirmation = () => f.all(node => node.type === 'button' && String(node.props.children?.[1]?.props?.children).startsWith('Bestätigen:'));
    assert.equal(confirmation().length, 1);
    assert.match(f.markup(), /Ist das dein Ort\?/);
    assert.equal(f.props.selectedCityId, ''); assert.deepEqual(f.changes, []);
    f.focus(); assert.equal(confirmation().length, 0); assert.equal(f.options().length, 1);
    f.blur(); assert.equal(f.options().length, 1); assert.equal(confirmation().length, 0);
    assert.equal(f.props.selectedCityId, '');
    f.focus(); f.key('Tab'); assert.equal(confirmation().length, 1);
    confirmation()[0].props.onClick(); await f.settle();
    assert.equal(f.props.selectedCityId, 'geonames:2950159');
    assert.equal(f.props.value, 'Berlin, Berlin, DE');
    assert.equal(confirmation().length, 0); assert.match(f.markup(), /Ausgewählter Ort: Berlin/);
    f.blur(); assert.doesNotMatch(f.markup(), /Ist das dein Ort\?/);
  } finally { f.cleanup(); }
});

test('leaving a manual city with the pointer does not remove status text and move the following save button', async () => {
  const f = fixture({ value: ', , NZ' });
  try {
    f.input('Unknown village'); await f.settle();
    const before = f.markup(); assert.match(before, /Keine passenden Vorschläge/);
    f.blur(); assert.equal(f.markup(), before);
    assert.equal(f.props.selectedCityId, ''); assert.equal(f.city().props['aria-invalid'], undefined);
  } finally { f.cleanup(); }
});

test('persistent confirmation distinguishes homonyms by district and only confirms the clicked place', async () => {
  const f = fixture({ value: 'Ashford, England, GB' });
  try {
    await f.settle();
    const buttons = f.all(node => node.type === 'button');
    assert.equal(buttons.length, 2); assert.match(f.markup(), /Surrey/); assert.match(f.markup(), /Kent/);
    assert.equal(f.props.selectedCityId, '');
    buttons[1].props.onClick(); await f.settle();
    assert.equal(f.props.selectedCityId, 'geonames:2656955');
    assert.match(f.markup(), /Ausgewählter Ort: Ashford, Kent/);
  } finally { f.cleanup(); }
});

test('a new country or text invalidates pending confirmation even before a replacement response', async () => {
  const f = fixture({ value: 'Berlin, , DE', deferred: true });
  try {
    await f.settle(); await f.respond(0); assert.match(f.markup(), /Ist das dein Ort\?/);
    f.input('Hamburg'); f.blur(); assert.doesNotMatch(f.markup(), /Bestätigen: Berlin/);
    await f.settle();
    f.all(node => node.type === 'select')[0].props.onChange({ target: { value: 'GB' } }); f.render();
    await f.respond(1); assert.doesNotMatch(f.markup(), /Bestätigen: Hamburg/);
    assert.equal(f.props.selectedCityId, '');
  } finally { f.cleanup(); }
});

test('read-only filters and previously confirmed places never get a save-later prompt', async () => {
  for (const props of [{ value: 'Berlin, , DE', filtering: true }, { value: 'Berlin, Berlin, DE', selectedCityId: 'geonames:2950159' }]) {
    const f = fixture(props);
    try {
      await f.settle(); f.focus(); f.blur();
      assert.doesNotMatch(f.markup(), /Ist das dein Ort\?|später beim Bearbeiten/);
      assert.deepEqual(f.changes, []);
    } finally { f.cleanup(); }
  }
});

test('keyboard arrows highlight separate homonyms and Enter selects only the highlighted identity', async () => {
  const f = fixture({ value: ', , GB' });
  try {
    f.input('Ashford'); await f.settle(); assert.equal(f.options().length, 2);
    const down = f.key('ArrowDown'); assert.equal(down.prevented, true);
    assert.equal(f.city().props['aria-activedescendant'], f.options()[0].props.id);
    f.key('ArrowDown'); assert.equal(f.options()[1].props['aria-selected'], true);
    f.key('ArrowUp'); assert.equal(f.options()[0].props['aria-selected'], true);
    f.key('ArrowDown'); const enter = f.key('Enter'); assert.equal(enter.prevented, true);
    assert.equal(f.props.selectedCityId, 'geonames:2656955'); assert.equal(f.options().length, 0);
    assert.match(f.markup(), /Ausgewählter Ort: Ashford/);
  } finally { f.cleanup(); }
});

test('Enter selects a single visible suggestion, Escape only dismisses suggestions, and IME input is not submitted', async () => {
  const f = fixture();
  try {
    f.input('Cologne'); await f.settle(); const before = f.props.value;
    const escape = f.key('Escape'); assert.equal(escape.prevented, true); assert.equal(escape.stopped, true);
    assert.equal(f.options().length, 0); assert.equal(f.props.value, before); assert.equal(f.props.selectedCityId, '');
    assert.equal(f.key('Enter').prevented, false); assert.equal(f.props.selectedCityId, '');
    f.key('ArrowDown'); assert.equal(f.options().length, 1);
    f.key('Enter', true); assert.equal(f.props.selectedCityId, '');
    f.key('Enter'); assert.equal(f.props.selectedCityId, 'geonames:2886242');
    await f.settle(); f.key('ArrowDown');
    assert.equal(f.key('Tab').prevented, false); assert.equal(f.options().length, 0); assert.equal(f.props.selectedCityId, 'geonames:2886242');
  } finally { f.cleanup(); }
});

test('Bavaria typed as a city offers a region correction that retains the country and leaves city empty', async () => {
  const f = fixture();
  try {
    f.input('Bayern'); await f.settle(); assert.equal(f.city().props['aria-invalid'], true);
    assert.match(f.markup(), /Bayern ist eine Region/); assert.equal(f.props.selectedCityId, '');
    const button = f.all(node => node.type === 'button' && node.props.children === 'Als Region übernehmen')[0];
    assert.ok(button); button.props.onClick(); f.render(); await f.settle();
    assert.equal(f.props.value, ', Bayern, DE'); assert.equal(f.city().props.value, ''); assert.equal(f.props.selectedCityId, '');
    assert.equal(f.city().props['aria-invalid'], undefined); assert.doesNotMatch(f.markup(), /Bayern ist eine Region/);
  } finally { f.cleanup(); }
});

test('editing the optional region preserves the typed city but clears a previous selected identity', async () => {
  for (const selected of [false, true]) {
    const f = fixture({value: 'Köln, Nordrhein-Westfalen, DE', selectedCityId: selected ? 'geonames:2886242' : ''});
    try {
      await f.settle();
      const region = () => f.all(node => node.props?.id === 'own-place-region')[0];
      region().props.onChange({target: {value: 'Bayern'}}); f.render(); await f.settle();
      assert.equal(f.city().props.value, 'Köln', 'Changing region must not silently erase the city');
      assert.equal(f.props.value, 'Köln, Bayern, DE');
      assert.equal(f.props.selectedCityId, '', 'Conflicting edits must not retain a verified city ID');
      assert.equal(f.changes.at(-1).id, undefined);
      region().props.onChange({target: {value: ''}}); f.render(); await f.settle();
      assert.equal(f.city().props.value, 'Köln');
      f.focus(); f.key('Enter');
      assert.equal(f.props.selectedCityId, 'geonames:2886242', 'An explicit suggestion can confirm the correct region again');
    } finally { f.cleanup(); }
  }
});

test('city states Berlin and Hamburg remain selectable cities, including with a conflicting selected region', async () => {
  for (const name of ['Berlin', 'Hamburg']) {
    const f = fixture();
    try {
      f.input(name); await f.settle(); assert.equal(f.city().props['aria-invalid'], undefined);
      assert.equal(f.options().length, 1); assert.doesNotMatch(f.markup(), /Als Region übernehmen/);
      f.key('Enter'); assert.equal(f.props.selectedCityId, name === 'Berlin' ? 'geonames:2950159' : 'geonames:2911298');
    } finally { f.cleanup(); }
    const conflicting = fixture({ value: ', Bayern, DE' });
    try { await conflicting.settle(); conflicting.input(name); await conflicting.settle(); assert.equal(conflicting.city().props['aria-invalid'], undefined); assert.doesNotMatch(conflicting.markup(), /Als Region übernehmen/); }
    finally { conflicting.cleanup(); }
  }
});

test('unknown international places remain manual and pending without generating a selected identity', async () => {
  const f = fixture({ value: ', , NZ' });
  try {
    f.input('Small village outside the catalogue'); await f.settle();
    assert.equal(f.options().length, 0); assert.equal(f.props.selectedCityId, ''); assert.equal(f.city().props['aria-invalid'], undefined);
    assert.match(f.markup(), /Keine passenden Vorschläge/); assert.match(f.markup(), /Bis zur Bestätigung/);
    assert.equal(f.key('Enter').prevented, false); assert.equal(f.changes.at(-1).id, undefined);
  } finally { f.cleanup(); }
});

test('a saved selection remains confirmed and localized across language changes without emitting a new value', async () => {
  const f = fixture({ value: 'Köln, Nordrhein-Westfalen, DE', selectedCityId: 'geonames:2886242' });
  try {
    await f.settle(); assert.equal(f.options().length, 0); assert.match(f.markup(), /Ausgewählter Ort: Köln/);
    const original = f.props.value; f.changeLocale('en'); await f.settle();
    assert.equal(f.city().props.value, 'Cologne'); assert.match(f.markup(), /Selected place: Cologne/);
    assert.equal(f.props.value, original); assert.equal(f.props.selectedCityId, 'geonames:2886242'); assert.deepEqual(f.changes, []);
  } finally { f.cleanup(); }
});

test('an older-language fetch response cannot replace the current localized selected place', async () => {
  const f = fixture({ value: 'Cologne, , DE', selectedCityId: 'geonames:2886242', deferred: true });
  try {
    await f.settle(); assert.equal(f.requests.length, 1);
    f.changeLocale('en'); await f.settle(); assert.equal(f.requests.length, 2); assert.equal(f.requests[0].options.signal.aborted, true);
    await f.respond(1); assert.equal(f.city().props.value, 'Cologne');
    await f.respond(0); assert.equal(f.city().props.value, 'Cologne'); assert.match(f.markup(), /Selected place: Cologne/); assert.deepEqual(f.changes, []);
  } finally { f.cleanup(); }
});

test('callers without the optional selection prop still retain their explicit clicked choice', async () => {
  const f = fixture({ controlled: false });
  try { f.input('Cologne'); await f.settle(); f.key('Enter'); await f.settle(); assert.match(f.markup(), /Ausgewählter Ort: Köln/); assert.equal(f.options().length, 0); }
  finally { f.cleanup(); }
});

test('a failed suggestion request preserves manual input and never claims an explicit selection', async () => {
  const f = fixture({ deferred: true });
  try {
    f.input('Unlisted village'); await f.settle();
    f.requests[0].reject(Error('own fixture network failure')); await f.flush();
    assert.equal(f.city().props.value, 'Unlisted village'); assert.equal(f.props.selectedCityId, '');
    assert.match(f.markup(), /Vorschläge derzeit nicht verfügbar/); assert.doesNotMatch(f.markup(), /Ausgewählter Ort:/);
    f.input('Another village'); assert.equal(f.changes.at(-1).id, undefined);
  } finally { f.cleanup(); }
});


test('optional filter callback emits only explicit catalogue IDs and clears stale city on partial text and country changes',async()=>{
 const f=fixture({filtering:true});try{
  f.input('Cologne');await f.settle();f.options()[0].props.onClick();f.render();
  assert.deepEqual(f.filterChanges.at(-1),{place:{country:'DE',region:'DE:geonames:2861876',city:'geonames:2886242'},label:'Köln, Nordrhein-Westfalen, DE'});
  f.input('Köl');assert.equal(f.filterChanges.at(-1).place.city,'');assert.equal(f.filterChanges.at(-1).place.country,'DE');
  const country=f.all(node=>node.type==='select')[0];country.props.onChange({target:{value:'GB'}});f.render();
  assert.deepEqual(f.filterChanges.at(-1).place,{country:'GB',region:'',city:''});
 }finally{f.cleanup()}
});
test('optional filter callback resolves an explicit region and never promotes a manually typed unknown label',async()=>{
 const f=fixture({filtering:true});try{
  f.input('Bayern');await f.settle();const button=f.all(node=>node.type==='button'&&node.props.children==='Als Region übernehmen')[0];button.props.onClick();f.render();
  assert.deepEqual(f.filterChanges.at(-1).place,{country:'DE',region:'DE:geonames:2951839',city:''});
  const region=f.all(node=>node.type==='input'&&node.props.id==='own-place-region')[0];region.props.onChange({target:{value:'Invented region'}});f.render();
  assert.deepEqual(f.filterChanges.at(-1).place,{country:'DE',region:'',city:''});
 }finally{f.cleanup()}
});


test('marketplace opens city first and fills the correct country only after a catalogue selection', async () => {
  const f = fixture({ cityFirst: true, value: '' });
  try {
    const country = () => f.all(node => node.type === 'select')[0];
    assert.ok(f.markup().indexOf('role="combobox"') < f.markup().indexOf('<select'));
    f.input('I'); await f.settle(); assert.equal(f.requests.length, 0);
    f.input('istanbul'); await f.settle();
    assert.equal(f.options().length, 1);
    assert.equal(f.options()[0].props.children, 'Istanbul, Türkei');
    assert.equal(country().props.value, '');
    assert.equal(f.props.selectedCityId, '');
    assert.equal(f.key('Enter').prevented, true);
    assert.equal(f.props.value, 'Istanbul, Istanbul, TR');
    assert.equal(country().props.value, 'TR');
    assert.equal(f.props.selectedCityId, 'geonames:745044');
    const stored = cityWriteFields(f.props.value, f.props.selectedCityId);
    assert.equal(stored.place_status, 'verified');
    assert.equal(stored.place_country_code, 'TR');
    f.input('New '); assert.equal(f.city().props.value, 'New ');
    assert.equal(country().props.value, '');
    assert.equal(f.props.selectedCityId, '');
    f.input('New York'); await f.settle();
    assert.match(f.options()[0].props.children, /Vereinigte Staaten/);
    f.options()[0].props.onClick(); f.render();
    assert.equal(country().props.value, 'US');
  } finally { f.cleanup(); }
});

test('worldwide homonyms show their country and keyboard navigation chooses the intended one', async () => {
  const f = fixture({ cityFirst: true, value: '' });
  try {
    f.input('London'); await f.settle();
    const labels = f.options().map(node => node.props.children);
    assert.ok(labels.some(label => label.includes('Kanada')));
    const index = labels.findIndex(label => label.includes('Vereinigtes Königreich'));
    assert.ok(index >= 0);
    assert.equal(f.key('Enter').prevented, false);
    for (let i = 0; i <= index; i++) f.key('ArrowDown');
    assert.equal(f.key('Enter').prevented, true);
    assert.equal(f.props.value, 'London, England, GB');
    assert.equal(f.props.selectedCityId, 'geonames:2643743');
  } finally { f.cleanup(); }
});

test('a manual country and small town survive without a catalogue result or an invented city ID', async () => {
  const f = fixture({ cityFirst: true, value: '' });
  try {
    f.input('Kleinbeispieldorf'); await f.settle();
    assert.equal(f.options().length, 0);
    f.all(node => node.type === 'select')[0].props.onChange({ target: { value: 'DE' } });
    await f.settle(); assert.equal(f.props.value, 'Kleinbeispieldorf, , DE');
    assert.equal(f.props.selectedCityId, '');
    f.input('Berlin'); await f.settle();
    assert.match(f.options()[0].props.children, /Deutschland/);
    f.key('Enter'); assert.equal(f.props.selectedCityId, 'geonames:2950159');
    f.input('Kleinbeispieldorf');
    assert.equal(f.props.value, 'Kleinbeispieldorf, , DE');
    assert.equal(f.props.selectedCityId, '');
  } finally { f.cleanup(); }
});

test('a late worldwide response cannot restore an old choice after editing a saved marketplace city', async () => {
  const f = fixture({cityFirst: true, value: 'Istanbul, Istanbul, TR', selectedCityId: 'geonames:745044', deferred: true});
  try {
    f.input('London'); await f.settle();
    assert.equal(f.props.selectedCityId, '');
    assert.equal(f.all(node => node.type === 'select')[0].props.value, '');
    f.input('Brest'); await f.settle();
    assert.equal(f.requests[0].options.signal.aborted, true);
    await f.respond(1); await f.respond(0);
    assert.match(f.options()[0].props.children, /Brest/);
    assert.equal(f.props.selectedCityId, '');
  } finally { f.cleanup(); }
});

test('country-first, personal, locked-country and filter fields keep their original mode', async () => {
  for (const props of [{}, {cityFirst: true, personal: true}, {cityFirst: true, filtering: true}]) {
    const f = fixture({value: '', ...props});
    try { await f.settle(); assert.equal(f.city(), undefined); assert.equal(f.requests.length, 0); }
    finally { f.cleanup(); }
  }
  const locked = fixture({cityFirst: true, lockedCountry: 'DE'});
  try {
    assert.equal(locked.all(node => node.type === 'select')[0].props.disabled, true);
    locked.input('Berlin'); await locked.settle();
    assert.equal(locked.options().length, 1);
    assert.equal(locked.requests.some(request => request.url.includes('discovery')), false);
  } finally { locked.cleanup(); }
});

test('editing a suggested region does not turn an automatic country into a manual restriction', async () => {
  const f = fixture({ cityFirst: true, value: 'Berlin, Berlin, DE', selectedCityId: 'geonames:2950159' });
  try {
    await f.settle();
    f.all(node => node.props?.id === 'own-place-region')[0].props.onChange({target: {value: 'Brandenburg'}});
    f.render(); assert.equal(f.props.selectedCityId, '');
    assert.equal(f.props.value, 'Berlin, Brandenburg, DE');
    f.input('Istanbul');
    assert.equal(f.all(node => node.type === 'select')[0].props.value, '');
    await f.settle(); assert.equal(f.options()[0].props.children, 'Istanbul, Türkei');
  } finally { f.cleanup(); }
});
