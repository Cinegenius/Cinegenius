import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setImmediate as nextTurn} from 'node:timers/promises';
import ts from 'typescript';
import {notificationCopy,translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {uiErrorMessage} from './ui-error-message.ts';
import {validConversationId} from './messaging-ui.ts';

const require=createRequire(import.meta.url),jsx=require('react/jsx-runtime');
const source=readFileSync(process.env.CINEGENIUS_NOTIFICATION_PAGE_SOURCE ?? new URL('../components/messaging/InboxNotices.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const person='Zoë als Ana <member> 東京 & “Name”';
const privateText='Meine persönliche Nachricht: no automatic translation <private> 東京.';
const raw=[{id:'notice-booking',type:'booking_request',href:'/dashboard?tab=bookings&ref=opaque',read:true,created_at:'2026-11-01T12:00:00Z',...notificationCopy.localizedNotification({title:{key:'bookingSentTitle'},body:{key:'bookingSentBody',values:{title:person,ref:'CG-0001'}}})},
 {id:'notice-member',type:'friend_request',title:person,body:privateText,href:'/profile/member-id',read:false,created_at:'2026-11-01T11:00:00Z'}];
const chats=[{id:'chat-1',kind:'direct',otherName:person,unread_count:2,updated_at:'2026-11-01T13:00:00Z',messages:[{content:privateText}]}];
function apiRows(locale){return raw.map(row=>{const {localization,...item}=notificationCopy.localizeNotification(row,translatorFor(locale,'NotificationCopy'));return item;});}
function defer(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
function elements(value,predicate,result=[]){if(Array.isArray(value))for(const child of value)elements(child,predicate,result);else if(value&&typeof value==='object'&&value.props){if(predicate(value))result.push(value);elements(value.props.children,predicate,result);}return result;}
function text(value){if(value==null||typeof value==='boolean')return'';if(Array.isArray(value))return value.map(text).join(' ');return typeof value==='object'?text(value.props?.children):String(value);}
function fixture({locale='de',handler,reviewLink=null}={}){
 let language=locale,auth={isSignedIn:true,isLoaded:true,userId:'member-a',sessionId:'session-a'},cursor=0,dirty=false,tree,disposed=false;
 const slots=[],pendingEffects=[],pendingLayoutEffects=[],calls=[],translations=new Map();
 const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
 const hooks={
  useState(initial){const index=cursor++;if(!slots[index]){slots[index]={value:typeof initial==='function'?initial():initial};slots[index].set=next=>{const value=typeof next==='function'?next(slots[index].value):next;if(!Object.is(value,slots[index].value)){slots[index].value=value;dirty=true;}};}return[slots[index].value,slots[index].set];},
  useRef(initial){const index=cursor++;slots[index]??={current:initial};return slots[index];},
  useCallback(callback,deps){const index=cursor++;if(!same(slots[index]?.deps,deps))slots[index]={deps:[...deps],value:callback};return slots[index].value;},
  useLayoutEffect(callback,deps){const index=cursor++;if(!same(slots[index]?.deps,deps)){const prior=slots[index];slots[index]={deps:deps&&[...deps],cleanup:prior?.cleanup};pendingLayoutEffects.push(()=>{prior?.cleanup?.();slots[index].cleanup=callback();});}},
  useEffect(callback,deps){const index=cursor++;if(!same(slots[index]?.deps,deps)){const prior=slots[index];slots[index]={deps:deps&&[...deps],cleanup:prior?.cleanup};pendingEffects.push(()=>{prior?.cleanup?.();slots[index].cleanup=callback();});}},
 };
 const translate=namespace=>{const key=language+':'+String(namespace);if(!translations.has(key))translations.set(key,translatorFor(language,namespace));return translations.get(key);};
 const fetch=async(url,init={})=>{const call={url:String(url),init,method:init.method??'GET',locale:language,userId:auth.userId};calls.push(call);
  const fallback=()=>call.url==='/api/friendships'?Response.json({incoming:[{friendship_id:'friendship-1',user_id:'friend-1',display_name:person}]}):call.url==='/api/notifications'?Response.json({notifications:apiRows(call.locale)}):call.url==='/api/conversations'?Response.json({data:chats}):Response.json({success:true});
  return handler?handler(call,fallback):fallback();
 };
 const mocks={'@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>false},'./NativeInboxSurface.module.css':{default:new Proxy({},{get:(_t,key)=>String(key)})},react:hooks,'react/jsx-runtime':jsx,'next/link':{default:'test-link'},'next-intl':{useLocale:()=>language,useTranslations:translate},'@clerk/nextjs':{useAuth:()=>auth},'lucide-react':new Proxy({},{get:(_object,name)=>`test-icon-${String(name)}`}), '@/lib/notifications':{timeAgo:()=>'',notificationMeta:{}},'@/lib/ui-error-message':{uiErrorMessage},'@/components/InboxPaneHeader':{default:'test-inbox-header'},'@/lib/message-read-sync':{notifyMessagesRead:userId=>calls.push({method:'REFRESH',userId})}};
 mocks['@/lib/use-inventory-reminder']={useInventoryReminder:()=>reviewLink};
 mocks['@/lib/messaging-ui']={validConversationId};
 const mod={exports:{}};new Function('require','module','exports','fetch',compiled)(name=>{assert.ok(Object.hasOwn(mocks,name),`Unexpected component import ${name}`);return mocks[name];},mod,mod.exports,fetch);
 function render(){assert.equal(disposed,false);cursor=0;dirty=false;tree=mod.exports.default();const layouts=pendingLayoutEffects.splice(0);for(const effect of layouts)effect();const effects=pendingEffects.splice(0);for(const effect of effects)effect();return tree;}
 const rows=()=>elements(tree,node=>typeof node.type==='function'&&node.type.name==='NotifRow').map(node=>node.props.notif);
 return{calls,render,rows,get text(){return text(tree);},loading:()=>text(tree).includes(translatorFor(language)('Ui.text_ba8a3775a261b9')),
  setLocale(next){language=next;dirty=true;return render();},setOwner(next){auth={...auth,userId:next,sessionId:next+'-session'};dirty=true;return render();},
  async settle(){for(let pass=0;pass<12;pass++){if(dirty)render();await nextTurn();}assert.equal(dirty,false);},
  filter(id){const button=elements(tree,node=>node.type==='button'&&node.key===id)[0];assert.ok(button,`Filter ${id}`);button.props.onClick();render();},
  selectedFilter:()=>elements(tree,node=>node.type==='button'&&['all','booking','message','job','money','social','system'].includes(node.key)&&node.props.className.includes('bg-gold/10'))[0]?.key,
  requestAction(id){const article=elements(tree,node=>node.type==='article'&&node.key===id)[0];assert.ok(article,id);return elements(article,node=>node.type==='button')[0].props.onClick();},
  rowProps(id){const node=elements(tree,node=>typeof node.type==='function'&&node.type.name==='NotifRow'&&node.props.notif.id===id)[0];assert.ok(node,id);return node.props;},
  dispose(){disposed=true;for(const slot of slots)slot?.cleanup?.();},
 };
}

test('annual review links open outside the unread and read notification lists',async t=>{
 const reviewLink='/dashboard/inventory-review?personal=1';
 const f=fixture({reviewLink});t.after(()=>f.dispose());f.render();await f.settle();
 for(const locale of SUPPORTED_LOCALES){
  const tree=f.setLocale(locale);
  assert.equal(elements(tree,n=>n.props.href===reviewLink).length,1);
  assert.ok(f.text.includes(translatorFor(locale,'InventoryReview')('checkNow')));
  await f.settle();
 }
 assert.ok(!f.rows().some(n=>n.href===reviewLink));
 assert.ok(f.calls.every(c=>c.method==='GET'));
 f.filter('booking');assert.ok(!f.text.includes(translatorFor(SUPPORTED_LOCALES.at(-1),'InventoryReview')('checkNow')));
});

for(const locale of SUPPORTED_LOCALES){
 test(`${locale}: page immediately refreshes API notification copy, retaining opaque values and selected filter`,async t=>{
  const f=fixture();t.after(()=>f.dispose());f.render();await f.settle();
  f.filter('booking');assert.equal(f.selectedFilter(),'booking');
  const previous=f.calls.length;f.setLocale(locale);await f.settle();
  if(locale!=='de')assert.equal(f.calls.length,previous+1,'locale change immediately reloads notices without a polling tick');
  assert.equal(f.selectedFilter(),'booking');const expected=apiRows(locale)[0];assert.deepEqual(f.rows(),[expected]);
  assert.ok(f.rows()[0].body.includes(person));assert.equal(f.rows()[0].read,true);assert.equal(f.rows()[0].href,raw[0].href);
  f.filter('all');const rows=f.rows();assert.equal(rows.find(row=>row.id==='notice-member').body,privateText);
  assert.ok(rows.every(row=>row.type!=='new_message'),'chats have their own section');
  assert.ok(f.calls.every(call=>call.method==='GET'),'locale refresh never marks data read');
  assert.equal(f.calls.filter(call=>call.url==='/api/conversations').length,0,'notices do not load private chat previews');
  assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,1,'personal friendship data is not reloaded merely for copy');
 });
}

test('late old-language failures cannot end current loading or commit old rows',async t=>{
 const pending=[];const f=fixture({handler(call,fallback){if(call.url==='/api/notifications'){const value=defer();pending.push({call,value});return value.promise;}return fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();assert.equal(pending.length,1);
 f.setLocale('en');await f.settle();assert.equal(pending.length,2);assert.ok(pending[0].call.init.signal.aborted);
 pending[0].value.resolve(Response.json({error:'old session'}, {status:401}));await f.settle();
 assert.equal(f.loading(),true);assert.deepEqual(f.rows(),[]);
 pending[1].value.resolve(Response.json({notifications:apiRows('en')}));await f.settle();
 assert.equal(f.loading(),false);assert.equal(f.rows().find(row=>row.id==='notice-booking').body,apiRows('en')[0].body);
});

test('a response already parsing JSON cannot overwrite a newer locale or same-locale generation',async t=>{
 const oldJson=defer(),pending=[];let initial=true;
 const f=fixture({handler(call,fallback){if(call.url==='/api/notifications'){if(initial){initial=false;return {ok:true,status:200,json:()=>oldJson.promise};}const value=defer();pending.push({call,value});return value.promise;}return fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();f.setLocale('en');await f.settle();f.setLocale('de');await f.settle();
 const current=pending.find(item=>item.call.locale==='de');assert.ok(current);
 current.value.resolve(Response.json({notifications:apiRows('de').map(row=>({...row,title:row.title+' CURRENT'}))}));await f.settle();
 oldJson.resolve({notifications:apiRows('de')});pending.find(item=>item.call.locale==='en').value.resolve(Response.json({notifications:apiRows('en')}));await f.settle();
 assert.ok(f.rows().find(row=>row.id==='notice-booking').title.endsWith(' CURRENT'));
});

test('switching owners masks previous private rows and late requests never restore the previous owner',async t=>{
 const pending=[];const f=fixture({handler(call,fallback){if(call.userId==='member-a'&&call.url==='/api/notifications'){const value=defer();pending.push(value);return value.promise;}return fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();f.setOwner('member-b');await f.settle();assert.ok(f.calls.some(call=>call.userId==='member-b'&&call.url==='/api/notifications'));
 pending[0].resolve(Response.json({notifications:apiRows('de').map(row=>({...row,title:'OLD PRIVATE ROW'}))}));await f.settle();assert.ok(f.rows().every(row=>row.title!=='OLD PRIVATE ROW'));
});

test('explicit read action retains its existing method and identifier; locale refresh adds no read writes',async t=>{
 const f=fixture({handler(call,fallback){if(call.method==='POST'){assert.equal(call.url,'/api/notifications');assert.deepEqual(JSON.parse(call.init.body),{id:'notice-member'});return Response.json({success:true});}return fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();await f.rowProps('notice-member').onRead('notice-member');await f.settle();assert.equal(f.rows().find(row=>row.id==='notice-member').read,true);
 const writes=f.calls.filter(call=>call.method==='POST'||call.method==='PATCH');assert.equal(writes.length,1);f.setLocale('sv');await f.settle();assert.equal(f.calls.filter(call=>call.method==='POST'||call.method==='PATCH').length,1);
});

test('contact decision completing after a language switch refreshes current-language notices without reloading contacts',async t=>{
 const decision=defer();const f=fixture({handler(call,fallback){return call.url==='/api/friendships/friendship-1'?decision.promise:fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();const action=f.requestAction('friendship-1');
 f.setLocale('en');await f.settle();assert.equal(f.loading(),false);
 decision.resolve(Response.json({success:true}));await action;await f.settle();
 assert.equal(f.loading(),false);assert.equal(f.rows().find(row=>row.id==='notice-booking').body,apiRows('en')[0].body);
 assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,1);
 assert.equal(f.calls.filter(call=>call.url==='/api/notifications').at(-1).locale,'en');
 assert.deepEqual(JSON.parse(f.calls.find(call=>call.url==='/api/friendships/friendship-1').init.body),{status:'accepted',accountId:'member-a'});
});

test('contact load failure follows the active language without a new personal-data read',async t=>{
 const f=fixture({handler(call,fallback){return call.url==='/api/friendships'?Response.json({error:'Controlled failure'},{status:503}):fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();assert.ok(f.text.includes(translatorFor('de')('Contacts.loadError')));
 f.setLocale('en');await f.settle();assert.ok(f.text.includes(translatorFor('en')('Contacts.loadError')));
 assert.ok(!f.text.includes(translatorFor('de')('Contacts.loadError')));assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,1);
});

test('a late contact decision cannot refresh notices belonging to a different account',async t=>{
 const decision=defer();const f=fixture({handler(call,fallback){return call.url==='/api/friendships/friendship-1'?decision.promise:fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();const action=f.requestAction('friendship-1');f.setOwner('member-b');await f.settle();
 const reads=f.calls.filter(call=>call.url==='/api/notifications').length;
 decision.resolve(Response.json({success:true}));await action;await f.settle();
 assert.equal(f.calls.filter(call=>call.url==='/api/notifications').length,reads);assert.equal(f.loading(),false);
 assert.equal(f.calls.filter(call=>call.url==='/api/friendships').length,2);
});

test('failed notice reads preserve unread state and do not publish a read refresh',async t=>{
 const f=fixture({handler(call,fallback){return call.method==='POST'?Response.json({error:'failed'},{status:503}):fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();await f.rowProps('notice-member').onRead('notice-member');await f.settle();
 assert.equal(f.rows().find(row=>row.id==='notice-member').read,false);
 assert.ok(f.text.includes(translatorFor('de','InboxNavigation')('readError')));
 assert.equal(f.calls.filter(call=>call.method==='REFRESH').length,0);
});

test('notice load failure is shown as an error, not an empty inbox',async t=>{
 const f=fixture({handler(call,fallback){return call.url==='/api/notifications'?Response.json({error:'failed'},{status:503}):fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();assert.equal(f.loading(),false);
 assert.ok(f.text.includes(translatorFor('de','notifications')('loadError')));
 assert.ok(f.text.includes(translatorFor('de','notifications')('retry')));
});

test('late read acknowledgement cannot mark another account notices read',async t=>{
 const pending=defer();const f=fixture({handler(call,fallback){return call.method==='POST'?pending.promise:fallback();}});t.after(()=>f.dispose());
 f.render();await f.settle();const action=f.rowProps('notice-member').onRead('notice-member');
 f.setOwner('member-b');await f.settle();pending.resolve(Response.json({success:true}));await action;await f.settle();
 assert.equal(f.rows().find(row=>row.id==='notice-member').read,false);
 assert.equal(f.calls.filter(call=>call.method==='REFRESH').length,0);
});


test('received requests remain actionable outside the latest notifications and use their connection ID even with duplicate names',async t=>{
 const f=fixture({handler(call,fallback){
  if(call.url==='/api/friendships')return Response.json({incoming:[{friendship_id:'first-request',user_id:'first-person',display_name:'Same Name'},{friendship_id:'second-request',user_id:'second-person',display_name:'Same Name'}]});
  if(call.url==='/api/notifications')return Response.json({notifications:[]});
  return fallback();
 }});t.after(()=>f.dispose());f.render();await f.settle();assert.equal(f.calls.filter(call=>call.method!=='GET').length,0);
 await f.requestAction('second-request');await f.settle();
 assert.equal(f.calls.filter(call=>call.method==='PATCH').length,1);
 assert.equal(f.calls.find(call=>call.method==='PATCH').url,'/api/friendships/second-request');
 assert.equal(f.calls.filter(call=>call.method==='POST').length,0,'contact handling never silently acknowledges unrelated notices');
});
