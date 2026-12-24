import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {intlClientFor} from './i18n-test-fixture.mjs';

function compile(file) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  return ts.transpileModule(source, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  }}).outputText;
}

function load(code, mocks = {}, globals = {}) {
  const exports = {};
  runInNewContext(code, {
    exports,
    require(id) {
      if (id === 'react/jsx-runtime') return jsx;
      assert.ok(Object.hasOwn(mocks, id), `Unexpected dependency: ${id}`);
      return mocks[id];
    },
    process: {env: {CONTENT_TRANSLATION_ENABLED: 'true'}},
    fetch: () => assert.fail('Unexpected network access'),
    ...globals,
  });
  return exports;
}

const display = load(compile('../components/ContentTranslation.tsx'));
const locales = load(compile('./i18n/locales.ts'));
const content = load(compile('./content-translation.ts'), {
  '@/lib/i18n/locales': locales,
  '@/lib/news-translation': load(compile('./news-translation.ts')),
});

for (const kind of content.TRANSLATION_KINDS) test(`${kind}: show only supplied text with no client or translation metadata`, () => {
  const source = 'Drehort <studio> · São Paulo & Praha\n第二行';
  const ref = {kind, id: 'id', field: 'description'};
  const tree = display.TranslatedText({...ref, children: source, onStatusChange: () => assert.fail('Unexpected status change')});
  assert.equal(tree.props.children, source);
  assert.equal(tree.props['data-content-kind'], kind);
  assert.equal(tree.props['data-content-field'], ref.field);
  assert.doesNotMatch(renderToStaticMarkup(tree), /data-machine-translated| lang=| title=/);
  for (const value of [source, 'Revised original', '', null, undefined]) {
    const result = display.useTranslatedContent({...ref, source: value, active: true});
    assert.equal(result.text, value);
    assert.equal(result.translated, false);
    assert.equal(result.locale, undefined);
  }
});

test('company descriptions preserve custom block rendering and CSS', () => {
  const tree = display.TranslatedText({kind: 'company', field: 'description', id: 'id',
    children: 'Original\nSecond line', className: 'description', renderBlock: text => jsx.jsx('p', {children: text})});
  assert.equal(tree.type, 'div');
  assert.equal(tree.props.className, 'description');
  assert.equal(tree.props.children.props.children, 'Original\nSecond line');
});

test('web, smart search and native notice and retry slots stay empty', () => {
  assert.equal(display.ContentTranslationNotice(), null);
  assert.equal(display.ContentTranslationNotice({hideAutomaticNotice: true}), null);
  assert.equal(display.ContentTranslationNotice({hideStatusText: true}), null);
  assert.equal(display.ContentTranslationActions({unavailable: true}), null);
  assert.equal(display.ContentTranslationActions({unavailable: false}), null);
});

const switcher = compile('../components/LanguageSwitcher.tsx');
for (const locale of locales.SUPPORTED_LOCALES) test(`${locale}: the language menu only changes the interface locale`, async () => {
  const actions = [], document = {cookie: 'cg_content_original=0'};
  const {default: LanguageSwitcher} = load(switcher, {
    react: {
      useId: () => 'menu', useRef: current => ({current}), useState: () => [true, () => {}],
      useEffect: () => {}, useTransition: () => [false, fn => fn()],
    },
    'lucide-react': {Check: 'check', Globe2: 'globe'},
    'next/navigation': {useRouter: () => ({refresh: () => actions.push('refresh')})},
    'next-intl': intlClientFor(locale),
    '@/lib/i18n/locales': locales,
  }, {document, fetch: async (url, init) => actions.push([url, JSON.parse(init.body)])});
  const menu = LanguageSwitcher({header: true}).props.children[1];
  const choices = menu.props.children;
  assert.equal(choices.length, locales.SUPPORTED_LOCALES.length);
  assert.ok(choices.every(choice => choice.type === 'button'));
  assert.equal(choices.find(choice => choice.props['aria-current']).key, locale);
  const target = locale === 'de' ? 'en' : 'de';
  choices.find(choice => choice.key === target).props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(actions, ['refresh', ['/api/locale', {locale: target, persistOnly: true}]]);
  assert.ok(document.cookie.startsWith(`cg_locale=${target};`));
});

test('the root layout ignores translation preferences and privacy text describes original content', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  const privacy = readFileSync(new URL('../app/datenschutz/page.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(layout, /ContentTranslationProvider|cg_content_original|CONTENT_TRANSLATION_ENABLED/);
  assert.doesNotMatch(privacy, /contentTranslationDisclosure|newsRegionTranslationDisclosure|CONTENT_TRANSLATION_ENABLED/);
  assert.match(privacy, /t\("newsRegionDisclosure"\)/);
});
