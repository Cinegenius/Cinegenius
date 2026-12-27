import {filmjournalAccountFixture} from './filmjournal-account-test-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {createFavoritesBatchReader} from './favorites-batch.ts';
const tick=()=>delay(2);
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import {listingDetailPath} from './listing-routes.ts';
const require=createRequire(import.meta.url),jsx=require('react/jsx-runtime');
const compile=file=>ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const pageCode=compile('../app/favorites/page.tsx'),buttonCode=compile('../components/FavoriteButton.tsx');
const item=(title='Own saved item',id='offer',type='prop')=>({id:'bookmark-'+id,listing_id:id,listing_type:type,listing_title:title,listing_city:'Own city',listing_price:null,listing_image:null,created_at:'2026-11-17T09:00:00Z'});
const response=(body,status=200)=>Response.json(body,{status});
const defer=()=>{let resolve;const promise=new Promise(done=>{resolve=done});return {promise,resolve}};
function nodes(value,match,out=[]){if(Array.isArray(value))value.forEach(child=>nodes(child,match,out));else if(value?.props){if(match(value))out.push(value);nodes(value.props.children,match,out)}return out}
function text(value){if(Array.isArray(value))return value.map(text).join(' ');if(value==null||typeof value==='boolean')return '';return value?.props?text(value.props.children):String(value)}
function fixture(handler,{button=false,owner='owner',filmjournal=false,simpleApp=true}={}){
 let cursor=0,dirty=true,tree,auth={userId:owner,sessionId:owner?owner+'-session':null,isSignedIn:!!owner,isLoaded:true};const slots=[],effects=[],calls=[],events=new Map();
 const same=(a,b)=>a?.length===b?.length&&a.every((v,i)=>Object.is(v,b[i]));
 const effect=(callback,deps)=>{const i=cursor++,old=slots[i];if(!old||!same(old.deps,deps)){slots[i]={deps,cleanup:old?.cleanup};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=callback()})}};
 const hooks={useEffect:effect,useLayoutEffect:effect,useRef(initial){const i=cursor++;return slots[i]??=({current:initial})},useState(initial){const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return [slots[i].value,next=>{const value=typeof next==='function'?next(slots[i].value):next;if(!Object.is(value,slots[i].value)){slots[i].value=value;dirty=true}}]},useCallback(callback,deps){const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps))slots[i]={deps,value:callback};return slots[i].value}};
 hooks.useMemo=(make,deps)=>{const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps))slots[i]={deps,value:make()};return slots[i].value};
 const account=filmjournalAccountFixture(()=>auth,()=>filmjournal);
 const mocks={'@/lib/use-filmjournal-account':account.exports,'@/lib/use-native-simple-app':{useNativeSimpleApp:()=>simpleApp,useNativeFilmjournal:()=>filmjournal},'./Favorites.module.css':{default:new Proxy({},{get:(_o,key)=>String(key)})},react:hooks,'react/jsx-runtime':jsx,'@/lib/public-session':{useAuth:()=>auth},'next-intl':{useLocale:()=> 'de',useTranslations:namespace=>translatorFor('de',namespace)},'lucide-react':new Proxy({},{get:(_o,name)=>'icon-'+String(name)}),'next/link':{default:'link'},'next/navigation':{useRouter:()=>({push(){}})},'@/components/ListingImage':{default:'listing-image'},'@/components/BrowseSelect':{default:'browse-select'},'@/lib/listing-routes':{listingDetailPath}};
 const win={addEventListener(name,handler){events.set(name,handler)},removeEventListener(name){events.delete(name)},location:{pathname:'/props/offer',search:''}};
 mocks['@/lib/favorites-batch']={readFavorite:createFavoritesBatchReader(async(url,init={})=>{calls.push({url,init,owner:auth.userId});return handler(url,init,calls.length)})};
 const mod={exports:{}};new Function('require','module','exports','fetch','window',button?buttonCode:pageCode)(name=>{assert.ok(name in mocks,name);return mocks[name]},mod,mod.exports,async(url,init={})=>{calls.push({url,init,owner:auth.userId});return handler(url,init,calls.length)},win);
 const render=()=>{cursor=0;dirty=false;tree=mod.exports.default(button?{listingId:'offer',listingType:'prop'}:{});effects.splice(0).forEach(fn=>fn());return tree};
 return {calls,session(value,loaded=true){account.session(value,loaded);render()},get tree(){return tree},get text(){return text(tree)},get alerts(){return nodes(tree,n=>n.props.role==='alert')},render,async settle(){for(let n=0;n<18;n++){if(dirty)render();await tick()}assert.equal(dirty,false)},remove(){const b=nodes(tree,n=>n.type==='button'&&n.props['aria-label']?.includes(translatorFor('de','Favorites')('removeItem',{name:'Own saved item'})))[0];assert.ok(b);b.props.onClick()},retry(){const b=nodes(tree,n=>n.type==='button'&&text(n).includes(translatorFor('de','Contacts')('retry')))[0];assert.ok(b);b.props.onClick()},toggle(){tree.props.onClick({preventDefault(){},stopPropagation(){}})},owner(id){auth={userId:id,sessionId:id?id+'-session':null,isSignedIn:!!id,isLoaded:true};render()},focus(){events.get('focus')?.()},dispose(){for(const slot of slots)slot?.cleanup?.()}};
}

test('failed load offers retry without pretending the list is empty',async t=>{
 const f=fixture(async(_u,_i,n)=>n===1?response({},503):response({favorites:[item()]}));t.after(()=>f.dispose());await f.settle();assert.equal(f.alerts.length,1);assert.ok(!f.text.includes(translatorFor('de','Ui')('text_bf33b5684b2765')));f.retry();await f.settle();assert.equal(f.alerts.length,0);assert.ok(f.text.includes('Own saved item'));
});
test('failed and malformed removal acknowledgements preserve entries until explicit success',async t=>{
 let status=503,body={};const f=fixture(async(_u,init)=>init.method==='POST'?response(body,status):response({favorites:[item()]}));t.after(()=>f.dispose());await f.settle();f.remove();await f.settle();assert.ok(f.text.includes('Own saved item'));assert.equal(f.alerts.length,1);status=200;body={isFavorited:false};f.remove();await f.settle();assert.ok(f.text.includes('Own saved item'));body={isFavorited:false,listingId:'offer'};f.remove();await f.settle();assert.ok(!f.text.includes('Own saved item'));assert.equal(f.alerts.length,0);assert.deepEqual(JSON.parse(f.calls.find(c=>c.init.method==='POST').init.body),{listing_id:'offer',action:'remove'});
});
test('double taps perform one removal operation',async t=>{
 const decision=defer();const f=fixture(async(_u,init)=>init.method==='POST'?decision.promise:response({favorites:[item()]}));t.after(()=>f.dispose());await f.settle();f.remove();f.remove();assert.equal(f.calls.filter(c=>c.init.method==='POST').length,1);decision.resolve(response({isFavorited:false,listingId:'offer'}));await f.settle();assert.ok(!f.text.includes('Own saved item'));
});
test('old account loads cannot reveal bookmarks after switching accounts',async t=>{
 const old=defer();const f=fixture(async(_u,_i,n)=>n===1?old.promise:response({favorites:[item('New account item')]}));t.after(()=>f.dispose());await f.settle();f.owner('next');assert.ok(!f.text.includes('Own saved item'));await f.settle();old.resolve(response({favorites:[item()]}));await f.settle();assert.ok(f.text.includes('New account item'));assert.ok(!f.text.includes('Own saved item'));assert.equal(f.calls.at(-1).init.headers['X-Favorites-Account'],'next');
});
test('late removal cannot remove the next account same-ID bookmark',async t=>{
 const old=defer();const f=fixture(async(_u,init)=>init.method==='POST'?old.promise:response({favorites:[item(init.headers['X-Favorites-Account']==='owner'?'Own saved item':'New account item')]}));t.after(()=>f.dispose());await f.settle();f.remove();f.owner('next');assert.ok(!f.text.includes('Own saved item'));await f.settle();old.resolve(response({isFavorited:false,listingId:'offer'}));await f.settle();assert.ok(f.text.includes('New account item'));
});
test('stale refresh cannot restore a successfully removed bookmark',async t=>{
 const refresh=defer();let reads=0;const f=fixture(async(_u,init)=>init.method==='POST'?response({isFavorited:false,listingId:'offer'}):++reads===1?response({favorites:[item()]}):refresh.promise);t.after(()=>f.dispose());await f.settle();f.focus();await f.settle();f.remove();await f.settle();refresh.resolve(response({favorites:[item()]}));await f.settle();assert.ok(!f.text.includes('Own saved item'));
});
test('one list filters Crew and supported listing types without mutating bookmarks',async t=>{
 const f=fixture(async()=>response({favorites:[item(),item('Crew member','crew','creator'),item('Animal portfolio','animal','animal')]}));t.after(()=>f.dispose());await f.settle();const selector=nodes(f.tree,n=>n.type==='browse-select')[0];assert.deepEqual(selector.props.options.map(o=>o.value),['all','prop','creator','animal']);selector.props.onChange('creator');await f.settle();assert.ok(f.text.includes('Crew member'));assert.ok(!f.text.includes('Animal portfolio'));assert.ok(!f.text.includes('Own saved item'));assert.equal(f.calls.length,1);
});
test('signed-out list shows sign-in instead of an endless loader',async t=>{
 const f=fixture(()=>{throw new Error('must not fetch')},{owner:null});t.after(()=>f.dispose());await f.settle();assert.equal(f.calls.length,0);assert.ok(f.text.includes(translatorFor('de','Favorites')('signInHint')));assert.equal(nodes(f.tree,n=>n.props.role==='status').length,0);
});
test('shared controls retain confirmed favorite state after HTTP failure',async t=>{
 const f=fixture(async(_u,init)=>init.method==='POST'?response({},503):response({favorited:['offer']}),{button:true});t.after(()=>f.dispose());await f.settle();assert.equal(f.tree.props['aria-pressed'],true);f.toggle();await f.settle();assert.equal(f.tree.props['aria-pressed'],true);assert.match(f.tree.props['aria-label'],/Anfrage/);assert.match(f.tree.props.className,/min-h-11 min-w-11/);
});
test('shared control ignores an earlier GET after newer mutation success',async t=>{
 const old=defer();const f=fixture(async(_u,init)=>init.method==='POST'?response({isFavorited:true,listingId:'offer'}):old.promise,{button:true});t.after(()=>f.dispose());await f.settle();f.toggle();await f.settle();old.resolve(response({favorited:[]}));await f.settle();assert.equal(f.tree.props['aria-pressed'],true);
});

function arrowHandler(file){const source=readFileSync(new URL(file,import.meta.url),'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let found;function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(ast)==='handleFavorite')found=node.initializer;ts.forEachChild(node,visit)}visit(ast);assert.ok(found);return ts.transpileModule('const handleFavorite='+found.getText(ast)+';', {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;}
const animalCode=arrowHandler('../app/tiere/TiereContent.tsx'),propsCode=arrowHandler('../app/props/PropsContent.tsx');
function animalFixture(fetch,initial=true){const favoriteScope='owner-session',currentFavoriteScope={current:favoriteScope};let state={scope:favoriteScope,ids:new Set(initial?['animal']:[])},error='';const pendingFavorites={current:new Set()},favoriteRequestGeneration={current:0};const deps={isSignedIn:true,userId:'owner',favoriteScope,currentFavoriteScope,pendingFavorites,favoriteRequestGeneration,favorites:state.ids,setFavoriteState:fn=>{state=fn(state)},setFavoriteError:value=>{error=value},setFavoritePending:()=>{},fetch,AbortSignal};const handler=new Function(...Object.keys(deps),animalCode+';return handleFavorite;')(...Object.values(deps));return {currentFavoriteScope,pendingFavorites,get state(){return state},get error(){return error},click:()=>handler({preventDefault(){},stopPropagation(){}},'animal')};}
function marketplaceFixture(fetch,initial=true){let state={owner:'owner',ids:new Set(initial?['offer']:[])},error=false;const deps={owner:'owner',isSignedIn:true,pendingFavorites:{current:new Set()},favorites:state.ids,setFavoriteState:fn=>{state=fn(state)},setActionError:value=>{error=value},fetch};const handler=new Function(...Object.keys(deps),propsCode+';return handleFavorite;')(...Object.values(deps));return {get state(){return state},get error(){return error},click:()=>handler({preventDefault(){},stopPropagation(){}},'offer')};}
for(const status of [503,200])test('animal-directory favorites retain state for HTTP/malformed failure '+status,async()=>{const f=animalFixture(async()=>response({},status));await f.click();assert.equal(f.state.ids.has('animal'),true);assert.equal(f.error,'owner-session');assert.equal(f.pendingFavorites.current.size,0)});
test('animal-directory mutation deduplicates and ignores late prior-account acknowledgement',async()=>{const decision=defer();let calls=0;const f=animalFixture(async(_url,init)=>{calls++;assert.equal(init.headers['X-Favorites-Account'],'owner');return decision.promise});const first=f.click();await f.click();assert.equal(calls,1);f.currentFavoriteScope.current='other-session';const before=f.state;decision.resolve(response({isFavorited:false}));await first;assert.equal(f.state,before);assert.equal(f.error,'')});
for(const initial of [true,false]){
 const desired=!initial,action=desired?'add':'remove';
 test(`shared control ${action} retry retains desired state after server applied a lost-response mutation`,async t=>{let saved=initial,lose=true;const actions=[];const f=fixture(async(_url,init)=>{if(init.method!=='POST')return response({favorited:saved?['offer']:[]});const body=JSON.parse(init.body);actions.push(body.action);saved=body.action==='add'?true:body.action==='remove'?false:!saved;if(lose){lose=false;throw new Error('Response lost after commit')}return response({isFavorited:saved,listingId:'offer'})},{button:true});t.after(()=>f.dispose());await f.settle();f.toggle();await f.settle();assert.equal(saved,desired);assert.equal(f.tree.props['aria-pressed'],initial);f.toggle();await f.settle();assert.equal(saved,desired);assert.equal(f.tree.props['aria-pressed'],desired);assert.deepEqual(actions,[action,action])});
 for(const [name,make,id] of [['animals',animalFixture,'animal'],['marketplace',marketplaceFixture,'offer']])test(`${name} ${action} retry retains desired state after server applied a lost-response mutation`,async()=>{let saved=initial,lose=true;const actions=[];const f=make(async(_url,init)=>{const body=JSON.parse(init.body);actions.push(body.action);saved=body.action==='add'?true:body.action==='remove'?false:!saved;if(lose){lose=false;throw new Error('Response lost after commit')}return response({isFavorited:saved,listingId:id})},initial);await f.click();assert.equal(saved,desired);assert.equal(f.state.ids.has(id),initial);await f.click();assert.equal(saved,desired);assert.equal(f.state.ids.has(id),desired);assert.deepEqual(actions,[action,action])});
}


test('Native43 favorites retain real type selection and explicit removal with a pressed star',async t=>{
 const f=fixture(async(_u,init)=>init.method==='POST'?response({isFavorited:false,listingId:'offer'}):response({favorites:[item(),item('Crew member','crew','creator')]}),{filmjournal:true});t.after(()=>f.dispose());await f.settle();
 assert.equal(f.tree.props['data-native-filmjournal-favorites'],'v1');
 assert.equal(nodes(f.tree,n=>n.props.href==='/dashboard').length,0,'Native43 overview uses the owner header Home action');
 assert.equal(nodes(f.tree,n=>n.type==='button'&&n.props['aria-pressed']===true).length,2);
 const selector=nodes(f.tree,n=>n.type==='browse-select')[0];selector.props.onChange('creator');await f.settle();assert.ok(f.text.includes('Crew member'));assert.ok(!f.text.includes('Own saved item'));assert.equal(f.calls.length,1);
 selector.props.onChange('all');await f.settle();f.remove();await f.settle();assert.ok(!f.text.includes('Own saved item'));assert.ok(f.text.includes('Crew member'));assert.deepEqual(JSON.parse(f.calls.at(-1).init.body),{listing_id:'offer',action:'remove'});
});
for(const simpleApp of [false,true])test(`non-Native43 favorites preserve old presentation: simple=${simpleApp}`,async t=>{
 const f=fixture(async()=>response({favorites:[item()]}),{simpleApp,filmjournal:false});t.after(()=>f.dispose());await f.settle();assert.equal(f.tree.props['data-native-filmjournal-favorites'],undefined);assert.equal(nodes(f.tree,n=>n.props.href==='/dashboard').length,1);assert.equal(nodes(f.tree,n=>n.type==='button'&&n.props['aria-pressed']!==undefined).length,0);assert.equal(nodes(f.tree,n=>n.type===(simpleApp?'icon-Star':'icon-Trash2')).length,1);
});

const mismatchSession={id:'owner-session',status:'active',user:{id:'different'}};
test('Native43 favorites do not read during mismatch and hide retained rows immediately',async t=>{
 const f=fixture(async()=>response({favorites:[item()]}),{filmjournal:true});t.after(()=>f.dispose());f.session(mismatchSession);await f.settle();assert.equal(f.calls.length,0);assert.ok(!f.text.includes('Own saved item'));
 f.session(undefined);await f.settle();assert.ok(f.text.includes('Own saved item'));const stale=nodes(f.tree,n=>n.type==='button'&&n.props['aria-pressed']===true)[0];
 f.session(mismatchSession);assert.ok(!f.text.includes('Own saved item'));stale.props.onClick();f.focus();await f.settle();assert.equal(f.calls.length,1);
});
test('Native43 favorites reject delayed reads and old removal after same-account restoration',async t=>{
 const oldRead=defer(),oldWrite=defer();let reads=0;const f=fixture(async(_u,init)=>init.method==='POST'?oldWrite.promise:++reads===2?oldRead.promise:response({favorites:[item()]}),{filmjournal:true});t.after(()=>f.dispose());await f.settle();
 f.focus();await f.settle();f.remove();f.session(mismatchSession);assert.ok(!f.text.includes('Own saved item'));await f.settle();
 f.session(undefined);assert.ok(!f.text.includes('Own saved item'),'Restoration must await its own snapshot');await f.settle();assert.ok(f.text.includes('Own saved item'));
 oldRead.resolve(response({favorites:[item('Leaked old response')]}));oldWrite.resolve(response({isFavorited:false,listingId:'offer'}));await f.settle();assert.ok(f.text.includes('Own saved item'));assert.ok(!f.text.includes('Leaked old response'));assert.equal(f.alerts.length,0);
});
test('Native43 guest favorites resolve to sign-in without private reads',async t=>{
 const f=fixture(()=>{throw Error('No guest reads')},{owner:null,filmjournal:true});t.after(()=>f.dispose());await f.settle();assert.equal(f.calls.length,0);assert.ok(f.text.includes(translatorFor('de','Favorites')('signInHint')));
});
