import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as jsx from 'react/jsx-runtime';
import ts from 'typescript';
import {intlClientFor, translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {ORGANIZATION_TOPICS} from './organization-taxonomy.ts';

const code = ts.transpileModule(readFileSync(new URL('../components/organizations/HomeNewsRegion.tsx', import.meta.url), 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
}).outputText;

function fixture(locale = 'de') {
  const writes = [], state = {error: false, pending: false, save: true, refreshes: 0};
  const mocks = {
    'react/jsx-runtime': jsx,
    react: {
      useState: () => [state.error, value => { state.error = value; }],
      useTransition: () => [state.pending, run => run()],
    },
    'next/navigation': {useRouter: () => ({refresh: () => state.refreshes++})},
    'next-intl': intlClientFor(locale),
    'lucide-react': {SlidersHorizontal: 'icon'},
    '@/lib/news-region': {rememberNewsCountry: () => assert.fail('topic must preserve country')},
    '@/lib/news-topic': {rememberNewsTopic: (...args) => { writes.push(args); return state.save; }},
    '@/components/BrowseSelect': {default: 'select'},
    './NewsCountrySelect': {default: 'country'},
    './HomeOrganizations.module.css': {default: {}},
    './NewsEditorial.module.css': {default: {}},
  };
  const module = {exports: {}};
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(Object.hasOwn(mocks, name), name);
    return mocks[name];
  }, module, module.exports);
  const render = (selection = 'all') => {
    const tree = module.exports.default({
      region: {selection: 'JP', country: 'JP', cookieName: 'cg_news_country_0123456789abcdef'},
      codes: ['JP'], topic: {selection, cookieName: 'cg_news_topic_0123456789abcdef'}, topics: ORGANIZATION_TOPICS,
    });
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(tree);
    const group = nodes.find(node => node.props['data-news-topics']);
    return {buttons: group.props.children, select: nodes.find(n => n.type === 'select').props,
      alert: nodes.find(n => n.props.role === 'alert'), country: nodes.find(n => n.type === 'country').props};
  };
  return {render, state, writes};
}

for (const locale of SUPPORTED_LOCALES) test(`home topic buttons filter in place and match the selector in ${locale}`, () => {
  const f = fixture(locale), t = translatorFor(locale, 'Organizations');
  const {buttons} = f.render('technology');
  assert.deepEqual(f.writes, []);
  assert.deepEqual(buttons.map(b => b.props.children), [translatorFor(locale,'HomeNews')('now'), ...ORGANIZATION_TOPICS.map(key => t(`topic.${key}`))]);
  assert.ok(buttons.every(b => b.type === 'button' && b.props.type === 'button' && !b.props.href));
  assert.deepEqual(buttons.filter(b => b.props['aria-pressed']).map(b => b.props.children), [t('topic.technology')]);
  buttons[1].props.onClick();
  const changed = f.render('education');
  assert.equal(changed.select.value, 'education');
  assert.equal(changed.country.value, 'JP');
  assert.equal(changed.buttons[1].props['aria-pressed'], true);
  changed.buttons[0].props.onClick();
  assert.deepEqual(f.writes, [['cg_news_topic_0123456789abcdef', 'education'], ['cg_news_topic_0123456789abcdef', 'all']]);
  assert.equal(f.state.refreshes, 2);
});

test('blocked topic preference keeps the current preview and permits retry, pending disables all controls', () => {
  const f = fixture();
  f.state.save = false;
  f.render().buttons[1].props.onClick();
  assert.equal(f.render().alert.props.children, translatorFor('de', 'NewsRegion')('saveError'));
  assert.equal(f.state.refreshes, 0);
  f.state.save = true;
  f.render().buttons[1].props.onClick();
  assert.equal(f.state.refreshes, 1);
  f.state.pending = true;
  const refreshed = f.render('education');
  assert.equal(refreshed.alert, undefined);
  assert.ok([...refreshed.buttons.map(b => b.props), refreshed.select, refreshed.country].every(control => control.disabled));
});

test('a saved country stays identifiable without reintroducing it into the website menu', () => {
  const source = ts.transpileModule(readFileSync(new URL('../components/organizations/NewsCountrySelect.tsx', import.meta.url), 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
  }).outputText;
  const mocks = {
    'react/jsx-runtime': jsx,
    'next-intl': intlClientFor('de'),
    '@/components/BrowseSelect': {default: 'select'},
    'lucide-react': {Globe2: 'globe'},
    '@/lib/places/core': {UNASSIGNED_COUNTRY: 'unassigned', countryName: code => new Intl.DisplayNames(['de'], {type:'region'}).of(code)},
  };
  const module = {exports: {}};
  new Function('require', 'module', 'exports', source)(name => mocks[name], module, module.exports);
  const picker = module.exports.default({value:'AL', country:'AL', codes:['DE', 'unassigned', 'DE']});
  assert.equal(picker.props.unavailableLabel, 'Albanien');
  assert.deepEqual(picker.props.options.map(option => option.value), ['unassigned','auto','all','DE']);
  const empty = module.exports.default({value:'unassigned', country:'unassigned', codes:[]});
  assert.deepEqual(empty.props.options.map(option => option.value), ['auto','all']);
  assert.equal(empty.props.unavailableLabel, translatorFor('de','NewsRegion')('unassignedCountry'));
});
