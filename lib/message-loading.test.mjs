import {filmjournalAccountFixture} from './filmjournal-account-test-fixture.mjs';
import {translatorFor} from './i18n-test-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {MOBILE_NAV_ITEMS} from './site-navigation.ts';

// The override permits running the same regression tests against a clean baseline.
const projectRoot = process.env.CINEGENIUS_TEST_ROOT ?? fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(projectRoot, 'package.json'));
const ts = require('typescript');
const React = require('react');
const jsxRuntime = require('react/jsx-runtime');
const readerText = translatorFor('de');
const chatA = '20000000-0000-4000-8000-000000000001';
const chatB = '20000000-0000-4000-8000-000000000002';
const ownerA = 'fixture_owner_a';
const ownerB = 'fixture_owner_b';

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}

function conversation(id, owner = ownerA) {
  return {id, kind: 'direct', sender_id: owner, receiver_id: 'fixture_peer', updated_at: '2026-11-10T08:00:00Z', messages: [], otherName: id === chatA ? 'Conversation A' : 'Conversation B'};
}

function message(id, content, owner = ownerA) {
  return {id, sender_id: owner, content, created_at: '2026-11-10T08:00:00Z', read_at: null};
}

function nodes(value, predicate, found = []) {
  if (Array.isArray(value)) value.forEach(child => nodes(child, predicate, found));
  else if (value && typeof value === 'object' && value.props) {
    if (predicate(value)) found.push(value);
    nodes(value.props.children, predicate, found);
  }
  return found;
}

function text(value) {
  if (Array.isArray(value)) return value.map(text).join(' ');
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value.props ? text(value.props.children) : '';
}

function fixture(handle, {query = '', owner = ownerA, embedded, native = false, filmjournal = false} = {}) {
  const before = Object.fromEntries(['window', 'document', 'fetch'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const slots = [];
  const effects = [];
  const translations = new Map();
  const moduleCache = new Map();
  const listeners = new Map();
  const calls = [];
  const timeouts = new Map();
  let user = {id: owner};
  let sessionId = owner + "-session";
  const account = filmjournalAccountFixture(() => ({userId:user?.id ?? null,sessionId,isLoaded:true,isSignedIn:!!user}),()=>filmjournal);
  let url = new URL(`https://fixture.invalid/messages${query}`);
  let params = new URLSearchParams(url.search);
  let cursor = 0, dirty = true, tree, navigationCount = 0, timerId = 0, disposed = false;
  let beforeLayout = () => {};
  let utilityKind=null;
  const same = (left, right) => Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => Object.is(value, right[index]));

  const hooks = {
    ...React,
    useState(initial) {
      const index = cursor++;
      if (!slots[index]) {
        const slot = {value: typeof initial === 'function' ? initial() : initial};
        slot.set = value => {
          const next = typeof value === 'function' ? value(slot.value) : value;
          if (!Object.is(next, slot.value)) { slot.value = next; dirty = true; }
        };
        slots[index] = slot;
      }
      return [slots[index].value, slots[index].set];
    },
    useRef(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = {current: initial};
      return slots[index];
    },
    useCallback(callback, dependencies) {
      const index = cursor++;
      if (!slots[index] || !same(slots[index].dependencies, dependencies)) slots[index] = {callback, dependencies};
      return slots[index].callback;
    },
    useEffect(create, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || !same(previous.dependencies, dependencies)) {
        const slot = {dependencies, cleanup: previous?.cleanup};
        slots[index] = slot;
        effects.push(() => { slot.cleanup?.(); slot.cleanup = create(); });
      }
    },
  };

  hooks.useLayoutEffect = hooks.useEffect;
  hooks.useMemo = (make, dependencies) => {const index=cursor++;if(!slots[index]||!same(slots[index].dependencies,dependencies))slots[index]={dependencies,value:make()};return slots[index].value;};

  function compile(relative, dependency) {
    const code = ts.transpileModule(readFileSync(join(projectRoot, relative), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText;
    const loaded = {exports: {}};
    new Function('require', 'module', 'exports', code)(dependency, loaded, loaded.exports);
    return loaded.exports;
  }

  function local(relative) {
    if (!moduleCache.has(relative)) moduleCache.set(relative, compile(relative, name => {
      if (name === './conversation-logic') return local('lib/conversation-logic.ts');
      throw new Error(`Unexpected fixture dependency in ${relative}: ${name}`);
    }));
    return moduleCache.get(relative);
  }

  const safeHelpers = {
    '@/lib/native-dialog': local('lib/native-dialog.ts'),
    '@/lib/ui-error-message': local('lib/ui-error-message.ts'),
    '@/lib/message-read-state': local('lib/message-read-state.ts'),
    '@/lib/conversation-logic': local('lib/conversation-logic.ts'),
    '@/lib/support-identity': local('lib/support-identity.ts'),
    '@/lib/message-refresh-policy': local('lib/message-refresh-policy.ts'),
    '@/lib/message-actions': local('lib/message-actions.ts'),
    '@/lib/message-navigation': local('lib/message-navigation.ts'),
  };
  const mocks = {
    '@/lib/use-filmjournal-account': account.exports,
    '@/lib/use-native-simple-app': {useNativeFilmjournal:()=>filmjournal},
    // Legacy reader scenarios model a visible document; real cover/visibility is covered by the dedicated helper/component cases.
    '@/lib/native-message-visibility': {useNativeMessageVisibility:()=>true,nativeMessageVisibleSnapshot:()=>true},
    '@/lib/native-header-utility': {useNativeHeaderUtilityKind:()=>utilityKind},
    '@/lib/use-native-app-appearance': {useNativeAppAppearance: () => native},
    '@/components/messaging/NativeInboxSurface.module.css':{default:new Proxy({},{get:(_t,key)=>String(key)})},
    '@/components/InboxPaneHeader': {default: 'inbox-header'},
    '@/components/InboxLoading': {default: () => null},
    '@/components/messaging/InboxFriends': {default: 'inbox-friends'},
    '@/components/messaging/InboxNotices': {default: 'inbox-notices'},
    ...safeHelpers,
    '@/components/messaging/MessageComposer': {default:'message-composer'},
    '@/components/messaging/MessageAttachments': {default:()=>null},
    '@/components/messaging/NewMessageDialog': {default:'new-message-dialog'},
    '@/components/messaging/GroupInfoDialog': {default:'group-info-dialog'},
    '@/components/messaging/MessagingDialog': {default:'messaging-dialog'},
    '@/contexts/FormDraftContext': {useFormNavigation:()=>({leave:action=>action()})},
    react: hooks,
    'react/jsx-runtime': jsxRuntime,
    '@/components/UnoptimizedImage': {default: 'img'},
    'next/link': {default: 'a'},
    'next/navigation': {useSearchParams: () => params},
    '@clerk/nextjs': {useUser: () => ({user})},
    'lucide-react': new Proxy({}, {get: (_target, key) => `fixture-icon-${String(key)}`}),
    'next-intl': {useLocale: () => 'de', useTranslations: namespace => {
      if (!translations.has(namespace)) translations.set(namespace, translatorFor('de', namespace));
      return translations.get(namespace);
    }},
    '@/lib/message-read-sync': {notifyMessagesRead() {}, subscribeToMessageReads: () => () => {}},
  };
  // Export only for this in-memory test compilation; repository source is untouched.
  const componentCode = ts.transpileModule(readFileSync(join(projectRoot, 'components/messaging/MessagesContent.tsx'), 'utf8') + '\nexport {MessagesContent as FixtureMessagesContent};', {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText;
  const componentModule = {exports: {}};
  new Function('require', 'module', 'exports', componentCode)(name => {
    assert.ok(Object.hasOwn(mocks, name), `Unexpected MessagesContent dependency: ${name}`);
    return mocks[name];
  }, componentModule, componentModule.exports);
  const Component = componentModule.exports.FixtureMessagesContent;
  assert.equal(typeof Component, 'function');

  const browser = {
    innerHeight: 800,
    get location() { return {href: url.href, pathname: url.pathname}; },
    history: {
      state: null,
      pushState(state, _title, href) { this.state = state; navigationCount++; url = new URL(href, url); params = new URLSearchParams(url.search); dirty = true; },
      replaceState(state, _title, href) { this.pushState(state, _title, href); },
      back() { navigationCount++; },
    },
    addEventListener(name, handler) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(handler); },
    removeEventListener(name, handler) { listeners.get(name)?.delete(handler); },
    dispatchEvent(event) { for (const handler of listeners.get(event.type) ?? []) handler(event); return true; },
    setInterval() { return ++timerId; }, clearInterval() {},
    setTimeout(callback) { const id = ++timerId; timeouts.set(id, callback); return id; }, clearTimeout(id) { timeouts.delete(id); },
  };
  globalThis.window = browser;
  globalThis.document = {body: {dataset: {}}, visibilityState: 'visible'};
  globalThis.fetch = async (input, options = {}) => {
    const request = {url: String(input), method: options.method ?? 'GET', owner: user?.id, options};
    calls.push(request);
    if (request.url === '/api/friendships') return Response.json({incoming: [], friends: []});
    return handle(request);
  };

  function render() {
    cursor = 0; dirty = false;
    tree = Component({embedded});
    beforeLayout(tree);
    for (const effect of effects.splice(0)) effect();
  }

  return {
    calls,
    attachViewport(viewport, commit = () => {}) {
      beforeLayout = commit;
      const node = nodes(tree, node => typeof node.props.onScroll === 'function' && node.props.ref)[0];
      assert.ok(node, 'The active conversation exposes its actual scroll viewport');
      node.props.ref.current = viewport;
    },
    flushTimers() { const callbacks = [...timeouts.values()]; timeouts.clear(); for (const callback of callbacks) callback(); },
    get text() { return text(tree); },
    get workspace() { return tree; },
    get messageButtons() { return nodes(tree, node => node.props.role === "button"); },
    get alerts() { return nodes(tree, node => node.props.role === 'alert').map(text); },
    get navigationCount() { return navigationCount; },
    async settle() {
      for (let step = 0; step < 16; step++) { if (dirty) render(); await nextTurn(); }
      assert.equal(dirty, false, 'MessagesContent should settle without an effect/render loop');
    },
    retry(errorText) {
      const alert = nodes(tree, node => node.props.role === 'alert' && text(node).includes(errorText))[0];
      assert.ok(alert, `Expected visible alert ${errorText}`);
      const buttons = nodes(tree, node => node.type === 'button' && text(node).includes(readerText('messagesNavigation.retry')));
      assert.equal(buttons.length, 1, 'This single failed operation should expose one unambiguous retry action');
      const [button] = buttons;
      assert.equal(Boolean(button.props.disabled), false);
      button.props.onClick();
    },
    click(label) {
      const button = nodes(tree, node => node.type === 'button' && text(node).includes(label))[0];
      assert.ok(button, `Expected a button containing ${label}`);
      assert.equal(Boolean(button.props.disabled), false);
      button.props.onClick();
    },
    focus() { browser.dispatchEvent(new Event('focus')); },
    navigate(search) { url = new URL(`https://fixture.invalid/messages${search}`); params = new URLSearchParams(url.search); dirty = true; },
    utility(value) { utilityKind=value; dirty=true; },
    session(value, loaded=true) {account.session(value,loaded);render();},
    changeSession(id) {sessionId=id;render();},
    changeOwner(id) { user = {id}; sessionId=id+"-session"; dirty = true; },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const slot of slots) slot?.cleanup?.();
      for (const [key, descriptor] of Object.entries(before)) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    },
  };
}

for (const failure of [401, 500, 'network']) {
  test(`conversation list ${failure} failure is visible and retry can recover without navigation`, async t => {
    let attempts = 0;
    const f = fixture(request => {
      assert.equal(request.url, '/api/conversations');
      if (++attempts > 1) return Response.json({data: []});
      if (failure === 'network') throw new TypeError('Fixture network unavailable');
      return Response.json({error: 'Fixture denied'}, {status: failure});
    });
    t.after(() => f.dispose());
    await f.settle();
    assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.loadError'))));
    assert.equal(f.text.includes(readerText('Messaging.emptyInbox')), false, 'A failed request is not a confirmed empty inbox');
    f.retry(readerText('messagesNavigation.loadError'));
    await f.settle();
    assert.equal(attempts, 2);
    assert.deepEqual(f.alerts, []);
    assert.ok(f.text.includes(readerText('Messaging.emptyInbox')));
    assert.equal(f.navigationCount, 0);
  });
}

test('a valid empty conversation result remains an actual empty state without an error', async t => {
  const f = fixture(request => {
    assert.equal(request.url, '/api/conversations');
    return Response.json({data: []});
  });
  t.after(() => f.dispose());
  await f.settle();
  assert.deepEqual(f.alerts, []);
  assert.ok(f.text.includes(readerText('Messaging.emptyInbox')));
});

test('a conversation load failure has a separate visible retry for the currently selected chat', async t => {
  let detailAttempts = 0;
  const f = fixture(request => {
    if (request.url === '/api/conversations') return Response.json({data: [conversation(chatA)]});
    assert.equal(request.url, `/api/conversations/${chatA}`);
    if (++detailAttempts === 1) return Response.json({error: 'Fixture unavailable'}, {status: 500});
    return Response.json({messages: [message('fixture_message_a', 'Recovered conversation message')], hasOlder: false});
  }, {query: `?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.messageLoadError'))));
  f.retry(readerText('messagesNavigation.messageLoadError'));
  await f.settle();
  assert.equal(detailAttempts, 2);
  assert.deepEqual(f.alerts, []);
  assert.ok(f.text.includes('Recovered conversation message'));
  assert.equal(f.navigationCount, 0);
});

for (const oldResult of ['failure', 'success']) {
  test(`a late ${oldResult} from an old chat cannot replace the selected chat or its error state`, async t => {
    const pendingA = deferred();
    const f = fixture(request => {
      if (request.url === '/api/conversations') return Response.json({data: [conversation(chatA), conversation(chatB)]});
      if (request.url === `/api/conversations/${chatA}`) return pendingA.promise;
      assert.equal(request.url, `/api/conversations/${chatB}`);
      return Response.json({messages: [message('fixture_message_b', 'Selected B content')], hasOlder: false});
    }, {query: `?conv=${chatA}`});
    t.after(() => f.dispose());
    await f.settle();
    f.navigate(`?conv=${chatB}`);
    await f.settle();
    assert.ok(f.text.includes('Selected B content'));
    pendingA.resolve(oldResult === 'failure'
      ? Response.json({error: 'Late fixture error'}, {status: 500})
      : Response.json({messages: [message('fixture_message_a', 'Stale A content')], hasOlder: false}));
    await f.settle();
    assert.ok(f.text.includes('Selected B content'));
    assert.equal(f.text.includes('Stale A content'), false);
    assert.deepEqual(f.alerts, []);
  });
}

for (const oldResult of ['failure', 'success']) {
  test(`a late conversation-list ${oldResult} cannot overwrite the new account's inbox`, async t => {
    const pendingOwnerA = deferred();
    const f = fixture(request => {
      assert.equal(request.url, '/api/conversations');
      if (request.owner === ownerA) return pendingOwnerA.promise;
      return Response.json({data: [conversation(chatB, ownerB)]});
    });
    t.after(() => f.dispose());
    await f.settle();
    f.changeOwner(ownerB);
    await f.settle();
    assert.ok(f.text.includes('Conversation B'));
    pendingOwnerA.resolve(oldResult === 'failure'
      ? Response.json({error: 'Late old-account error'}, {status: 401})
      : Response.json({data: [conversation(chatA)]}));
    await f.settle();
    assert.ok(f.text.includes('Conversation B'));
    assert.equal(f.text.includes('Conversation A'), false);
    assert.deepEqual(f.alerts, []);
  });
}

test('a successful HTTP response without a conversation array is a load error, not an empty inbox', async t => {
  const f = fixture(request => {
    assert.equal(request.url, '/api/conversations');
    return Response.json({data: null});
  });
  t.after(() => f.dispose());
  await f.settle();
  assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.loadError'))));
  assert.equal(f.text.includes(readerText('Messaging.emptyInbox')), false);
});

test('a successful HTTP response without a message array is a conversation load error', async t => {
  const f = fixture(request => request.url === '/api/conversations'
    ? Response.json({data: [conversation(chatA)]})
    : Response.json({messages: null}), {query: `?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.messageLoadError'))));
});

test('a failed read acknowledgement does not claim that already displayed messages failed to load', async t => {
  const f = fixture(request => {
    if (request.url === '/api/conversations') return Response.json({data: [conversation(chatA)]});
    if (request.url === `/api/conversations/${chatA}/read`) throw new TypeError('Fixture acknowledgement unavailable');
    assert.equal(request.url, `/api/conversations/${chatA}`);
    return Response.json({messages: [message('fixture_incoming', 'Loaded despite read acknowledgement failure', 'fixture_peer')], hasOlder: false});
  }, {query: `?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  assert.ok(f.text.includes('Loaded despite read acknowledgement failure'));
  assert.deepEqual(f.alerts, []);
  assert.equal(f.calls.filter(call => call.url.endsWith('/read') && call.method === 'POST').length, 1);
});

test('a failed refresh preserves existing messages and exposes a recovery action', async t => {
  let attempts = 0;
  const f = fixture(request => {
    if (request.url === '/api/conversations') return Response.json({data: [conversation(chatA)]});
    assert.equal(request.url, `/api/conversations/${chatA}`);
    return ++attempts === 1
      ? Response.json({messages: [message('fixture_saved', 'Previously loaded message')], hasOlder: false})
      : Response.json({error: 'Fixture refresh unavailable'}, {status: 500});
  }, {query: `?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  assert.ok(f.text.includes('Previously loaded message'));
  f.focus();
  await f.settle();
  assert.equal(attempts, 2);
  assert.ok(f.text.includes('Previously loaded message'));
  assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.messageLoadError'))));
});

test('retry after an older-page failure retries that cursor and preserves already loaded history', async t => {
  const olderRequests = [];
  const latest = message('fixture_latest', 'Latest loaded message');
  const older = {...message('fixture_older', 'Older recovered message'), created_at: '2026-11-09T08:00:00Z'};
  const f = fixture(request => {
    if (request.url === '/api/conversations') return Response.json({data: [conversation(chatA)]});
    const url = new URL(request.url, 'https://fixture.invalid');
    assert.equal(url.pathname, `/api/conversations/${chatA}`);
    if (!url.search) return Response.json({messages: [latest], hasOlder: true});
    olderRequests.push(url.search);
    return olderRequests.length === 1
      ? Response.json({error: 'Fixture older page unavailable'}, {status: 500})
      : Response.json({messages: [older], hasOlder: false});
  }, {query: `?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  f.click('Ältere Nachrichten laden');
  await f.settle();
  assert.ok(f.text.includes('Latest loaded message'));
  assert.ok(f.alerts.some(value => value.includes(readerText('messagesNavigation.messageLoadError'))));
  f.retry(readerText('messagesNavigation.messageLoadError'));
  await f.settle();
  assert.equal(olderRequests.length, 2);
  assert.equal(olderRequests[0], olderRequests[1]);
  assert.equal(new URLSearchParams(olderRequests[1]).get('before_id'), latest.id);
  assert.ok(f.text.includes('Latest loaded message'));
  assert.ok(f.text.includes('Older recovered message'));
  assert.deepEqual(f.alerts, []);
});

test('own message actions preserve the message text and time as the accessible button name',async t=>{
 const content='Own message readable by assistive technology';
 const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):Response.json({messages:[message('own-accessible',content)]}),{query:'?conv='+chatA});t.after(()=>f.dispose());await f.settle();
 const bubble=f.messageButtons.find(button=>text(button).includes(content));assert.ok(bubble,'the own message is keyboard actionable');
 assert.equal(bubble.props['aria-label'],undefined,'an action-only label must not replace the message content');
 assert.equal(bubble.props['aria-labelledby'],undefined);
 assert.equal(bubble.props['aria-description'],readerText('Messaging.messageOptions'));
 assert.ok(text(bubble).includes(content));
 assert.ok(nodes(bubble,node=>node.type==='p').some(node=>/\d/.test(text(node))),'the visible timestamp remains in the natural button name');
});

function navigationShellHtml(){
 const moduleCache=new Map();
 const sharedNavigation={menuOpen:false,openMenu:()=>{},closeMenu:()=>{}};
 const mocks={
  react:{...React,useSyncExternalStore:(_subscribe,getSnapshot)=>getSnapshot()},
  'next/link':{default:({children,prefetch:_prefetch,...props})=>React.createElement('a',props,children)},
  'next/navigation':{usePathname:()=>'/messages',useSearchParams:()=>new URLSearchParams()},
  'next-intl':{useLocale:()=>'de',useTranslations:namespace=>translatorFor('de',namespace)},
  '@clerk/nextjs':{useAuth:()=>({userId:ownerA,isLoaded:true,isSignedIn:true}),useUser:()=>({user:{id:ownerA,firstName:'Own test account'}}),useClerk:()=>({signOut:async()=>{}})},
  '@/contexts/SiteNavigationContext':{SiteNavigationProvider:({children})=>children,useSiteNavigation:()=>sharedNavigation},
  '@/contexts/FormDraftContext':{useFormNavigation:()=>({leave:action=>action()})},
  '@/contexts/ToastContext':{useToast:()=>({addToast:()=>{}})},
  '@/lib/server-admin-context':{ServerAdminContext:React.createContext(null)},
  '@/lib/use-authenticated-inbox':{useAuthenticatedInbox:()=>({status:'ready',count:0,notifications:[],refresh:async()=>{},markRead:async()=>true})},
  '@/lib/profile-update-events':{subscribeToProfileUpdated:()=>()=>{}},
  '@/lib/use-admin-support-unread':{useAdminSupportUnread:()=>({status:'ready',count:0})},
  '@/lib/unread-count-store':{subscribeToUnreadCount:()=>()=>{},getUnreadCountSnapshot:()=>0,getUnreadCountServerSnapshot:()=>0},
  '@/components/MediaImage':{default:()=>null},
  '@/components/NotificationCenter':{default:()=>null},
  '@/components/Logo':{Logo:()=>React.createElement('span',null,'CineGenius')},
  '@/components/LanguageSwitcher':{default:()=>null},
  '@/components/NativeProjectBrowseMemory':{NativeProjectBrowseMemory:({children})=>children},
    '@/lib/native-work-browser-container':{nativeWorkBrowserContainerSubscribe:()=>()=>{},nativeWorkBrowserContainerAvailable:()=>false,nativeWorkBrowserContainerServer:()=>false},
    '@/lib/native-work-team-container':{nativeWorkTeamContainerSubscribe:()=>()=>{},nativeWorkTeamContainerAvailable:()=>false,nativeWorkTeamContainerServer:()=>false},
    '@/components/NavigationRestoration':{default:()=>null},
  '@/components/LegalLanguageNotice':{default:()=>null},
  '@/components/Footer':{default:()=>React.createElement('footer',null,'Public footer')},
  '@/components/SiteNavigationMenu':{default:()=>null},
  '@/lib/use-native-simple-app':{useNativeSimpleApp:()=>false,useNativeSimpleAppDecision:()=>false,useNativeFilmjournal:()=>false},
  '@/components/app/NativeWorkUnavailable':{default:()=>null},
  '@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>false},
  '@/lib/use-native-app-content-region':{useNativeAppContentRegion(){}},
  '@/lib/use-native-app-boot-readiness':{useNativeAppBootReadiness(){}},
  '@/lib/native-header-utility':{announceNativeHeaderAction:()=>true,dismissNativeHeaderUtility:()=>{},useNativeHeaderAction:()=>{}},
  '@/lib/form-navigation-events':{BEFORE_FORM_NAVIGATION_EVENT:'cinegenius:before-form-navigation'},
  '@/components/app/NativeAppNavbar':{default:()=>{throw Error('Website fixture must not render native header');}},
  '@/components/app/NativeAppBottomNav':{default:()=>{throw Error('Website fixture must not render native bar');}},
  '@/components/app/NativeAppSurface.module.css':{default:{}},
  '@/components/app/NativeFilmjournal.module.css':{default:{}},
  '@/components/app/NativeSimpleLook.module.css':{default:{}},
 };
 function load(path){
  if(moduleCache.has(path))return moduleCache.get(path);
  const source=ts.transpileModule(readFileSync(join(projectRoot,path),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const mod={exports:{}};moduleCache.set(path,mod.exports);
  new Function('require','module','exports',source)(name=>{
   // Render the bar's hydrated chat state, published by the actual message-page effect above.
   if(name==='react'&&path==='components/BottomNav.tsx')return {...mocks.react,useState:()=>[document.body.dataset.messagesChatOpen==='true',()=>{}]};
   if(Object.hasOwn(mocks,name))return mocks[name];
   if(['@/components/Navbar','@/components/BottomNav','@/components/NavigationIcon','@/components/HeaderNavigation'].includes(name))return load(name.slice(2)+'.tsx');
   if(name==='@/lib/site-navigation')return load('lib/site-navigation.ts');
   if(name==='@/lib/native-app-navigation')return load('lib/native-app-navigation.ts');
   if(name==='@/lib/native-work-team-container')return load('lib/native-work-team-container.ts');
   return require(name);
  },mod,mod.exports);
  return mod.exports;
 }
 // Render every navigation owner in the actual shell; only the closed shared menu and unrelated chrome are stubbed.
 return require('react-dom/server').renderToStaticMarkup(React.createElement(load('components/AppChrome.tsx').default,{initialIsSignedIn:true},'Message workspace'));
}
function visibleMobileNavigation(html){
 return [...html.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/g)].filter(([,attributes])=>{
  const classes=(attributes.match(/class="([^"]*)"/)?.[1]??'').split(/\s+/);
  return classes.includes('fixed')&&classes.includes('bottom-0')&&!classes.includes('hidden');
 });
}
test('the message workspace clears the shared mobile navigation and sits below the single site header',async t=>{
 const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):Response.json({messages:[]}));t.after(()=>f.dispose());await f.settle();
 const listNavigation=navigationShellHtml();
 const mobileNavigation=visibleMobileNavigation(listNavigation);
 assert.equal(mobileNavigation.length,1,'private pages have exactly one mobile bottom navigation');
 assert.deepEqual([...mobileNavigation[0][2].matchAll(/href="([^"]+)"/g)].map(([,href])=>href),MOBILE_NAV_ITEMS.map(item=>item.href));
 assert.doesNotMatch(mobileNavigation[0][2],/<button\b/,'the mobile bottom bar contains direct links without a More button');
 const header=listNavigation.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1]??'';
 const menuButton=[...header.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(([,attributes])=>attributes.includes(`aria-label="${readerText('nav.openMenu')}"`));
 assert.ok(menuButton,'the header keeps its accessible hamburger menu');
 assert.match(menuButton[1],/aria-controls="site-navigation-menu"/);
 assert.match(mobileNavigation[0][0],/var\(--mobile-nav-height\)/);
 assert.match(f.workspace.props.className,/bottom-\[var\(--mobile-nav-clearance\)\]/);
 const styles=readFileSync(join(projectRoot,'app/globals.css'),'utf8');
 assert.match(styles,/--mobile-nav-height:\s*4rem;/);
 assert.match(styles,/--mobile-nav-clearance:\s*calc\(var\(--mobile-nav-height\)\s*\+\s*1px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\);/);
 assert.doesNotMatch(listNavigation,/site-container flex min-h-12 items-center gap-2 py-1/,'personal navigation does not add a second desktop row');
 assert.match(header,/href="\/messages"/,'the single header keeps the direct messages entry');
 assert.doesNotMatch(listNavigation,/<footer/,'the fixed messaging workspace has no public footer');
 assert.match(f.workspace.props.className,/inbox-shell/);
 assert.doesNotMatch(styles,/\.inbox-shell[^}]*7\.25rem/,'desktop does not reserve space for the removed personal row');
 assert.match(styles,/\.inbox-shell[^}]*top: calc\(var\(--site-header-height\)/,'the workspace follows the shared header height');
 assert.equal(f.workspace.props.style['--messages-viewport-offset'],'0px');
 assert.equal(f.workspace.props.style.top,undefined,'a visual viewport offset must not replace the desktop shell offset');
 f.navigate('?conv='+chatA);await f.settle();assert.equal(document.body.dataset.messagesChatOpen,'true');
 const chatNavigation=navigationShellHtml();
 assert.equal(visibleMobileNavigation(chatNavigation).length,0,'opening a conversation hides the shared mobile bar');
 assert.match(chatNavigation,/<header\b/,'the site header remains available during a conversation');
 assert.doesNotMatch(chatNavigation,/site-container flex min-h-12 items-center gap-2 py-1/);
 assert.match(f.workspace.props.className,/inbox-shell.* bottom-0 lg:bottom-0/,'the open chat retains its full-height composer after the mobile bar hides');
 assert.doesNotMatch(f.workspace.props.className,/bottom-\[var\(--mobile-nav-clearance\)\]/);
});


test('contacts for composing are fetched only when needed and refreshed when the dialog reopens',async t=>{
 const f=fixture(()=>Response.json({data:[]}));t.after(()=>f.dispose());await f.settle();
 assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,0);
 f.click(readerText('Messaging.newMessage'));await f.settle();
 assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,1);
 const dialog=nodes(f.workspace,node=>node.type==='new-message-dialog')[0];dialog.props.onClose();await f.settle();
 f.click(readerText('Messaging.newMessage'));await f.settle();
 assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,2);
});


test('the unified inbox includes direct and group chats even from a saved group-only link', async t => {
 const group={...conversation(chatB),kind:'group',otherName:'Camera Team',group_name:'Camera Team'};
 const f=fixture(()=>Response.json({data:[conversation(chatA),group]}),{query:'?view=groups'});t.after(()=>f.dispose());await f.settle();
 assert.ok(f.text.includes('Conversation A'));
 assert.ok(f.text.includes('Camera Team'));
 const dialog=nodes(f.workspace,node=>node.type==='new-message-dialog')[0];
 assert.equal(dialog.props.forceGroup,undefined,'the single composer decides direct/group from the selected people');
 const search=nodes(f.workspace,node=>node.type==='input'&&node.props.type==='search')[0];
 search.props.onChange({target:{value:'camera'}});await f.settle();
 assert.ok(!f.text.includes('Conversation A'));
 assert.ok(f.text.includes('Camera Team'));
});

test('contacts are a secondary destination reachable from the common compose flow', async t => {
 const f=fixture(()=>Response.json({data:[]}));t.after(()=>f.dispose());await f.settle();
 f.click(readerText('Messaging.newMessage'));await f.settle();
 let dialog=nodes(f.workspace,node=>node.type==='new-message-dialog')[0];
 assert.equal(dialog.props.open,true);
 dialog.props.onContacts();await f.settle();
 dialog=nodes(f.workspace,node=>node.type==='new-message-dialog')[0];
 assert.equal(dialog.props.open,false);
 assert.equal(nodes(f.workspace,node=>node.type==='inbox-header')[0].props.active,'friends');
 assert.ok(!f.workspace.props.className.includes('sm:flex-row'),'utility content gets the full available width');
 assert.equal(f.navigationCount,1,'opening contacts is one real navigation action');
});


test('pending read receipt cannot hold initial scroll or older-history loading open', async t => {
  const receipt = deferred();
  const latest = message('fixture_latest', 'Newest incoming message', 'fixture_peer');
  const older = {...message('fixture_older', 'Older incoming message', 'fixture_peer'), created_at:'2026-11-09T08:00:00Z'};
  const f = fixture(request => {
    if (request.url === '/api/conversations') return Response.json({data:[conversation(chatA)]});
    if (request.url.endsWith('/read')) return receipt.promise;
    return Response.json({messages:request.url.includes('?before=') ? [older] : [latest],hasOlder:true});
  }, {query:`?conv=${chatA}`});
  t.after(() => f.dispose());
  await f.settle();
  const viewport = {scrollTop:0,scrollHeight:1200,clientHeight:400,scrollTo({top}){this.scrollTop=top;}};
  f.attachViewport(viewport, tree => { if (text(tree).includes('Older incoming message')) viewport.scrollHeight = 1800; });
  f.flushTimers();
  assert.equal(viewport.scrollTop,1200,'Initial scroll proceeds before the read server acknowledges');
  viewport.scrollTop = 40;
  f.click('Ältere Nachrichten laden');
  await f.settle();
  assert.ok(f.text.includes('Older incoming message'));
  const olderButton = nodes(f.workspace,node => node.type==='button' && text(node).includes('Ältere Nachrichten laden'))[0];
  assert.equal(Boolean(olderButton.props.disabled),false,'Older pagination is released independently of the receipt');
  f.flushTimers();
  assert.equal(viewport.scrollTop,640,'The prior reading position survives prepended history');
  assert.deepEqual(f.alerts,[]);
  receipt.resolve(Response.json({readMessages:[],byConversation:{}}));
  await f.settle();
});

test('read receipt completing after a chat switch cannot mark the new chat read', async t => {
  const receipt = deferred();
  const incoming = message('fixture_incoming','Incoming A','fixture_peer');
  const f=fixture(request=>{
    if(request.url==='/api/conversations')return Response.json({data:[conversation(chatA),conversation(chatB)]});
    if(request.url.endsWith('/read'))return receipt.promise;
    return Response.json({messages:request.url.includes(chatA)?[incoming]:[message('fixture_other','Own B')],hasOlder:false});
  },{query:`?conv=${chatA}`});
  t.after(()=>f.dispose());
  await f.settle();
  f.navigate(`?conv=${chatB}`);await f.settle();
  const beforeReceipt = f.text;
  receipt.resolve(Response.json({readMessages:[{id:'fixture_other',read_at:'2026-11-19T12:00:00Z'}],byConversation:{[chatA]:0}}));
  await f.settle();
  assert.ok(f.text.includes('Own B'));
  assert.equal(f.text.includes('Incoming A'),false);
  assert.equal(f.text,beforeReceipt,'The late receipt cannot change the new conversation or its read indicators');
});

for (const target of ['list','history']) {
  test(`${target} timeout releases the loading state and offers a usable retry`, async t=>{
    const controllers=[];
    t.mock.method(AbortSignal,'timeout',()=>{const controller=new AbortController();controllers.push(controller);return controller.signal;});
    let waiting=true;
    const f=fixture(request=>{
      const isList=request.url==='/api/conversations';
      if(waiting && (target==='list' ? isList : !isList)) {
        assert.ok(request.options.signal instanceof AbortSignal,'A stalled load must have a cancellation signal');
        return new Promise((_,reject)=>request.options.signal.addEventListener('abort',()=>reject(request.options.signal.reason),{once:true}));
      }
      return Response.json(isList?{data:[conversation(chatA)]}:{messages:[message('fixture_after_timeout','Recovered after timeout')],hasOlder:false});
    },{query:target==='history'?`?conv=${chatA}`:''});
    t.after(()=>f.dispose());
    await f.settle();
    for(const controller of controllers)controller.abort(new DOMException('Timeout','TimeoutError'));
    await f.settle();
    waiting=false;
    f.retry(readerText(target==='list'?'messagesNavigation.loadError':'messagesNavigation.messageLoadError'));
    await f.settle();
    assert.deepEqual(f.alerts,[]);
    assert.ok(f.text.includes(target==='list'?'Conversation A':'Recovered after timeout'));
  });
}


test('embedded reader reuses the conversation and local Back without touching body navigation or browser history', async t => {
  let backs=0;
  const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):Response.json({messages:[message('own-embedded','Embedded fixture history')],hasOlder:false}), {native:true, embedded:{destination:{conversationId:chatA},onDestination(){},onBack(){backs++},onClose(){}}});
  t.after(()=>f.dispose());await f.settle();assert.ok(f.text.includes('Embedded fixture history'));nodes(f.workspace,n=>n.type==='button'&&n.props['aria-label']===readerText('messagesNavigation.back'))[0].props.onClick();assert.equal(backs,1);assert.equal(f.navigationCount,0);assert.equal(document.body.dataset.messagesChatOpen,undefined);
});

test('a native underlying reader cannot acknowledge a late history response while the header inbox covers it', async t => {
  const history=deferred();
  const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):request.url.endsWith('/read')?Response.json({readMessages:[]}):history.promise,{query:'?conv='+chatA,native:true});
  t.after(()=>f.dispose());await f.settle();f.utility('messages');await f.settle();history.resolve(Response.json({messages:[message('incoming-covered','Covered history','fixture_peer')]}));await f.settle();assert.equal(f.calls.filter(r=>r.method==='POST'&&r.url.endsWith('/read')).length,0);assert.ok(!f.text.includes('Covered history'));
});

const mismatchSession={id:ownerA+'-session',status:'active',user:{id:ownerB}};
test('Native43 message reader rejects same-auth/session-user mismatch before any private read',async t=>{
 const f=fixture(()=>Response.json({data:[conversation(chatA)]}),{native:true,filmjournal:true});t.after(()=>f.dispose());
 f.session(mismatchSession);await f.settle();assert.equal(f.calls.length,0);assert.equal(f.workspace.props.style.display,'none');assert.ok(!f.text.includes('Conversation A'));
 f.session(undefined);await f.settle();assert.ok(f.text.includes('Conversation A'));assert.notEqual(f.workspace.props.style.display,'none');
 f.session(mismatchSession);assert.equal(f.workspace.props.style.display,'none');await f.settle();assert.ok(!f.text.includes('Conversation A'));const count=f.calls.length;f.focus();await f.settle();assert.equal(f.calls.length,count);
});
test('Native43 message list ignores late replies after mismatch and matching-account recovery',async t=>{
 const late=deferred();let reads=0;const f=fixture(()=>++reads===2?late.promise:Response.json({data:[conversation(reads===1?chatA:chatB)]}),{native:true,filmjournal:true});t.after(()=>f.dispose());await f.settle();f.focus();await f.settle();const old=f.calls.at(-1);
 f.session(mismatchSession);assert.equal(f.workspace.props.style.display,'none');assert.equal(old.options.signal.aborted,true);await f.settle();f.session(undefined);await f.settle();assert.ok(f.text.includes('Conversation B'));
 late.resolve(Response.json({data:[conversation(chatA)]}));await f.settle();assert.ok(!f.text.includes('Conversation A'));assert.ok(f.text.includes('Conversation B'));assert.deepEqual(f.alerts,[]);
});
test('Native43 session-only replacement reloads history and preserves the mounted account composer key',async t=>{
 const late=deferred();let histories=0;const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):++histories===1?late.promise:Response.json({messages:[message('new-session-message','Current session history')],hasOlder:false}),{query:'?conv='+chatA,native:true,filmjournal:true});t.after(()=>f.dispose());await f.settle();
 const composer=()=>nodes(f.workspace,n=>n.type==='message-composer')[0];assert.ok(composer());const key=composer().key, staleSent=composer().props.onSent;
 f.changeSession('replacement-session');assert.equal(f.workspace.props.style.display,'none');await f.settle();assert.equal(composer().key,key);assert.ok(f.text.includes('Current session history'));
 late.resolve(Response.json({messages:[message('stale-session-message','Old session history')],hasOlder:false}));await f.settle();assert.ok(!f.text.includes('Old session history'));assert.ok(f.text.includes('Current session history'));
 f.session({...mismatchSession,id:'replacement-session'});await f.settle();assert.equal(composer().key,key,'No global remount or draft identity change');f.session(undefined);await f.settle();assert.equal(composer().key,key);assert.ok(f.text.includes('Current session history'));
 staleSent(message('old-send-ack','Old session acknowledgement'),chatA);await f.settle();assert.ok(!f.text.includes('Old session acknowledgement'));
});
test('Native43 mismatched late incoming history cannot acknowledge a read',async t=>{
 const late=deferred();const f=fixture(request=>request.url==='/api/conversations'?Response.json({data:[conversation(chatA)]}):late.promise,{query:'?conv='+chatA,native:true,filmjournal:true});t.after(()=>f.dispose());await f.settle();f.session(mismatchSession);await f.settle();late.resolve(Response.json({messages:[message('incoming-old','Private old history','fixture_peer')]}));await f.settle();assert.equal(f.calls.filter(r=>r.method!=='GET').length,0);assert.ok(!f.text.includes('Private old history'));
});
test('Native42 messages retain original useUser behavior in mismatched session fixture',async t=>{
 const f=fixture(()=>Response.json({data:[conversation(chatA)]}),{native:true});t.after(()=>f.dispose());f.session(mismatchSession);await f.settle();assert.ok(f.text.includes('Conversation A'));assert.notEqual(f.workspace.props.style.display,'none');
});
