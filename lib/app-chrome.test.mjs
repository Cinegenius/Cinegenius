import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import {useNativeSimpleAppDecision} from './use-native-simple-app.ts';

function render(pathname, simple = false, embedded = false, realDecision = false) {
  const mocks = {
    'react': React,
    'react/jsx-runtime': jsxRuntime,
    'next/navigation': { usePathname: () => pathname },
    '@/lib/server-admin-context': {ServerAdminContext: React.createContext(null)},
    '@/components/NativeProjectBrowseMemory':{NativeProjectBrowseMemory:({children})=>children},
    '@/lib/native-work-browser-container':{nativeWorkBrowserContainerSubscribe:()=>()=>{},nativeWorkBrowserContainerAvailable:()=>embedded,nativeWorkBrowserContainerServer:()=>embedded},
    '@/lib/native-work-team-container':{nativeWorkTeamContainerSubscribe:()=>()=>{},nativeWorkTeamContainerAvailable:()=>embedded,nativeWorkTeamContainerServer:()=>embedded},
    '@/components/NavigationRestoration': { default: () => null },
    '@/components/LegalLanguageNotice': { default: () => null },
    '@/components/Navbar': { default: () => React.createElement('header', null, 'Navigation') },
    '@/components/BottomNav': { default: () => React.createElement('nav', { 'data-fixture-bottom-navigation': true }) },
    '@/components/Footer': { default: () => React.createElement('footer', null, 'Public footer') },
    '@/contexts/SiteNavigationContext': { SiteNavigationProvider: ({ children }) => children },
    '@/components/SiteNavigationMenu': { default: () => null },
    '@/lib/use-native-simple-app': {useNativeSimpleAppDecision:realDecision?useNativeSimpleAppDecision:()=>simple},
    '@/components/app/NativeWorkUnavailable':{default:({pending})=>React.createElement('h1',{'data-native-work-unavailable':pending?'pending':'v1'},'Work unavailable fixture')},
    '@/lib/use-native-app-appearance': { useNativeAppAppearance: () => simple },
    '@/lib/use-native-app-content-region': { useNativeAppContentRegion() {} },
    '@/lib/use-native-app-boot-readiness': { useNativeAppBootReadiness() {} },
    '@/components/app/NativeAppSurface.module.css': { default: {} },
    '@/components/app/NativeSimpleLook.module.css': { default: {}, __esModule: true },
  };
  const compiled = ts.transpileModule(readFileSync(new URL('../components/AppChrome.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => mocks[name], mod, mod.exports);
  return renderToStaticMarkup(React.createElement(mod.exports.default, { initialIsSignedIn: true }, React.createElement('div', null, 'Page content')));
}

test('fixed messaging workspace has no overlapping public footer; normal pages retain it', () => {
  assert.doesNotMatch(render('/messages'), /<footer/);
  assert.match(render('/messages'), /Page content/);
  assert.match(render('/messages'), /<header/);
  for (const route of ['/', '/companies', '/profile/example']) assert.match(render(route), /<footer/);
});

test('the shared shell mounts one bottom navigation across public and personal areas', () => {
  for (const route of ['/', '/creators', '/locations', '/projects', '/props', '/dashboard', '/profile', '/messages', '/notifications', '/company-dashboard']) {
    const html=render(route);
    assert.equal([...html.matchAll(/data-fixture-bottom-navigation=/g)].length, 1, route);
    assert.equal([...html.matchAll(/<nav\b/g)].length,1,'the shell has no duplicate personal navigation row: '+route);
  }
});

test('guided profile setup keeps its dedicated shell', () => {
  const html = render('/profile-setup');
  assert.match(html, /Page content/);
  assert.doesNotMatch(html, /<header|<footer|data-fixture-bottom-navigation/);
});

test('Native42 stale Work paths render no Work content while ordinary and older apps preserve it',()=>{
 for(const path of ['/work','/work/teams','/work/mail','/app/workspace','/app/workspace/fixture']){
  assert.match(render(path,true),/data-native-work-unavailable="v1"/);assert.doesNotMatch(render(path,true),/Page content/);
  assert.match(render(path,false),/Page content/);assert.doesNotMatch(render(path,false),/data-native-work-unavailable/);
 }
 for(const path of ['/workbench','/app/workspaces','/app/network','/schools']){assert.match(render(path,true),/Page content/);assert.doesNotMatch(render(path,true),/data-native-work-unavailable/)}
});

test('the Simple Work pause precedes both embedded Work container branches',()=>{
 for(const path of ['/work','/work/teams']){
  const simple=render(path,true,true);assert.match(simple,/data-native-work-unavailable="v1"/);assert.doesNotMatch(simple,/data-native-work-(browser|team)-container="v1"|Page content/);
  const legacy=render(path,false,true);assert.match(legacy,/data-native-work-(browser|team)-container="v1"/);assert.match(legacy,/Page content/);
 }
});

test('an undecided initial Work render withholds children even in both embedded containers',()=>{
 for(const path of ['/work','/work/teams','/app/workspace']) for(const embedded of [false,true]){
  const html=render(path,null,embedded);
  assert.match(html,/data-native-work-unavailable="pending"/);
  assert.doesNotMatch(html,/data-native-work-(browser|team)-container="v1"|Page content/);
 }
 assert.match(render('/app/network',null),/Page content/);
});

test('the real external-store hook withholds Work children in server HTML before any native decision',()=>{
 for(const path of ['/work','/work/teams','/app/workspace']){
  const html=render(path,false,true,true);
  assert.match(html,/data-native-work-unavailable="pending"/);
  assert.doesNotMatch(html,/Page content|data-native-work-(browser|team)-container="v1"/);
 }
 assert.match(render('/app/network',false,false,true),/Page content/);
});
