import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {setImmediate as nextTurn} from 'node:timers/promises';import React from 'react';import ts from 'typescript';import {intlClientFor,translatorFor} from './i18n-test-fixture.mjs';import * as navigation from './site-navigation.ts';import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import * as formNavigationEvents from './form-navigation-events.ts';
const require=createRequire(import.meta.url);
function nodes(value,predicate,out=[]){if(Array.isArray(value))value.forEach(child=>nodes(child,predicate,out));else if(value&&typeof value==='object'&&value.props){if(predicate(value))out.push(value);nodes(value.props.children,predicate,out);}return out;}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
function fixture(t,options={}){
 const before=Object.fromEntries(['window','document','localStorage','fetch'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 let cursor=0,dirty=true,tree,locale='de',focused='',guard=null,profileListener;const slots=[],effects=[],calls=[],toasts=[],timers=new Map();let timer=0;
 let activeId='own-account', loadedUserId='own-account', activeSessionId='own-session';const photoRequests=[];const response=deferred();let signOut=options=>{calls.push({action:'signOut',options});return response.promise;};
 globalThis.window=Object.assign(new EventTarget(),{scrollY:0,setTimeout:callback=>{timers.set(++timer,callback);return timer;},clearTimeout:id=>timers.delete(id)});
 globalThis.document=Object.assign(new EventTarget(),{body:{style:{overflow:'auto'}}});globalThis.localStorage={removeItem(){}};
 globalThis.fetch=(url,request)=>{assert.equal(url,`/api/profile/by-id?id=${encodeURIComponent(activeId)}`);assert.equal(request.cache,'no-store');const pending=deferred();photoRequests.push({pending,request});if(!options.pendingPhoto)pending.resolve({ok:true,json:async()=>({profile:{user_id:activeId,display_name:'Own account',avatar_url:'/api/media/own-profile-photo'}})});return pending.promise;};
 const same=(a,b)=>a?.length===b?.length&&a?.every((value,index)=>Object.is(value,b[index]));
 function effect(create,deps){const index=cursor++,previous=slots[index];if(!previous||!same(previous.deps,deps)){const slot={deps,cleanup:previous?.cleanup};slots[index]=slot;effects.push(()=>{slot.cleanup?.();slot.cleanup=create();});}}
 const hooks={...React,useState(initial){const index=cursor++;if(!slots[index]){const slot={value:initial};slot.set=action=>{const value=typeof action==='function'?action(slot.value):action;if(!Object.is(value,slot.value)){slot.value=value;dirty=true;}};slots[index]=slot;}return[slots[index].value,slots[index].set];},useRef(initial){const index=cursor++;return slots[index]??={current:initial};},useEffect:effect,useLayoutEffect:effect};
 const shared={menuOpen:false,openMenu(){calls.push({action:'openMenu'});this.menuOpen=true;dirty=true;},closeMenu(){calls.push({action:'closeMenu'});this.menuOpen=false;dirty=true;}};
 // Bind just as the real context callbacks are independent of their receiver.
 shared.openMenu=shared.openMenu.bind(shared);shared.closeMenu=shared.closeMenu.bind(shared);
 const mocks={'@/lib/use-native-simple-app':{useNativeSimpleApp:()=>options.simple===true},'@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>options.native===true},'@/components/HeaderNavigation':{default:()=>null},'@/components/app/NativeAppNavbar':{default:'native-app-navbar'},react:hooks,'next/link':{default:'a'},'next/navigation':{usePathname:()=>options.pathname??'/creators'},'@/lib/public-session':{useAuth:()=>({isLoaded:true,isSignedIn:!!activeId,userId:activeId,sessionId:activeSessionId}),useUser:()=>({user:{id:loadedUserId,firstName:'Own account',hasImage:true,imageUrl:'PRIVATE_PHOTO_CANARY',primaryEmailAddress:{emailAddress:'fixture@example.invalid'}}}),useClerk:()=>({signOut})},'next-intl':{useLocale:()=>locale,useTranslations:namespace=>intlClientFor(locale).useTranslations(namespace)},'@/lib/site-navigation':navigation,'@/contexts/SiteNavigationContext':{useSiteNavigation:()=>shared},'@/contexts/FormDraftContext':{useFormNavigation:()=>({leave:action=>{if(guard)return;calls.push({action:'guard'});guard=action;}})},'@/contexts/ToastContext':{useToast:()=>({addToast:(text,kind)=>toasts.push({text,kind})})},'@/lib/use-authenticated-inbox':{useAuthenticatedInbox:()=>options.inbox??({status:'ready',count:2,notifications:[]})},'@/lib/use-admin-support-unread':{useAdminSupportUnread:()=>({status:'idle',count:null})},'@/lib/profile-update-events':{subscribeToProfileUpdated:listener=>{profileListener=listener;return()=>{profileListener=null;};}},'@/components/NotificationCenter':{default:()=>null},'@/components/Logo':{Logo:()=>null},'@/components/LanguageSwitcher':{default:()=>null}};
 mocks['@/components/MediaImage']={default:'img'};
 mocks['@/lib/use-inventory-reminder']={useInventoryReminder:()=>options.reviewLink??null};
 // Header-action behavior is covered by its actual utility/browser tests;
 // this controller fixture owns only menu/account/sign-out state.
 mocks['@/lib/native-header-utility']={announceNativeHeaderAction:()=>true,dismissNativeHeaderUtility:()=>{},useNativeHeaderAction:()=>{}};
 mocks['@/lib/form-navigation-events']=formNavigationEvents;
 mocks['@/components/NavigationIcon']={default:()=>null,NavigationIcon:()=>null};
 const compiled=ts.transpileModule(readFileSync(new URL('../components/Navbar.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;const mod={exports:{}};new Function('require','module','exports',compiled)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),mod,mod.exports);
 // This controller fixture has no layout engine. Leave the measured nav unmounted;
 // responsive sizing and open-menu changes are exercised in the real browser.
 function render(){cursor=0;dirty=false;tree=mod.exports.default({initialIsSignedIn:true});for(const node of nodes(tree,node=>!!node.props.ref&&node.type!=='nav'))node.props.ref.current??=node.type==='button'?{focus(){focused='account';}}:{contains(){return false;}};for(const create of effects.splice(0))create();}
 function dispose(){for(const slot of slots)slot?.cleanup?.();for(const[key,descriptor]of Object.entries(before)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
 t.after(dispose);
 return{calls,toasts,response,photoRequests,setAccount(nextId,nextLoadedId=nextId){activeId=nextId;loadedUserId=nextLoadedId;dirty=true;},setSession(nextSessionId){activeSessionId=nextSessionId;dirty=true;},setNative(value){options.native=value;dirty=true;},get tree(){return tree;},get focused(){return focused;},async settle(){for(let n=0;n<16;n++){if(dirty)render();await nextTurn();if(!dirty&&!effects.length)return;}assert.fail('header did not settle');},approve(){const action=guard;guard=null;action?.();},request(){document.dispatchEvent(new Event('cinegenius:request-sign-out'));},setSignOut(next){signOut=next;dirty=true;},setLocale(next){locale=next;dirty=true;},profile(detail){profileListener?.(detail);}};
}
test('mobile hamburger opens the shared menu without changing document scroll',async t=>{
 const f=fixture(t);await f.settle();const controls=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='site-navigation-menu');assert.equal(controls.length,1);controls[0].props.onClick({currentTarget:{focus(options){assert.deepEqual(options,{preventScroll:true});f.calls.push({action:"focusMore"});}}});await f.settle();assert.equal(f.calls.filter(call=>call.action==='openMenu').length,1);assert.deepEqual(f.calls.map(call=>call.action),['focusMore','openMenu']);assert.equal(document.body.style.overflow,'auto');assert.equal(nodes(f.tree,node=>node.type==='img').length,2);f.profile({userId:'own-account',displayName:'Updated name',avatarUrl:'PRIVATE_PHOTO_CANARY'});await f.settle();assert.equal(nodes(f.tree,node=>node.type==='img').length,2);
});
for(const native of [false,true])test(`the shared sign-out event preserves its destination, private-form guard and single pending request: native=${native}`,async t=>{
 const f=fixture(t,{native});await f.settle();f.request();f.request();assert.equal(f.calls.filter(call=>call.action==='signOut').length,0);assert.equal(f.calls.filter(call=>call.action==='guard').length,1);f.approve();await f.settle();assert.deepEqual(f.calls.filter(call=>call.action==='signOut'),[{action:'signOut',options:{redirectUrl:native?'/sign-in':'/'}}]);f.request();await f.settle();assert.equal(f.calls.filter(call=>call.action==='guard').length,1);f.response.resolve();await f.settle();
});
for(const native of [false,true])test(`the stable event listener uses the latest sign-out binding and keeps its destination on retry: native=${native}`,async t=>{
 const f=fixture(t,{native}),attempts=[];await f.settle();f.setLocale('en');f.setSignOut(options=>{attempts.push(options);return Promise.reject(new Error('Synthetic failure'));});await f.settle();f.request();f.approve();await f.settle();assert.equal(f.toasts.at(-1).text,translatorFor('en','nav')('signOutError'));f.setSignOut(async options=>{attempts.push(options);});await f.settle();f.request();f.approve();await f.settle();assert.deepEqual(attempts,[{redirectUrl:native?'/sign-in':'/'},{redirectUrl:native?'/sign-in':'/'}]);
});
test('Escape closes the account dropdown and returns focus to its labelled account control',async t=>{
 const f=fixture(t);await f.settle();const button=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu')[0];assert.equal(button.props['aria-label'],translatorFor('de','nav')('personalArea'));button.props.onClick({currentTarget:button.props.ref.current});await f.settle();const escape=Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});document.dispatchEvent(escape);await f.settle();assert.equal(f.focused,'account');assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,0);
});
test('messages have one labelled header shortcut with an unread count and do not repeat in the account menu',async t=>{
 const f=fixture(t);await f.settle();
 const desktop=()=>nodes(f.tree,node=>node.props.className?.split(/\s+/).includes('site-header-actions'))[0];
 const messageLinks=()=>nodes(desktop(),node=>node.type==='a'&&node.props.href==='/messages');
 assert.equal(messageLinks().length,1);
 const translate=translatorFor('de');
 assert.equal(messageLinks()[0].props['aria-label'],translate('notifications.newMessages',{count:2}));
 assert.match(messageLinks()[0].props.className,/\bh-11\b/);
 assert.match(messageLinks()[0].props.className,/\bw-11\b/);
 {const button=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu')[0];button.props.onClick({currentTarget:button.props.ref.current});}await f.settle();
 assert.equal(messageLinks().length,1,'opening the account menu does not add a duplicate message link');
 const menu=nodes(f.tree,node=>node.props.id==='header-account-menu')[0];
 const accountLinks=nodes(menu,node=>node.type==='a');
 assert.deepEqual(accountLinks.map(link=>link.props.href),['/dashboard','/profile/own-account','/dashboard?tab=settings']);
 assert.equal(nodes(menu,node=>node.type==='button'&&node.props.onClick).length,1,'sign-out is the only menu action');
 for(const item of navigation.PRIMARY_NAV_ITEMS.filter(item=>item.kind==='link'))assert.ok(!accountLinks.some(link=>link.props.href===item.href),'account menu does not repeat '+item.href);
 assert.match(menu.props.className,/\boverflow-y-auto\b/,'the compact menu still fits short viewports and large text');
});
test('compact signed-in controls put messages in the header and account access in the shared menu',async t=>{
 const f=fixture(t);await f.settle();
 assert.equal(nodes(f.tree,node=>node.type==='a'&&node.props.href==='/dashboard'&&node.props.className?.includes('rounded-full')).length,0,'compact account access uses the shared menu');
 const search=nodes(f.tree,node=>node.type==='button'&&node.props['aria-label']===translatorFor('de')('Ui.text_9f6d74e0a12b67'));
 assert.equal(search.length,2,'desktop and compact layouts each expose the shared search directly');
 for (const button of search) { assert.match(button.props.className,/\bh-11\b/); assert.match(button.props.className,/\bw-11\b/); }
 const messageLinks=nodes(f.tree,node=>node.type==='a'&&node.props.href==='/messages');
 assert.equal(messageLinks.length,2,'desktop and compact layouts each have a direct message control');
 for(const link of messageLinks){assert.match(link.props.className,/\bh-11\b/);assert.match(link.props.className,/\bw-11\b/);}
 const hamburger=nodes(f.tree,node=>node.type==='button'&&node.props['aria-label']===translatorFor('de','nav')('openMenu'))[0];
 assert.ok(hamburger);assert.equal(hamburger.props['aria-controls'],navigation.SITE_NAV_MENU_ID);assert.match(hamburger.props.className,/w-11 h-11/);
});

test('desktop and mobile account controls show the saved profile photo, update it, and fall back on image failure',async t=>{
 const f=fixture(t);await f.settle();
 const photos=()=>nodes(f.tree,node=>node.type==='img');
 assert.equal(photos().length,2);
 for(const photo of photos()){assert.equal(photo.props.src,'/api/media/own-profile-photo');assert.equal(photo.props.unoptimized,true);}
 f.profile({userId:'other-account',avatarUrl:'/api/media/other-photo'});await f.settle();
 assert.equal(photos()[0].props.src,'/api/media/own-profile-photo');
 f.profile({userId:'own-account',avatarUrl:'/api/media/replaced-photo'});await f.settle();
 assert.ok(photos().every(photo=>photo.props.src==='/api/media/replaced-photo'));
 photos()[0].props.onError();await f.settle();assert.equal(photos().length,0);
 f.profile({userId:'own-account',avatarUrl:'/api/media/replaced-photo'});await f.settle();assert.equal(photos().length,2);
});

test('a late profile response cannot replace a newly saved photo or expose an old account after switching',async t=>{
 const f=fixture(t,{pendingPhoto:true});await f.settle();
 f.profile({userId:'own-account',avatarUrl:'/api/media/new-photo'});await f.settle();
 f.photoRequests[0].pending.resolve({ok:true,json:async()=>({profile:{user_id:'own-account',avatar_url:'/api/media/stale-photo'}})});await f.settle();
 assert.ok(nodes(f.tree,node=>node.type==='img').every(photo=>photo.props.src==='/api/media/new-photo'));
 f.setAccount('second-account','own-account');await f.settle();
 assert.equal(nodes(f.tree,node=>node.type==='img').length,0);
 assert.equal(f.photoRequests[0].request.signal.aborted,true);
 f.setAccount('second-account');await f.settle();
 f.photoRequests[1].pending.resolve({ok:true,json:async()=>({profile:{user_id:'own-account',avatar_url:'/api/media/wrong-account'}})});await f.settle();
 assert.ok(nodes(f.tree,node=>node.type==='img').every(photo=>photo.props.src!=='/api/media/wrong-account'));
 f.setAccount(null);await f.settle();assert.equal(nodes(f.tree,node=>node.type==='img').length,0);
});

test('the mobile portrait opens one account menu and Escape restores focus to the mobile control',async t=>{
 const f=fixture(t);await f.settle();
 const controls=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu');
 assert.equal(controls.length,2);
 let mobileFocused=false;
 controls[1].props.onClick({currentTarget:{focus(){mobileFocused=true;}}});await f.settle();
 assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,1);
 document.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'}));await f.settle();
 assert.equal(mobileFocused,true);assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,0);
});

test('a removed or explicitly empty CineGenius portrait uses the icon instead of an old Clerk photo',async t=>{
 const f=fixture(t,{pendingPhoto:true});await f.settle();
 f.photoRequests[0].pending.resolve({ok:true,json:async()=>({profile:{user_id:'own-account',display_name:'Own account',avatar_url:null}})});await f.settle();
 assert.equal(nodes(f.tree,node=>node.type==='img').length,0,'a confirmed empty CineGenius portrait is authoritative');
 f.profile({userId:'own-account',avatarUrl:'/api/media/new-photo'});await f.settle();
 assert.equal(nodes(f.tree,node=>node.type==='img').length,2);
 f.profile({userId:'own-account',avatarUrl:null});await f.settle();
 assert.equal(nodes(f.tree,node=>node.type==='img').length,0,'removing a saved photo must not restore the Clerk image');
});

test('an auth/user mismatch hides the old account identity and closes its menu on the same route',async t=>{
 const f=fixture(t);await f.settle();
 const button=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu')[0];
 button.props.onClick({currentTarget:button.props.ref.current});await f.settle();
 const oldMenu=nodes(f.tree,node=>node.props.id==='header-account-menu')[0];
 assert.ok(nodes(oldMenu,node=>node.type==='p'&&node.props.children==='fixture@example.invalid').length);
 f.setAccount('next-account','own-account');await f.settle();
 assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,0);
 assert.equal(nodes(f.tree,node=>node.type==='img').length,0);
 assert.equal(nodes(f.tree,node=>node.type==='p'&&node.props.children==='fixture@example.invalid').length,0);
 f.setAccount('next-account');await f.settle();
 assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,0,'the old open state does not transfer to the next account');
});

test('a session transition closes an account menu even when the route and account remain unchanged',async t=>{
 const f=fixture(t);await f.settle();
 const button=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu')[1];
 button.props.onClick({currentTarget:button.props.ref.current});await f.settle();
 assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,1);
 f.setSession('replacement-session');await f.settle();
 assert.equal(nodes(f.tree,node=>node.props.id==='header-account-menu').length,0);
});

for(const locale of SUPPORTED_LOCALES)test(`separate chat and notification shortcuts have independent counts: ${locale}`,async t=>{
 const f=fixture(t,{inbox:{status:'ready',count:2,notifications:[
  {id:'notice',type:'booking_request',read:false},
  {id:'legacy-chat-notice',type:'new_message',read:false},
  {id:'old',type:'friend_request',read:true},
 ]}});f.setLocale(locale);await f.settle();
 const chats=nodes(f.tree,node=>node.type==='a'&&node.props.href==='/messages');
 const notices=nodes(f.tree,node=>node.type==='a'&&node.props.href==='/notifications');
 assert.equal(chats.length,2,'one desktop and one compact chat action');
 assert.equal(notices.length,2,'one desktop and one compact bell');
 for(const link of chats){
  assert.equal(link.props['aria-label'],translatorFor(locale,'notifications')('newMessages',{count:2}));
  assert.equal(nodes(link,node=>node.type==='span'&&String(node.props['aria-hidden'])==='true'&&node.props.children===2).length,1);
  assert.equal(nodes(link,node=>node.type==='span'&&node.props.children===3).length,0,'chat count excludes platform notices');
 }
 for(const link of notices){
  assert.ok(link.props['aria-label'].includes(translatorFor(locale,'nav')('notifications')));
  assert.ok(link.props['aria-label'].includes('1'),'the hidden visual badge is also announced through its label');
  assert.equal(nodes(link,node=>node.type==='span'&&String(node.props['aria-hidden'])==='true'&&node.props.children===1).length,1,'legacy new_message rows do not duplicate chat unread');
  assert.match(link.props.className,/\bh-11\b/);assert.match(link.props.className,/\bw-11\b/);
 }
 const trigger=nodes(f.tree,node=>node.type==='button'&&node.props['aria-controls']==='header-account-menu')[0];
 trigger.props.onClick({currentTarget:trigger.props.ref.current});await f.settle();
 const menu=nodes(f.tree,node=>node.props.id==='header-account-menu')[0];
 assert.deepEqual(nodes(menu,node=>node.type==='a').map(link=>link.props.href),['/dashboard','/profile/own-account','/dashboard?tab=settings']);
});

test('a due inventory check is separate from the notice count on both bells',async t=>{
 const f=fixture(t,{reviewLink:'/dashboard/inventory-review?personal=1',inbox:{status:'ready',count:0,notifications:[{type:'review_request',read:false}]}});
 for(const locale of SUPPORTED_LOCALES){
  f.setLocale(locale);await f.settle();
  const bells=nodes(f.tree,node=>node.type==='a'&&node.props.href==='/notifications');
  assert.equal(bells.length,2);
  for(const bell of bells){
   assert.ok(bell.props['aria-label'].includes(translatorFor(locale,'InventoryReview')('reminderAccessible')));
   assert.deepEqual(nodes(bell,n=>n.type==='span'&&typeof n.props.children==='number').map(n=>n.props.children),[1]);
  }
 }
});

test('a failed inbox reports failure separately and exposes no stale chat or notification badges',async t=>{
 const f=fixture(t,{inbox:{status:'error',count:7,notifications:[{type:'booking_request',read:false}]}});await f.settle();
 for(const link of nodes(f.tree,node=>node.type==='a'&&['/messages','/notifications'].includes(node.props.href))){
  assert.ok(link.props['aria-label'].includes(translatorFor('de','notifications')('loadError')));
  assert.equal(nodes(link,node=>node.type==='span'&&typeof node.props.children==='number').length,0);
 }
});


for(const locale of SUPPORTED_LOCALES)test(`one unread chat is announced with the singular label: ${locale}`,async t=>{
 const f=fixture(t,{inbox:{status:'ready',count:1,notifications:[]}});f.setLocale(locale);await f.settle();
 for(const link of nodes(f.tree,node=>node.type==='a'&&node.props.href==='/messages'))assert.equal(link.props['aria-label'],translatorFor(locale,'notifications')('newMessage',{count:1}));
 for(const link of nodes(f.tree,node=>node.type==='a'&&node.props.href==='/notifications'))assert.equal(nodes(link,node=>node.type==='span'&&typeof node.props.children==='number').length,0);
});


test('native marker renders a presentation-only account contract with canonical real destinations',async t=>{
 const f=fixture(t,{native:true});await f.settle();
 assert.equal(f.tree.type,'native-app-navbar');
 const p=f.tree.props;assert.equal(p.account.ready,true);assert.equal(p.account.displayName,'Own account');
 assert.deepEqual(p.account.identity,{accountId:'own-account',sessionId:'own-session',locale:'de'});
 f.setSession('replacement-session');f.setLocale('en');await f.settle();
 assert.deepEqual(f.tree.props.account.identity,{accountId:'own-account',sessionId:'replacement-session',locale:'en'});
 assert.deepEqual(p.account.links.map(link=>link.href),['/profile','/favorites','/messages?view=friends','/messages?view=friends&homies=1','/dashboard?tab=settings']);
 assert.equal(p.menu.controls,navigation.SITE_NAV_MENU_ID);
 assert.equal(nodes(p.account.avatar,node=>node.type==='img')[0].props.src,'/api/media/own-profile-photo');
 p.account.onToggle({currentTarget:{focus(){}}});await f.settle();assert.equal(f.tree.props.account.open,true);
 f.setAccount('next-account','own-account');await f.settle();
 assert.equal(f.tree.props.account.ready,false);assert.equal(f.tree.props.account.open,false);assert.equal(f.tree.props.account.displayName,'');
 assert.equal(f.tree.props.account.identity,undefined);
 assert.equal(nodes(f.tree.props.account.avatar,node=>node.type==='img').length,0);
});

test('native search, menu and sign-out call the same existing handlers and draft guard',async t=>{
 const f=fixture(t,{native:true});await f.settle();
 let searches=0;const onSearch=()=>searches++;const searchDocument=document;searchDocument.addEventListener('cg:opensearch',onSearch);t.after(()=>searchDocument.removeEventListener('cg:opensearch',onSearch));
 const event={currentTarget:{focus(){f.calls.push({action:'focusNative'});}}};
 f.tree.props.search.onClick(event);assert.equal(searches,1);
 f.tree.props.menu.onClick(event);await f.settle();assert.ok(f.calls.some(call=>call.action==='openMenu'));
 f.tree.props.account.onSignOut();f.tree.props.account.onSignOut();assert.equal(f.calls.filter(call=>call.action==='guard').length,1);
 assert.equal(f.calls.filter(call=>call.action==='signOut').length,0);f.approve();await f.settle();
 assert.deepEqual(f.calls.filter(call=>call.action==='signOut'),[{action:'signOut',options:{redirectUrl:'/sign-in'}}]);
 f.tree.props.account.onSignOut();f.request();await f.settle();assert.equal(f.calls.filter(call=>call.action==='signOut').length,1);f.response.resolve();await f.settle();
});

test('native sign-out resolves its destination before Clerk synchronously clears the app marker and session',async t=>{
 const f=fixture(t,{native:true}),attempts=[];
 f.setSignOut(async options=>{attempts.push(options);f.setNative(false);f.setAccount(null);f.setSession(null);});
 await f.settle();f.tree.props.account.onSignOut();assert.equal(attempts.length,0);
 f.approve();await f.settle();assert.deepEqual(attempts,[{redirectUrl:'/sign-in'}]);
 f.request();await f.settle();assert.equal(attempts.length,1,'the cleared session cannot trigger a second sign-out');
});

for(const pathname of ['/sign-in','/sign-in/tasks/choose-organization','/sign-up','/sign-up/verify-email-address','/profile-setup'])test(`native auth/setup retains its own form without duplicate header actions: ${pathname}`,async t=>{
 const f=fixture(t,{native:true,pathname});await f.settle();assert.equal(f.tree.props['data-native-auth-language'],true,pathname);assert.equal(nodes(f.tree,node=>node.type==='native-app-navbar').length,0);
});

test('a native guest never receives a fabricated account identity or an open profile menu',async t=>{
 const f=fixture(t,{native:true});await f.settle();f.setAccount(null);await f.settle();
 assert.equal(f.tree.props.account.signedIn,false);assert.equal(f.tree.props.account.ready,false);assert.equal(f.tree.props.account.open,false);
 assert.equal(f.tree.props.account.email,'');assert.equal(f.tree.props.account.displayName,'');
});
test('Native42 controller supplies Home and Inbox in the profile menu without duplicating its direct Favorites and Contacts',async t=>{
 const f=fixture(t,{native:true,simple:true});await f.settle();const header=nodes(f.tree,node=>node.type==='native-app-navbar')[0];assert.ok(header);
 const p=header.props;assert.equal(p.simpleNavigation.homeLabel,translatorFor('de','nav')('home'));
 assert.deepEqual(p.account.links.map(x=>x.id),['home','messages','profile','homies','settings']);
 assert.equal(p.account.links[0].href,'/');assert.equal(p.account.links[1].href,'/messages');
 assert.equal(p.account.ready,true);assert.equal(p.account.identity.accountId,'own-account');
});
