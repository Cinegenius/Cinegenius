import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import {inboxHomies,navigateInboxView} from './message-navigation.ts';
const require=createRequire(import.meta.url);
const code=ts.transpileModule(readFileSync(new URL('../components/app/NativeInboxShortcuts.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function elements(node,predicate,out=[]) {if(Array.isArray(node))node.forEach(x=>elements(x,predicate,out));else if(node?.props){if(predicate(node))out.push(node);elements(node.props.children,predicate,out)}return out}
function fixture({locale='de',filmjournal=true,controlled=true,view='friends',homies=true}={}) {
 let open=false,tree,chooseDrag;const selections=[],entries=['https://example.invalid/messages?view=friends&homies=1&locale=de'];let index=0;
 const browser={get location(){return new URL(entries[index])},history:{pushState(_s,_t,url){entries.splice(++index);entries.push(new URL(url,entries[index-1]).href)}}};
 const mocks={react:{useState:()=>[open,v=>{open=v}]},'react/jsx-runtime':require('react/jsx-runtime'),'next/link':{default:'a'},'next/navigation':{useSearchParams:()=>browser.location.searchParams},'next-intl':{useTranslations:namespace=>translatorFor(locale,namespace)},'lucide-react':new Proxy({},{get:(_o,k)=>String(k)}),'@/contexts/FormDraftContext':{useFormNavigation:()=>({leave:cb=>cb()})},'@/lib/message-navigation':{inboxHomies,navigateInboxView},'@/lib/use-native-segment-drag':{useNativeSegmentDrag:(_selection,fn)=>{chooseDrag=fn;return {}}},'@/lib/use-native-simple-app':{useNativeFilmjournal:()=>filmjournal},'./NativeInboxShortcuts.module.css':{default:new Proxy({},{get:(_o,k)=>String(k)})},'@/components/messaging/MessagingDialog':{default:'dialog'}};
 const mod={exports:{}};new Function('require','module','exports','window',code)(id=>{assert.ok(id in mocks,id);return mocks[id]},mod,mod.exports,browser);
 const render=()=>tree=mod.exports.default({active:view,selectedHomies:homies,onSelect:controlled?(...args)=>selections.push(args):undefined});render();
 return {get tree(){return tree},get url(){return browser.location},entries,selections,render,drag:i=>chooseDrag(i),back(){index=Math.max(0,index-1);render()},tabs:()=>elements(tree,n=>n.props['data-native-segment']),more(){elements(tree,n=>n.type==='button'&&n.props['aria-haspopup']==='dialog')[0].props.onClick();render()}};
}
const click={button:0,preventDefault(){},defaultPrevented:false};
for(const locale of readdirSync(new URL('../messages/',import.meta.url)).filter(x=>x.endsWith('.json')).map(x=>x.slice(0,-5)))test(`${locale}: Native43 exposes three correctly selected localized tabs and preserves the two secondary utilities`,()=>{
 const f=fixture({locale}),tabs=f.tabs();assert.equal(tabs.length,3);assert.deepEqual(tabs.map(t=>t.props['aria-label']),[translatorFor(locale,'nav')('messages'),translatorFor(locale,'NativeAppChrome')('colleagues'),translatorFor(locale,'Contacts')('homies')]);assert.deepEqual(tabs.map(t=>t.props['aria-pressed']),[false,false,true]);
 tabs[0].props.onClick();tabs[1].props.onClick();f.drag(2);assert.deepEqual(f.selections,[['chats',false],['friends',false],['friends',true]]);
 f.more();const menu=elements(f.tree,n=>n.type==='dialog')[0];assert.equal(menu.props.open,true);const utilities=elements(menu,n=>n.type==='button');assert.equal(utilities.length,2);utilities[0].props.onClick();utilities[1].props.onClick();assert.deepEqual(f.selections.slice(-2),[['groups',false],['notices',false]]);
});
test('Native42 returns the original four-item nav directly without Filmjournal menu',()=>{const f=fixture({filmjournal:false});assert.equal(f.tree.type,'nav');assert.equal(f.tabs().length,4);assert.equal(elements(f.tree,n=>n.type==='dialog').length,0);assert.deepEqual(f.tabs().map(n=>n.props['aria-pressed']),[true,false,false,false])});
test('route tabs use existing query/history semantics and real Back without synthetic entries',()=>{
 const f=fixture({controlled:false});f.tabs()[0].props.onClick(click);assert.equal(f.url.searchParams.get('homies'),null);assert.equal(f.url.searchParams.get('view'),null);assert.equal(f.url.searchParams.get('locale'),'de');
 f.tabs()[1].props.onClick(click);assert.equal(f.url.searchParams.get('view'),'friends');assert.equal(f.url.searchParams.get('homies'),null);
 f.tabs()[2].props.onClick(click);assert.equal(f.url.searchParams.get('homies'),'1');assert.equal(f.entries.length,4);f.tabs()[2].props.onClick(click);assert.equal(f.entries.length,4);f.back();assert.equal(f.url.searchParams.get('homies'),null);
});

function compileComponent(path, mocks, globals = {}) {
 const compiled = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
 }).outputText;
 const mod = { exports: {} };
 new Function('require', 'module', 'exports', ...Object.keys(globals), compiled)(id => {
  assert.ok(id in mocks, `unconfigured dependency: ${id}`);
  return mocks[id];
 }, mod, mod.exports, ...Object.values(globals));
 return mod.exports.default;
}

function headerFixture({ filmjournal = true, native = true, active = 'friends' } = {}) {
 const Header = compileComponent('../components/InboxPaneHeader.tsx', {
  'react/jsx-runtime': require('react/jsx-runtime'),
  'next-intl': { useTranslations: ns => translatorFor('de', ns) },
  '@/components/InboxNavigation': { default: 'inbox-navigation' },
  '@/components/WebInboxContacts': { default: 'web-contacts' },
  '@/lib/use-native-app-appearance': { useNativeAppAppearance: () => native },
  '@/lib/use-native-simple-app': { useNativeFilmjournal: () => filmjournal },
 });
 return Header({ active, children: require('react/jsx-runtime').jsx('input', { type: 'search' }), action: require('react/jsx-runtime').jsx('button', { 'aria-label': 'compose' }) });
}
for (const active of ['chats', 'friends', 'groups', 'notices']) test(`Native43 route header ${active}: shortcuts precede search without an initial Back row`, () => {
 const tree = headerFixture({ active });
 const order = elements(tree, n => n.type === 'inbox-navigation' || n.type === 'input');
 assert.deepEqual(order.map(n => n.type), ['inbox-navigation', 'input']);
 assert.equal(order[0].props.part, 'shortcuts');
 assert.equal(order[0].props.active, active);
 assert.equal(elements(tree, n => n.type === 'button' && n.props['aria-label'] === 'compose').length, 1);
});
test('Native42 route header retains its original Back/search/shortcuts order', () => {
 const order = elements(headerFixture({ filmjournal: false }), n => n.type === 'inbox-navigation' || n.type === 'input');
 assert.deepEqual(order.map(n => n.type === 'input' ? 'search' : n.props.part), ['back', 'search', 'shortcuts']);
});
test('website route header retains title, navigation and web contacts', () => {
 const tree = headerFixture({ filmjournal: false, native: false });
 assert.equal(elements(tree, n => n.type === 'web-contacts').length, 1);
 assert.equal(elements(tree, n => n.type === 'h1')[0].props.children, translatorFor('de', 'Contacts')('title'));
 assert.equal(elements(tree, n => n.type === 'inbox-navigation')[0].props.part, undefined);
});

function panelFixture({ filmjournal = true, auth = { userId: 'owner', sessionId: 'session', isSignedIn: true } } = {}) {
 let slots = [], effects = [], cursor = 0, tree, rootKey, blocked = false, delayed = false;
 const queued = [];
 const same = (a, b) => a?.length === b?.length && a.every((v, i) => Object.is(v, b[i]));
 const cleanup = () => { for (const slot of slots) slot?.cleanup?.(); };
 const hooks = {
  useState(initial) {
   const i = cursor++;
   slots[i] ??= { value: typeof initial === 'function' ? initial() : initial };
   return [slots[i].value, value => { slots[i].value = typeof value === 'function' ? value(slots[i].value) : value; }];
  },
  useRef(initial) { return slots[cursor++] ??= { current: initial }; },
  useCallback: callback => callback,
  useLayoutEffect(callback, deps) {
   const i = cursor++, old = slots[i];
   if (!old || !same(old.deps, deps)) {
    slots[i] = { deps, cleanup: old?.cleanup };
    effects.push(() => { old?.cleanup?.(); slots[i].cleanup = callback(); });
   }
  },
 };
 const Panel = compileComponent('../components/app/NativeInboxPanel.tsx', {
  react: hooks, 'react/jsx-runtime': require('react/jsx-runtime'), 'react-dom': { createPortal: node => node },
  'next/link': { default: 'a' },
  'next/navigation': { usePathname: () => '/search', useSearchParams: () => new URLSearchParams() },
  '@clerk/nextjs': { useAuth: () => auth },
  'next-intl': { useTranslations: ns => translatorFor('de', ns) },
  'lucide-react': new Proxy({}, { get: (_o, k) => String(k) }),
  '@/contexts/FormDraftContext': { FormDraftSurface: 'draft-surface', useFormNavigation: () => ({ leave: fn => delayed ? queued.push(fn) : fn() }) },
  '@/lib/native-header-utility': { dismissNativeHeaderUtility() {}, nativeHeaderBlocked: () => blocked, useNativeHeaderUtility() {} },
  '@/lib/use-native-simple-app': { useNativeFilmjournal: () => filmjournal },
  '@/lib/messaging-ui': { validConversationId: value => /^[0-9a-f-]{36}$/.test(value) },
  './NativeInboxConversations': { default: 'conversations' },
  '@/components/messaging/InboxFriends': { default: 'friends' },
  '@/components/messaging/InboxNotices': { default: 'notices' },
  '@/components/messaging/MessagesContent': { default: 'messages' },
  '@/components/messaging/NativeInboxSurfaceContext': { NativeInboxSurfaceContext: { Provider: 'surface-provider' } },
  './NativeInboxShortcuts': { default: 'shortcuts' },
  './NativeInboxPanel.module.css': { default: new Proxy({}, { get: (_o, k) => String(k) }) },
 }, { document: { body: {} } });
 function render() {
  const root = Panel({ onClose() {} });
  const surface = elements(root, n => typeof n.type === 'function')[0];
  if (surface.key !== rootKey) { cleanup(); slots = []; rootKey = surface.key; }
  cursor = 0;
  tree = surface.type(surface.props);
  effects.splice(0).forEach(fn => fn());
 }
 const find = type => elements(tree, n => n.type === type);
 render();
 return {
  get tree() { return tree; }, find, render, dispose: cleanup,
  select(view, homies = false) { find('shortcuts')[0].props.onSelect(view, homies); render(); },
  search(value) { find('input')[0].props.onChange({ target: { value } }); render(); },
  block(value) { blocked = value; }, delay(value) { delayed = value; },
  owner(value) { auth = value; render(); }, flush() { queued.splice(0).forEach(fn => fn()); render(); },
 };
}
test('Native43 panel uses actual contacts for colleagues/Homies with controlled search and no duplicate tabs/search', t => {
 const f = panelFixture(); t.after(f.dispose);
 assert.match(f.tree.props.className, /filmjournal/);
 assert.deepEqual(elements(f.tree, n => n.type === 'shortcuts' || n.type === 'input').map(n => n.type), ['shortcuts', 'input']);
 assert.equal(f.find('input')[0].props['aria-label'], translatorFor('de', 'Contacts')('search'));
 assert.equal(f.find('friends')[0].props.homiesOnly, true);
 f.select('friends'); f.search('Alex');
 const props = f.find('friends')[0].props;
 assert.equal(props.homiesOnly, false); assert.equal(props.searchValue, 'Alex');
 assert.equal(props.hideSearch, true); assert.equal(props.hideTabs, true);
 assert.equal(f.find('conversations').length, 0);
 f.select('friends', true); assert.equal(f.find('friends')[0].props.homiesOnly, true);
});
test('Native43 contact message opens existing embedded recipient destination and detail Back restores contacts', t => {
 const f = panelFixture(); t.after(f.dispose);
 f.find('friends')[0].props.onOpenMessage('user_alex'); f.render();
 const embedded = f.find('messages')[0].props.embedded;
 assert.deepEqual(embedded.destination, { recipientId: 'user_alex' });
 assert.equal(embedded.initialCompose, null);
 assert.equal(f.find('friends').length, 0);
 embedded.onBack(); f.render(); assert.equal(f.find('friends').length, 1);
});
test('blocked or delayed contact navigation cannot escape the existing draft/account guard', t => {
 const f = panelFixture(); t.after(f.dispose);
 f.block(true); f.find('friends')[0].props.onOpenMessage('user_alex'); f.render();
 assert.equal(f.find('messages').length, 0);
 f.block(false); f.delay(true); f.find('friends')[0].props.onOpenMessage('user_alex');
 f.owner({ userId: 'next-owner', sessionId: 'next-session', isSignedIn: true });
 f.flush(); assert.equal(f.find('messages').length, 0);
 assert.equal(f.find('friends').length, 1);
});
for (const auth of [{}, { userId: 'owner', isSignedIn: true }, { sessionId: 'session', isSignedIn: true }, { userId: 'owner', sessionId: 'session', isSignedIn: false }]) test(`panel requires complete signed-in scope before mounting private readers: ${JSON.stringify(auth)}`, t => {
 const f = panelFixture({ auth }); t.after(f.dispose);
 assert.equal(f.find('friends').length, 0); assert.equal(f.find('conversations').length, 0);
 assert.equal(f.find('messages').length, 0); assert.equal(f.find('a')[0].props.href, '/sign-in');
});
test('Native43 Chats/groups/notices retain the existing readers, search and conversation destination', t => {
 const f = panelFixture(); t.after(f.dispose);
 f.select('chats'); f.search('Mara');
 assert.equal(f.find('friends').length, 0);
 assert.equal(f.find('conversations')[0].props.category, 'colleagues');
 assert.equal(f.find('conversations')[0].props.query, 'Mara');
 assert.equal(f.find('input')[0].props['aria-label'], translatorFor('de', 'Messaging')('searchChats'));
 const id = '11111111-1111-4111-8111-111111111111';
 f.find('conversations')[0].props.onOpen(id); f.render();
 assert.deepEqual(f.find('messages')[0].props.embedded.destination, { conversationId: id });
 f.find('messages')[0].props.embedded.onBack(); f.render();
 f.select('groups'); assert.equal(f.find('conversations')[0].props.category, 'groups');
 f.select('notices'); assert.equal(f.find('notices')[0].props.searchValue, 'Mara');
});
test('Native42 panel preserves search before shortcuts and conversation-based Homies/colleagues', t => {
 const f = panelFixture({ filmjournal: false }); t.after(f.dispose);
 assert.equal(f.tree.props.className, 'panel');
 assert.deepEqual(elements(f.tree, n => n.type === 'shortcuts' || n.type === 'input').map(n => n.type), ['input', 'shortcuts']);
 assert.equal(f.find('conversations')[0].props.category, 'homies');
 f.select('friends'); assert.equal(f.find('conversations')[0].props.category, 'colleagues');
 assert.equal(f.find('friends').length, 0);
});
