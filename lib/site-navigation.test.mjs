import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import * as navigation from './site-navigation.ts';
import * as nativeNavigation from './native-app-navigation.ts';
import * as nativeSharedShell from './native-workspace-shared-shell.ts';
import * as nativeCommunityNavigation from './native-community-navigation.ts';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import {
  PRIMARY_NAV_ITEMS,
  MOBILE_NAV_ITEMS,
  BROWSE_NAV_ITEMS,
  UPCOMING_NAV_ITEMS,
  ACCOUNT_NAV_ITEMS,
  activeNavigationId,
  activeMobileNavigationId,
  hideMobileNavigation,
} from './site-navigation.ts';

const require = createRequire(import.meta.url);
const locales = SUPPORTED_LOCALES;

// Real components, catalogues and handlers with controlled hooks; browser layout is verified separately.
function componentFixture(filename, {path = '/creators', locale = 'de', menuOpen = false, chatOpen = false, unread = 0, signedIn = true, adminUserId = null, nativeMode = false} = {}) {
  let opened = 0, closed = 0;
  const effects = [];
  let userId = signedIn ? 'fixture-navigation-owner' : null;
  let refCursor = 0;
  const refs = [];
  const icon = () => React.createElement('svg', {'aria-hidden': true});
  const hookMocks = {
    ...React,
    useState: initial => [typeof initial === 'boolean' ? chatOpen : typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: callback => effects.push(callback), useLayoutEffect() {},
    useCallback: callback => callback,
    useContext: () => adminUserId,
    useId: () => 'fixture-navigation-title',
    useRef(initial) {
      const index = refCursor++;
      if (!(index in refs)) refs[index] = {current: initial};
      return refs[index];
    },
    useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  };
  const mocks = {
    react: hookMocks,
    'next/link': {default: ({children, prefetch, ...props}) => {void prefetch; return React.createElement('a', props, children);}},
    'next/navigation': {useRouter: () => ({push() {}}), usePathname: () => path.split('?')[0], useSearchParams: () => new URL(path, 'https://fixture.invalid').searchParams},
    'next-intl': {useLocale: () => locale, useTranslations: namespace => translatorFor(locale, namespace)},
    '@clerk/nextjs': {useAuth: () => ({userId, isSignedIn: signedIn, isLoaded: true})},
    '@/lib/public-session': {useAuth: () => ({userId, isSignedIn: signedIn, isLoaded: true})},
    '@/contexts/FormDraftContext': {useFormNavigation: () => ({leave: action => action()})},
    '@/lib/native-header-utility': { useNativeHeaderUtility() {}, useNativeHeaderAction() {}, announceNativeHeaderAction: () => true, dismissNativeHeaderUtility() {} },
    '@/lib/site-navigation': navigation,
    '@/lib/use-native-simple-app': {useNativeSimpleApp:()=>false, useNativeFilmjournal:()=>false},
    '@/lib/use-native-app-appearance': {useNativeAppAppearance: () => nativeMode},
    '@/lib/native-app-navigation': nativeNavigation,
    '@/lib/native-workspace-shared-shell': nativeSharedShell,
    '@/lib/native-community-navigation': nativeCommunityNavigation,
    '@/components/app/NativeAppBottomNav': {default: () => null},
    '@/components/app/NativeAppBottomNav.module.css': {default: {}},
    '@/components/LanguageSwitcher': {default: () => null},
    '@/components/GenieMark': {default: () => React.createElement('svg', {'aria-hidden': true})},
    '@/components/NavigationIcon': {default: icon, NavigationIcon: icon},
    '@/lib/server-admin-context': {ServerAdminContext: React.createContext(null)},
    '@/lib/form-navigation-events': {BEFORE_FORM_NAVIGATION_EVENT: 'cinegenius:before-form-navigation'},
    '@/contexts/SiteNavigationContext': {useSiteNavigation: () => ({menuOpen, setMenuBottomTarget() {}, openMenu() {opened += 1;}, closeMenu() {closed += 1;}})},
    '@/lib/unread-count-store': {subscribeToUnreadCount: () => () => {}, getUnreadCountSnapshot: account => account === userId && userId ? unread : 0, getUnreadCountServerSnapshot: () => 0},
  };
  const nativeStyles = new Proxy({}, {get: (_target, key) => String(key)});
  const nativeCode = ts.transpileModule(readFileSync(new URL('../components/app/NativeAppBottomNav.tsx', import.meta.url), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const nativeModule={exports:{}};
  new Function('require','module','exports',nativeCode)(name=>{
    const value=name==='./NativeAppBottomNav.module.css'?{default:nativeStyles}:mocks[name]??require(name);
    return 'default' in value?{__esModule:true,...value}:value;
  },nativeModule,nativeModule.exports);
  mocks['@/components/app/NativeAppBottomNav']={default:nativeModule.exports.default};
  const source = ts.transpileModule(readFileSync(new URL(`../components/${filename}.tsx`, import.meta.url), 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true},
  }).outputText;
  const mod = {exports: {}};
  new Function('require', 'module', 'exports', source)(name => {
    const value = mocks[name] ?? require(name);
    return 'default' in value ? {__esModule: true, ...value} : value;
  }, mod, mod.exports);
  let tree, html;
  function render() {
    refCursor = 0;
    effects.length = 0;
    tree = mod.exports.default();
    if (tree?.type === React.Suspense && typeof tree.props.children?.type === 'function') {
      tree = tree.props.children.type(tree.props.children.props);
    }
    if(tree?.type === nativeModule.exports.default) tree=tree.type(tree.props);
    html = renderToStaticMarkup(tree);
  }
  render();
  return {
    effects,
    get tree() {return tree;}, get html() {return html;},
    get opened() {return opened;}, get closed() {return closed;},
    rerender(next) {
      if ('path' in next) path = next.path;
      if ('nativeMode' in next) nativeMode = next.nativeMode;
      if ('userId' in next) {userId = next.userId; signedIn = !!userId;}
      render();
    },
  };
}

function nodes(value, predicate, found = []) {
  if (Array.isArray(value)) value.forEach(child => nodes(child, predicate, found));
  else if (value && typeof value === 'object' && value.props) {
    if (predicate(value)) found.push(value);
    nodes(value.props.children, predicate, found);
  }
  return found;
}

function nodeText(value) {
  if (Array.isArray(value)) return value.map(nodeText).join('');
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  return typeof value === 'object' ? nodeText(value.props?.children) : String(value);
}

test('header keeps Crew direct and the three approved groups', () => {
  assert.deepEqual(PRIMARY_NAV_ITEMS.map(({id, kind, href}) => [id, kind, href ?? null]), [
    ['crew', 'link', '/creators'], ['production', 'menu', null], ['education', 'menu', null], ['explore', 'menu', null],
  ]);
  assert.deepEqual(navigation.NAVIGATION_GROUPS.map(group => group.items.map(item => item.href)), [
    ['/locations', '/props', '/companies'], ['/jobs', '/schools'], ['/news', '/spotlight', '/projects', '/organizations', '/apps'],
  ]);
  const destinations = ['/creators', ...navigation.NAVIGATION_GROUPS.flatMap(group => group.items.map(item => item.href))];
  assert.equal(new Set(destinations).size, destinations.length);
  assert.deepEqual(destinations.sort(), BROWSE_NAV_ITEMS.filter(item => item.id !== 'home').map(item => item.href).sort());
});

test('wide web navigation exposes all compact destinations once across the links and More', () => {
  const links = navigation.WIDE_HEADER_LINKS.map(item => item.href);
  const more = navigation.WIDE_HEADER_MORE.items.map(item => item.href);
  assert.deepEqual(links, ['/creators','/companies','/locations','/props','/jobs','/schools','/news']);
  assert.deepEqual(more, ['/spotlight','/projects','/organizations','/apps']);
  const grouped = ['/creators', ...navigation.NAVIGATION_GROUPS.flatMap(group => group.items.map(item => item.href))];
  assert.deepEqual([...links, ...more].sort(), grouped.sort());
  for (const locale of SUPPORTED_LOCALES) {
    const t = translatorFor(locale, 'nav');
    assert.ok(t('schoolsShort') && t('schoolsShort') !== 'nav.schoolsShort', locale);
  }
});

test('header fits whole groups or uses the accessible all-areas fallback', () => {
  assert.equal(navigation.headerGroupsFit(502, 500), true);
  for (const [available, required] of [[501.9, 500], [0, 500], [500, 0], [Infinity, 500], [500, NaN]]) {
    assert.equal(navigation.headerGroupsFit(available, required), false);
  }
});

test('area search ignores case, accents and extra spaces and matches across translated labels', () => {
  for (const [query, labels, expected] of [
    ['  AKADEM  ', ['Schulen & Akademien'], true], ['etudes', ['Études'], true],
    ['FILM schule', ['Filmschulen & Akademien'], true], ['produktion', ['Locations', 'Für deine Produktion'], true],
    ['missing', ['Schulen & Akademien'], false], ['', ['Crew'], true],
  ]) assert.equal(navigation.navigationSearchMatches(query, ...labels), expected, query);
});

test('the all-areas menu retains every destination exactly once at any breakpoint', () => {
  const fixture = componentFixture('SiteNavigationMenu');
  const links = nodes(fixture.tree, node => typeof node.props.href === 'string');
  for (const item of BROWSE_NAV_ITEMS) assert.equal(links.filter(link => link.props.href === item.href).length, 1, item.href);
});

test('mobile navigation keeps five browse links with messages and account moved to the header', () => {
  assert.deepEqual(MOBILE_NAV_ITEMS.map(({id, href}) => [id, href]), [
    ['crew', '/creators'], ['marketplace', '/props'], ['news', '/news'], ['locations', '/locations'], ['companies', '/companies'],
  ]);
  assert.notDeepEqual(MOBILE_NAV_ITEMS.map(item => item.href), PRIMARY_NAV_ITEMS.filter(item => item.kind === 'link').map(item => item.href));
  assert.equal(new Set(MOBILE_NAV_ITEMS.map(item => item.id)).size, 5);
  assert.ok(MOBILE_NAV_ITEMS.every(item => !['more', 'messages', 'account'].includes(item.id)));
  assert.ok(MOBILE_NAV_ITEMS.length * 44 <= 320, 'five adjacent 44px touch areas fit at the supported 320px minimum');
});

test('shared public and account catalogues preserve all existing destinations', () => {
  const browse = new Set(BROWSE_NAV_ITEMS.map(item => item.href));
  for (const href of ['/', '/creators', '/locations', '/props', '/jobs', '/companies', '/projects', '/news', '/spotlight', '/organizations', '/apps']) {
    assert.ok(browse.has(href), href);
  }
  assert.deepEqual(ACCOUNT_NAV_ITEMS.map(item => [item.id, item.href]), [
    ['overview', '/dashboard'], ['public-profile', '/profile'], ['settings', '/dashboard?tab=settings'],
  ], 'the portrait menu has exactly three destinations; sign-out remains an action');
  const personal = [...navigation.PERSONAL_CONTENT_ITEMS, ...navigation.PERSONAL_ACTIVITY_ITEMS];
  assert.deepEqual(personal.map(item => item.href), [
    '/profile', '/dashboard?tab=listings', '/dashboard?tab=bookings', '/company-dashboard', '/schools/manage', '/apps/manage',
    '/messages', '/messages?view=friends', '/messages?view=friends&homies=1', '/favorites',
  ], 'management remains reachable through the two compact personal-area groups');
  for (const items of [BROWSE_NAV_ITEMS, ACCOUNT_NAV_ITEMS, personal]) {
    assert.equal(new Set(items.map(item => item.href)).size, items.length, 'each menu section has unique destinations');
    assert.ok(items.every(item => item.href.startsWith('/')), 'menu destinations stay on the current host');
  }
});

test('primary selection follows complete route boundaries across public and personal pages', () => {
  for (const [path, expected] of [
    ['/creators', 'crew'], ['/creators/example', 'crew'],
    ['/props', 'marketplace'], ['/props/example', 'marketplace'],
    ['/messages', 'messages'], ['/news', 'news'], ['/news/example', 'news'],
    ['/tools', 'more'], ['/tools/room-scan', 'more'], ['/tools-other', 'more'],
    ['/locations', 'locations'], ['/locations/example', 'locations'], ['/dashboard', 'account'], ['/profile', 'account'],
    ['/jobs', 'jobs'], ['/jobs/example', 'jobs'],
    ['/projects', 'more'], ['/companies', 'companies'], ['/companies/example', 'companies'],
    ['/creatorship', 'more'], ['/locations-other', 'more'], ['/messages-archive', 'more'],
  ]) {
    assert.equal(activeNavigationId(path), expected, path);
  }
});

test('mobile selection retains its direct destinations and does not mislabel Jobs as another bottom tab', () => {
  assert.equal(activeMobileNavigationId('/tools'), 'more');
  assert.equal(activeMobileNavigationId('/tools/room-scan'), 'more');
  assert.equal(activeMobileNavigationId('/tools-other'), 'more');
  for (const [path, expected] of [['/locations', 'locations'], ['/locations/example', 'locations'], ['/companies', 'companies'], ['/companies/example', 'companies']]) {
    assert.equal(activeMobileNavigationId(path), expected, path);
    assert.equal(activeNavigationId(path), expected, path);
  }
  for (const path of ['/creators', '/props', '/messages', '/news', '/dashboard', '/projects', '/locations-other', '/companies-other']) {
    assert.equal(activeMobileNavigationId(path), activeNavigationId(path), path);
  }
  for (const path of ['/jobs', '/jobs/example']) {
    assert.equal(activeMobileNavigationId(path), 'more', path);
    assert.ok(!MOBILE_NAV_ITEMS.some(item => item.id === activeMobileNavigationId(path)), 'Jobs does not highlight an unrelated bottom destination');
  }
});

test('only direct authentication, guided setup and an open chat hide the mobile bar', () => {
  for (const path of ['/sign-in', '/sign-in/verify', '/sign-up', '/sign-up/verify', '/profile-setup']) {
    assert.equal(hideMobileNavigation(path, false), true, path);
  }
  assert.equal(hideMobileNavigation('/messages', false), false);
  assert.equal(hideMobileNavigation('/messages', true), true);
  for (const path of ['/', '/creators', '/locations', '/projects', '/dashboard', '/profile', '/notifications', '/sign-in-help']) {
    assert.equal(hideMobileNavigation(path, true), false, path);
  }
});

for (const locale of locales) {
  test(`${locale}: dynamic navigation model labels resolve through the real catalog`, () => {
    const translate = translatorFor(locale, 'nav');
    for (const {key} of [...PRIMARY_NAV_ITEMS, ...MOBILE_NAV_ITEMS, ...BROWSE_NAV_ITEMS, ...UPCOMING_NAV_ITEMS, ...ACCOUNT_NAV_ITEMS, ...navigation.PERSONAL_CONTENT_ITEMS, ...navigation.PERSONAL_ACTIVITY_ITEMS]) {
      const label = translate(key);
      assert.ok(label.trim(), key);
      assert.notEqual(label, `nav.${key}`, key);
    }
    for (const key of ['allAreas', 'discover', 'helpAndInfo', 'help', 'support', 'comingSoon']) assert.ok(translate(key).trim());
  });

  test(`${locale}: the actual bottom navigation keeps five public links across areas`, () => {
    const translate = translatorFor(locale, 'nav');
    for (const path of ['/', '/creators', '/locations', '/companies', '/projects', '/props', '/news', '/news/example', '/tools', '/dashboard', '/profile', '/messages', '/notifications']) {
      const f = componentFixture('BottomNav', {path, locale});
      const links = nodes(f.tree, node => typeof node.props.href === 'string');
      assert.deepEqual(links.map(node => node.props.href), ['/creators', '/props', '/news', '/locations', '/companies'], path);
      assert.equal(nodes(f.tree, node => node.type === 'button').length, 0, 'the bottom bar contains direct destinations only');
      assert.equal(f.opened, 0, path);
      for (const link of links) {
        assert.match(link.props.className, /\bmin-h-11\b/, 'each touch area is at least 44px tall');
        assert.match(link.props.className, /\bmin-w-11\b/, 'each touch area is at least 44px wide');
      }
      const row = nodes(f.tree, node => node.type === 'div' && node.props.className?.includes('items-stretch'))[0];
      assert.doesNotMatch(row.props.className, /\bgap-/, 'bottom touch areas remain adjacent at 320px');
      assert.ok(f.html.includes('aria-label="' + translate('allAreas') + '"'), path);
      const activeLink = links.find(node => node.props['aria-current'] === 'page');
      const expected = MOBILE_NAV_ITEMS.find(item => item.id === activeMobileNavigationId(path));
      assert.equal(activeLink?.props.href, expected?.href, path);
    }
  });

  test(`${locale}: the actual shared menu preserves destinations and closes after a choice`, () => {
    const f = componentFixture('SiteNavigationMenu', {locale, menuOpen: true});
    const searchLabel = translatorFor(locale)('Ui.text_9f6d74e0a12b67');
    assert.equal(nodes(f.tree, node => node.type === 'button' && nodeText(node) === searchLabel).length, 1, 'menu search uses the active language catalog');
    assert.equal(f.tree.type, 'dialog');
    assert.equal(f.tree.props.id, 'site-navigation-menu');
    assert.equal(f.tree.props['aria-labelledby'], 'site-navigation-title');
    assert.equal(f.tree.props.open, undefined, 'native showModal controls visibility after hydration');
    assert.equal(nodes(f.tree, node => node.type === 'button' && node.props.disabled).length, 0, 'public menu contains ready destinations only');
    const links = nodes(f.tree, node => typeof node.props.href === 'string');
    assert.ok(!links.some(link => link.props.href === '/tools'), 'unfinished tools have no active menu link');
    for (const {href} of BROWSE_NAV_ITEMS) assert.ok(links.some(link => link.props.href === href), href);
    for (const href of ['/help', '/support']) assert.ok(links.some(link => link.props.href === href), href);
    for (const item of BROWSE_NAV_ITEMS) assert.equal(links.filter(link => link.props.href === item.href).length, 1, item.href);
    assert.equal(nodes(f.tree,node=>node.type==='nav'&&node.props['aria-label']===translatorFor(locale,'nav')('personalArea')).length,0,'account actions are available only through the portrait menu');
    for (const {href} of ACCOUNT_NAV_ITEMS) assert.ok(!links.some(link=>link.props.href===href),'no duplicate personal destination: '+href);
    assert.equal(nodes(f.tree,node=>node.type==='button'&&nodeText(node)===translatorFor(locale,'nav')('signOut')).length,0,'sign-out stays in the portrait menu');
    for (const link of links) {
      assert.equal(link.props.prefetch, false, link.props.href);
      const previous = f.closed;
      link.props.onClick();
      assert.equal(f.closed, previous + 1, link.props.href);
    }
  });
}

test('the actual bottom bar hides for direct account entry and open chat, with no guest unread badge', () => {
  for (const path of ['/sign-in', '/sign-up', '/profile-setup']) {
    assert.equal(componentFixture('BottomNav', {path}).html, '', path);
  }
  assert.equal(componentFixture('BottomNav', {path: '/messages', chatOpen: true}).html, '');
  const own = componentFixture('BottomNav', {path: '/creators', unread: 14, menuOpen: true});
  assert.ok(!own.html.includes('9+'), 'the bottom bar no longer duplicates the header message badge');
  assert.equal(nodes(own.tree, node => node.props['aria-controls'] === 'site-navigation-menu').length, 0);
  assert.ok(!componentFixture('BottomNav', {signedIn: false, unread: 14}).html.includes('9+'));
});

test('the public menu keeps guest entry direct and leaves account administration in the personal area', () => {
  const guest = componentFixture('SiteNavigationMenu', {signedIn: false});
  const links = nodes(guest.tree, node => typeof node.props.href === 'string');
  for (const href of ['/sign-in', '/sign-up']) assert.ok(links.some(link => link.props.href === href && link.props.prefetch === true), href);
  assert.ok(!links.some(link => link.props.href === '/profile'));
  assert.ok(!links.some(link => link.props.href === '/admin'));
  const adminLinks = adminUserId => nodes(componentFixture('SiteNavigationMenu', {adminUserId}).tree, node => node.props.href === '/admin');
  assert.equal(adminLinks('fixture-navigation-owner').length, 0);
  assert.equal(adminLinks('another-account').length, 0);
});

test('menu selection follows public destinations and native dismissal handles Escape and the backdrop', () => {
  const f = componentFixture('SiteNavigationMenu', {path: '/projects', menuOpen: true});
  const current = nodes(f.tree, node => node.props['aria-current'] === 'page');
  assert.deepEqual(current.map(node => node.props.href), ['/projects']);
  let prevented = false;
  f.tree.props.onCancel({preventDefault() {prevented = true;}});
  assert.equal(prevented, true);
  assert.equal(f.closed, 1);
  const dialog = {getBoundingClientRect: () => ({left: 0, top: 100, right: 320, bottom: 740})};
  f.tree.props.onClick({target: dialog, currentTarget: dialog, clientX: 100, clientY: 200});
  assert.equal(f.closed, 1, 'clicking the panel itself does not dismiss it');
  f.tree.props.onClick({target: dialog, currentTarget: dialog, clientX: 100, clientY: 50});
  assert.equal(f.closed, 2, 'clicking the native backdrop dismisses it');
});

test('the mounted menu dismisses for navigation, account changes, search and draft guards without writing browser history', () => {
  const previous = Object.fromEntries(['window', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const browser = new EventTarget();
  browser.history = {pushState() {assert.fail('opening or dismissing navigation must not insert history');}, replaceState() {assert.fail('navigation must preserve the current history entry');}};
  const document = Object.assign(new EventTarget(), {body: {style: {overflow: 'scroll'}}});
  Object.defineProperty(globalThis, 'window', {value: browser, writable: true, configurable: true});
  Object.defineProperty(globalThis, 'document', {value: document, writable: true, configurable: true});
  try {
    for (const eventName of ['popstate', 'cinegenius:before-form-navigation']) {
      let focused = 0, nativeClosed = 0;
      const f = componentFixture('SiteNavigationMenu', {menuOpen: true});
      const dialog = {
        open: false,
        showModal() {this.open = true;},
        close() {if (this.open) nativeClosed += 1; this.open = false;},
        querySelector: () => ({focus() {focused += 1;}}),
      };
      f.tree.props.ref.current = dialog;
      const cleanups = f.effects.map(effect => effect());
      assert.equal(dialog.open, true);
      assert.equal(focused, 1);
      assert.equal(document.body.style.overflow, 'hidden');
      browser.dispatchEvent(new Event(eventName));
      assert.equal(dialog.open, false);
      assert.equal(f.closed, 1, eventName);
      assert.equal(nativeClosed, 1);
      assert.equal(document.body.style.overflow, 'scroll');
      cleanups.forEach(cleanup => cleanup?.());
      browser.dispatchEvent(new Event(eventName));
      assert.equal(f.closed, 1, 'unmounted listeners are removed');
    }
    for (const change of [{path: '/news'}, {path: '/dashboard?tab=settings'}, {userId: 'another-navigation-account'}]) {
      const f = componentFixture('SiteNavigationMenu', {path: '/dashboard?tab=favorites', menuOpen: true});
      const dialog = {open: false, showModal() {this.open = true;}, close() {this.open = false;}, querySelector: () => ({focus() {}})};
      f.tree.props.ref.current = dialog;
      const cleanups = f.effects.map(effect => effect());
      f.rerender(change);
      f.effects.at(-1)();
      assert.equal(f.closed, 1, JSON.stringify(change));
      assert.equal(dialog.open, false);
      assert.equal(document.body.style.overflow, 'scroll');
      cleanups.forEach(cleanup => cleanup?.());
    }
    const search = componentFixture('SiteNavigationMenu', {menuOpen: true, signedIn: false});
    const searchDialog = {open: false, showModal() {this.open = true;}, close() {this.open = false;}, querySelector: () => ({focus() {}})};
    search.tree.props.ref.current = searchDialog;
    const searchCleanups = search.effects.map(effect => effect());
    let searchRequests = 0;
    document.addEventListener('cg:opensearch', () => {
      assert.equal(searchDialog.open, false, 'the native menu closes before the existing global search opens');
      assert.equal(document.body.style.overflow, 'scroll');
      assert.equal(search.closed, 1);
      searchRequests += 1;
    }, {once: true});
    const searchLabel = translatorFor('de')('Ui.text_9f6d74e0a12b67');
    nodes(search.tree, node => node.type === 'button' && nodeText(node) === searchLabel)[0].props.onClick();
    assert.equal(searchRequests, 1, 'guest menu search reuses the existing global search action');
    searchCleanups.forEach(cleanup => cleanup?.());
  } finally {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});


for(const locale of locales)test(`${locale}: native app owns exactly five real bottom links and five compact menu links`,()=>{
 const f=componentFixture('BottomNav',{nativeMode:true,path:'/search?smart=1',locale});
 const links=nodes(f.tree,node=>typeof node.props.href==='string');
 assert.deepEqual(links.map(link=>link.props.href),nativeNavigation.NATIVE_APP_NAV_ITEMS.map(item=>item.href));
 assert.equal(nodes(f.tree,node=>node.type==='nav').length,1);
 assert.equal(links[2].props['aria-current'],'page');
 for(const link of links){assert.equal(link.props.prefetch,false);assert.ok(nodeText(link).trim());}
 const m=componentFixture('SiteNavigationMenu',{nativeMode:true,locale,signedIn:false,menuOpen:true});
 assert.equal(m.tree.props['data-native-app-menu'],'v1');
 const menuLinks=nodes(m.tree,node=>typeof node.props.href==='string');
 assert.deepEqual(menuLinks.map(link=>link.props.href),['/jobs','/apps','/community','/help','/support']);
 assert.equal(nodes(m.tree,node=>node.type==='button').length,1,'only the existing close action, no duplicate search/theme/auth/tools action');
 for(const link of menuLinks){const before=m.closed;link.props.onClick();assert.equal(m.closed,before+1);}
});

test('native bottom bar keeps auth/setup/chat hiding and does not falsely select a private utility',()=>{
 for(const path of ['/sign-in','/sign-in/tasks/choose-organization','/sign-up/verify','/profile-setup'])assert.equal(componentFixture('BottomNav',{nativeMode:true,path}).html,'');
 assert.equal(componentFixture('BottomNav',{nativeMode:true,path:'/messages',chatOpen:true}).html,'');
 for(const path of ['/dashboard','/profile','/favorites','/messages','/notifications','/help','/support','/community']){
  const f=componentFixture('BottomNav',{nativeMode:true,path});assert.equal(nodes(f.tree,node=>node.props['aria-current']==='page').length,0,path);
 }
});


test('native organization lists and details retain the shared News entry',()=>{
 for(const path of ['/organizations','/organizations/example']){
  const f=componentFixture('BottomNav',{nativeMode:true,path});
  const active=nodes(f.tree,node=>node.props['aria-current']==='page');
  assert.equal(active.length,1);assert.equal(active[0].props.href,'/news');
 }
});

test('native menu retains Escape/backdrop close semantics and dismisses when appearance changes',()=>{
 const f=componentFixture('SiteNavigationMenu',{nativeMode:true,menuOpen:true});let prevented=false;
 f.tree.props.onCancel({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(f.closed,1);
 const dialog={getBoundingClientRect:()=>({left:12,right:308,top:300,bottom:700})};
 f.tree.props.onClick({target:dialog,currentTarget:dialog,clientX:100,clientY:250});assert.equal(f.closed,2);
 f.rerender({nativeMode:false});f.effects.at(-1)();assert.equal(f.closed,3);
});
