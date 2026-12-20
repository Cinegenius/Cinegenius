import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import {intlClientFor} from './i18n-test-fixture.mjs';

const js = ts.transpileModule(readFileSync(new URL('../components/organizations/NewsBookmarks.tsx',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
}).outputText;

function fixture() {
  const values=new Map(), savedEvents=[], hooks={error:false};
  const deps={
    'react/jsx-runtime':jsx, 'next/link':{default:'a'}, 'next-intl':intlClientFor('de'),
    'lucide-react':{Bookmark:'icon',X:'icon'}, './NewsEditorial.module.css':{default:{}},
    react:{useState:()=>[hooks.error,next=>{hooks.error=next;}], useRef:()=>({current:null}),
      useSyncExternalStore:(_,get)=>get()},
  };
  const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  const module={exports:{}};
  new Function('require','module','exports','localStorage','window',js)(name=>{
    assert.ok(Object.hasOwn(deps,name),name);return deps[name];
  },module,module.exports,storage,{dispatchEvent:e=>savedEvents.push(e.type)});
  const render=(article,scope='cg_news_country_guest')=>module.exports.default({scope,article});
  return {render,storage,values,savedEvents};
}

const a={href:'/news/cinegenius/first',title:'A'},b={href:'/news/studio/second',title:'B'};
const button=element=>element.props.children[0];
const links=element=>element.props.children[1].props.children[2];

test('bookmarks are isolated by reader, survive navigation and remove the last stored key',()=>{
  const {values,render,savedEvents}=fixture();
  assert.equal(button(render(a)).props['aria-pressed'],false);
  assert.equal(values.size,0);
  button(render(a)).props.onClick();
  assert.equal(button(render(a)).props['aria-pressed'],true);
  assert.equal(button(render(a,'cg_news_country_1234567890abcdef')).props['aria-pressed'],false);
  button(render(b)).props.onClick();
  assert.deepEqual(links(render()).map(row=>row.props.children[0].props.href),[b.href,a.href]);
  links(render())[0].props.children[1].props.onClick();
  button(render(a)).props.onClick();
  assert.equal(values.size,0);
  assert.equal(savedEvents.length,4);
});

test('only local news destinations are restored, malformed storage does not break the page',()=>{
  const {values,render}=fixture();
  const key='cg:news:saved:cg_news_country_guest';
  values.set(key,'{');
  assert.deepEqual(links(render()),[]);
  const attempts=['//external.example','/news/test/../admin','/news/test/%2e%2e','/news/../admin','/news/test/bad?x=1','/news/a/b#fragment'];
  values.set(key,JSON.stringify([null,{},a,...attempts.map(href=>({href,title:'Invalid'}))]));
  assert.deepEqual(links(render()).map(row=>row.props.children[0].props.href),[a.href]);
});

test('blocked browser storage surfaces an error without claiming a save',()=>{
  const {render,storage}=fixture();
  storage.setItem=()=>{throw new Error('blocked')};
  button(render(a)).props.onClick();
  assert.equal(button(render(a)).props['aria-pressed'],false);
  assert.equal(render(a).props.children[1].props.role,'alert');
});
