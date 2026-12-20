import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import * as intent from './native-filmjournal-intent.ts';
import {keywordSearchPlan} from './unified-search-intent.ts';
import * as unified from './unified-search.ts';
import {nativeBootSession} from './native-app-boot-readiness.ts';
const require=createRequire(import.meta.url);
const sentences={de:'ich will in Berlin drehen',en:'I am filming in Berlin',es:'Estoy rodando en Berlín',it:'Sto girando a Berlino',cs:'Natáčím v Berlín',hu:'Berlinben forgatok',nl:'Ik film in Berlijn','nl-BE':'Ik film in Berlijn',sv:'Jag filmar i Berlin',fr:'Je tourne à Berlin',pl:'Kręcę w Berlin','pt-PT':'Estou a filmar em Berlim','zh-Hans':'我在Berlin拍摄',ja:'ベルリンで撮影をしています',ko:'베를린에서 촬영을 하고 있어요',ru:'Я снимаю в Берлин',uk:'Я знімаю в Берлін',ar:'أريد التصوير في برلين',sw:'Nataka kurekodi filamu katika Berlin'};
for(const locale of SUPPORTED_LOCALES)test(`${locale}: a complete broad sentence offers a validated city and only explicit directory choices`,()=>{
 const choice=intent.nativeFilmjournalPlaceChoice(sentences[locale],locale);assert.ok(choice,locale);assert.equal(choice.cityId,'geonames:2950159');assert.deepEqual(choice.place,{city:'Berlin',country:'DE',continent:'',radiusKm:0});assert.ok(!('lat' in choice));
 assert.equal(intent.nativeFilmjournalAreaPlan(sentences[locale],[]),null);
 const plan=intent.nativeFilmjournalAreaPlan(sentences[locale],['crew','locations']);
 assert.deepEqual(plan.searches.map(w=>w.area),['locations','crew']);assert.deepEqual(plan.searches.map(w=>w.query),['Location','Crew']);
 assert.ok(plan.searches.every(w=>!w.department&&!w.recommended&&!w.requirements?.length&&w.places.length===1&&w.places[0].radiusKm===0));
 const href=unified.unifiedSearchHref(plan);assert.match(href,/plan=/);assert.equal(unified.decodeSearchPlan(new URL(href,'https://fixture.invalid').searchParams.get('plan')).searches.length,2);
});
test('no substring inference from hometown, negation, conditional, questions, occupations, modifiers or ambiguous geography',()=>{
 for(const q of ['我在柏林拍摄','Berlin','ich wohne in Berlin','ich will nicht in Berlin drehen','ich will in Berlin nicht drehen','ich will in Berlin drehen?','wenn ich in Berlin drehen will','Zitat: ich will in Berlin drehen','ich will in Berlin oder Hamburg drehen','ich will in Berlin und Hamburg drehen','ich will in Springfield drehen','ich will in Paris drehen','ich will in UnknownVillage drehen','ich will in Berlin mit Kamera drehen','ich will in Berlin einen Polizeifilm drehen','Kamera und Ton in Berlin','Kameramann in Berlin','I am not filming in Berlin','I am filming in Berlin where I live','ich will in Berlin drehen; kein Ton','ich will in Berlin drehen und in Hamburg wohnen','ich möchte in meiner Wohnstadt drehen'])assert.equal(intent.nativeFilmjournalPlaceChoice(q),null,q);
 assert.equal(intent.nativeFilmjournalAreaPlan(sentences.de,['jobs']),null);
 assert.equal(intent.nativeFilmjournalAreaPlan(sentences.de,['crew','locations','marketplace','companies','crew']),null);
});
test('the website interpreter retains its exact broad-production and multioccupation behavior',()=>{
 assert.deepEqual(keywordSearchPlan(sentences.de).searches.map(w=>w.query),['Production Crew','Firma','Catering','Location','Marktplatz']);
 assert.ok(keywordSearchPlan(sentences.de).searches.every(w=>w.recommended));
 assert.deepEqual(keywordSearchPlan('Kamera und Ton in Berlin').searches.map(w=>[w.area,w.query]),[['all','Kamera'],['all','Ton']]);
});
function walk(node){return !React.isValidElement(node)?[]:[node,...React.Children.toArray(node.props.children).flatMap(walk)];}
const styles=new Proxy({},{get:(_,key)=>String(key)});
const compiled=ts.transpileModule(readFileSync(new URL('../components/app/NativeFilmjournalAreaChoice.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
function fixture(locale='de',requestText=sentences.de){
 let cursor=0,slots=[],tree,owner='one',state={authLoaded:true,sessionLoaded:true,signedIn:true,userId:'one',sessionId:'session-one',session:{id:'session-one',status:'active',user:{id:'one'}}};const saved=new Map(),navigations=[];
 const hooks={...React,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value}];}};
 const mocks={react:hooks,'@clerk/nextjs':{useAuth:()=>({isLoaded:state.authLoaded,isSignedIn:state.signedIn,userId:state.userId,sessionId:state.sessionId}),useSession:()=>({isLoaded:state.sessionLoaded,session:state.session})},'next-intl':{useLocale:()=>locale,useTranslations:ns=>translatorFor(locale,ns)},'@/lib/use-form-router':{useFormRouter:()=>({push:href=>navigations.push(href)})},'@/lib/use-view-state':{useViewState:(_key,initial)=>[saved.get(owner)??initial,value=>saved.set(owner,value)]},'@/lib/native-app-boot-readiness':{nativeBootSession},'@/lib/unified-search':unified,'@/lib/native-filmjournal-intent':intent,'./NativeFilmjournalAreaChoice.module.css':{default:styles}};
 const mod={exports:{}};new Function('require','module','exports',compiled)(id=>{const value=Object.hasOwn(mocks,id)?mocks[id]:require(id);return value&&'default'in value?{__esModule:true,...value}:value},mod,mod.exports);
 const fallback=React.createElement('p',{'data-existing-interpreter':true},'Existing interpreter');
 const render=()=>{cursor=0;tree=mod.exports.default({requestText,children:fallback});return tree;};render();
 return{render,navigations,saved,get tree(){return tree},nodes:()=>walk(tree),html:()=>renderToStaticMarkup(tree),setState(next){state={...state,...next};},owner(next){owner=next},fallback};
}
for(const locale of SUPPORTED_LOCALES)test(`${locale}: real choice component starts empty, localizes four areas and preserves separate submit`,()=>{
 const f=fixture(locale);assert.equal(f.navigations.length,0);assert.equal(f.nodes().filter(n=>n.type==='button'&&n.props['aria-pressed']===false).length,4);
 assert.equal(f.nodes().find(n=>n.props.type==='submit').props.disabled,true);assert.doesNotMatch(f.html(),/data-existing-interpreter/);
 f.nodes().find(n=>n.props['aria-pressed']===false).props.onClick();f.render();
 assert.equal(f.navigations.length,0,'choosing an area cannot issue a search');
 f.nodes().find(n=>n.type==='form').props.onSubmit({preventDefault(){}});assert.equal(f.navigations.length,1);
 const plan=unified.decodeSearchPlan(new URL(f.navigations[0],'https://fixture.invalid').searchParams.get('plan'));assert.equal(plan.searches[0].area,'locations');assert.equal(plan.searches[0].places[0].city,'Berlin');
});
test('the existing interpreter is retained for nonmatching text; pending/session mismatch cannot expose or submit saved choices',()=>{
 const other=fixture('de','Ich wohne in Berlin');assert.equal(other.tree,other.fallback);
 const f=fixture();f.nodes().find(n=>n.props['aria-pressed']===false).props.onClick();f.render();assert.equal(f.saved.size,1);
 f.setState({session:{id:'wrong-session',status:'active',user:{id:'one'}}});f.render();assert.equal(f.nodes().some(n=>n.type==='form'),false);assert.doesNotMatch(f.html(),/data-native-route-ready/);assert.equal(f.navigations.length,0);
 f.owner('two');f.setState({userId:'two',sessionId:'session-two',session:{id:'session-two',status:'active',user:{id:'two'}}});f.render();assert.equal(f.nodes().filter(n=>n.props['aria-pressed']===true).length,0);assert.equal(f.nodes().find(n=>n.props.type==='submit').props.disabled,true);
 f.owner('one');f.setState({userId:'one',sessionId:'session-one',session:{id:'session-one',status:'active',user:{id:'one'}}});f.render();assert.equal(f.nodes().filter(n=>n.props['aria-pressed']===true).length,1,'same account/history can retain its own explicit choice');
});
