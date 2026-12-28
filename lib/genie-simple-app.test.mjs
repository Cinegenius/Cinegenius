import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {nativeSimpleAppSnapshot} from './native-simple-app.ts';

const require=createRequire(import.meta.url);
const code=ts.transpileModule(readFileSync(new URL('../components/Genie.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;

function render(t,{path='/search',capability,appearance='app',marker='v1',mode='floating',nativeOwned=false,webChatPaused=false}={}) {
  const original=Object.fromEntries(['window','document'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  Object.defineProperty(globalThis,'window',{configurable:true,value:capability===undefined?{}:{__cgNativeSimpleApp:capability}});
  Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{getAttribute:n=>n==='data-cg-native-community-appearance'?appearance:n==='data-cg-native-simple-app'?marker:null}}});
  t.after(()=>{for(const [k,v] of Object.entries(original)){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}});
  const published=[];
  const mocks={
    react:{...React,useSyncExternalStore:()=>false},
    'next/dynamic':{default:()=>()=>null},'next/navigation':{usePathname:()=>path},
    '@/lib/public-session':{useAuth:()=>({isLoaded:true,isSignedIn:false}),useSession:()=>({isLoaded:true,session:null})},
    'next-intl':{useTranslations:()=>key=>key},
    '@/lib/use-native-simple-app':{useNativeSimpleApp:nativeSimpleAppSnapshot,useNativeFilmjournal:()=>false},
    '@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>appearance==='app'},
    '@/lib/native-app-boot-readiness':{nativeBootSession:()=> 'guest'},
    '@/lib/use-native-shared-genie':{useNativeSharedGenieOwner:()=>nativeOwned,useNativeEmbeddedGenie:()=>false,useNativeSharedGenie:value=>published.push(value)},
    '@/lib/native-work-browser-container':{},'@/lib/native-work-team-container':{},
    '@/lib/genie-conversation':{},'@/lib/app-guide':{},
    './GenieWelcome':{default:({enabled})=>enabled?React.createElement('aside',{'data-test-welcome':true}):null},
    './GenieLauncher':{default:({children})=>React.createElement('div',null,children)},
    './GenieAppGuide':{default:()=>null},'./GenieMark':{default:()=>React.createElement('svg')},
    './Genie.module.css':{default:new Proxy({},{get:(_o,k)=>String(k)})},
  };
  const mod={exports:{}};new Function('require','module','exports',code)(n=>n in mocks?mocks[n]:require(n),mod,mod.exports);
  return {html:renderToStaticMarkup(React.createElement(mod.exports.default,{mode,webChatPaused})),published};
}

test('the actual global owner removes only the simple app floating entry and welcome',t=>{
  const result=render(t,{capability:{version:1,workVisible:false}});
  assert.doesNotMatch(result.html,/data-genie-open|data-test-welcome/);
  assert.equal(result.published.at(-1).eligible,false);
});

test('the actual global owner also publishes no duplicate native floating launcher',t=>{
  const result=render(t,{capability:{version:1,workVisible:false},nativeOwned:true});
  assert.equal(result.published.at(-1).enabled,true);
  assert.equal(result.published.at(-1).eligible,false);
});

for(const [name,options] of [
  ['ordinary website',{appearance:null,marker:null}],
  ['older app',{}],
  ['missing app marker',{capability:{version:1,workVisible:false},appearance:null}],
  ['missing simple marker',{capability:{version:1,workVisible:false},marker:null}],
  ['wrong version',{capability:{version:2,workVisible:false}}],
  ['unexpected property',{capability:{version:1,workVisible:false,extra:true}}],
])test(`${name} retains the existing floating entry`,t=>{
  const result=render(t,options);assert.match(result.html,/data-genie-open/);assert.equal(result.published.at(-1).eligible,true);
});

test('explicit tool access remains available in simple app presentation',t=>{
  const result=render(t,{capability:{version:1,workVisible:false},mode:'tool'});
  assert.match(result.html,/class="toolLauncher"/);assert.equal(result.published.at(-1).enabled,false);
});

for (const path of ['/sign-in','/sign-in/provider','/sign-in/tasks/setup-mfa','/sign-up']) {
  test('authentication controls stay clear of the floating launcher on '+path,t=>{
    const result=render(t,{path,appearance:null,marker:null});
    assert.equal(result.published.at(-1).eligible,false);
    assert.doesNotMatch(result.html,/data-genie-open|data-test-welcome/);
  });
}

for (const mode of ['floating','tool']) {
  test('web chat trial suppresses the entire '+mode+' presentation', t => {
    const result=render(t,{appearance:null,marker:null,mode,webChatPaused:true});
    assert.equal(result.html,'');
    assert.deepEqual(result.published,[]);
  });
}
test('web trial leaves the app launcher and guide owner mounted', t => {
  const result=render(t,{webChatPaused:true});
  assert.match(result.html,/data-genie-open/);
  assert.equal(result.published.at(-1).eligible,true);
});
test('web trial keeps the dedicated native owner connected', t => {
  const result=render(t,{appearance:null,nativeOwned:true,webChatPaused:true});
  assert.equal(result.published.at(-1).enabled,true);
  assert.doesNotMatch(result.html,/data-genie-open/);
});
