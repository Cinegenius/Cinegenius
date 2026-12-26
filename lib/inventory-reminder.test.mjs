import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as turn } from "node:timers/promises";
import { createRequire } from "node:module";
import React from "react";
import ts from "typescript";

const source = readFileSync(new URL("./use-inventory-reminder.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture() {
  const calls = [], timers = new Map();
  let tick = 0;
  const clock = {now: () => tick, parse: Date.parse};
  const window = Object.assign(new EventTarget(), {
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  const document = Object.assign(new EventTarget(), {visibilityState:"visible"});
  const fetch = (url, init) => new Promise(resolve => {
    calls.push({url, init, reply: (scopes, account = "A") => resolve(Response.json({account, scopes}))});
  });
  let auth, session;
  const mocks = {
    "@/lib/public-session": {useAuth: () => auth, useSession: () => ({session})},
    react: {useCallback: fn => fn, useSyncExternalStore: (subscribe, snapshot, server) => {
      assert.equal(server(), null);
      return {stop: subscribe(() => {}), snapshot};
    }},
  };
  const mod = {exports:{}};
  new Function("module","exports","require","window","document","navigator","Date","fetch",compiled)(
    mod, mod.exports, name => mocks[name], window, document, {onLine:true}, clock, fetch);
  return {
    calls, timers,
    open(userId = "A", sessionId = "first", sessionOwner = userId, active = true) {
      auth = {userId, sessionId, isSignedIn:!!userId, isLoaded:true};
      session = {user:{id:sessionOwner}, id: sessionId, status:active ? "active" : "expired"};
      return mod.exports.useInventoryReminder();
    },
    setTime(ms) {tick = ms;},
    visible(visible) {
      document.visibilityState = visible ? "visible" : "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
    },
    reviewed() {window.dispatchEvent(new Event("cg:inventory-reviewed"));},
  };
}

test("only an active matching session requests a check, shared by inbox and header", async () => {
  const f = fixture();
  for (const args of [[null], ["A","first","B"], ["A","first","A",false], ["A",null]]) {
    const guest = f.open(...args);
    assert.equal(guest.snapshot(), null);
    guest.stop();
  }
  assert.equal(f.calls.length, 0);
  f.visible(false);
  const bell = f.open(), inbox = f.open();
  assert.equal(f.calls.length,0);
  f.visible(true);
  assert.equal(f.calls.length,1);
  const request = f.calls[0];
  assert.equal(request.url, "/api/inventory-review");
  assert.equal(request.init.cache,"no-store");
  assert.equal(request.init.redirect,"error");
  assert.equal(request.init.method ?? "GET","GET");
  request.reply([{companyId:null,due:true}]);await turn();
  assert.equal(bell.snapshot(),"/dashboard/inventory-review?personal=1");
  assert.equal(inbox.snapshot(),bell.snapshot());
  assert.deepEqual([...f.timers.values()],[86_400_000]);
  inbox.stop();f.visible(true);assert.equal(f.calls.length,1);
  bell.stop();assert.equal(f.timers.size,0);
  f.reviewed();f.visible(true);assert.equal(f.calls.length,1);
});

test("a confirmation refreshes outstanding tasks and invalidates a previous in-flight request", async () => {
  const f = fixture(), bell = f.open();
  f.calls[0].reply([{companyId:"studio",due:true},{companyId:null,due:true}]);await turn();
  assert.equal(bell.snapshot(),"/dashboard/inventory-review");
  f.reviewed();
  assert.equal(bell.snapshot(),null);
  f.reviewed();
  assert.equal(f.calls[1].init.signal.aborted,true);
  f.calls[2].reply([{companyId:"studio&x",due:true}]);await turn();
  f.calls[1].reply([{companyId:null,due:true}]);await turn();
  assert.equal(bell.snapshot(),"/dashboard/inventory-review?company=studio%26x");
  f.reviewed();f.calls[3].reply([]);await turn();
  assert.equal(bell.snapshot(),null);
  bell.stop();
});

test("wrong account responses, sign-out and session changes cannot repopulate another bell",async () => {
  const f = fixture(), a = f.open(), b = f.open("B","second");
  f.calls[0].reply([{companyId:"studio",due:true}]);f.calls[1].reply([{companyId:"studio",due:true}]);await turn();
  assert.equal(a.snapshot(),"/dashboard/inventory-review?company=studio");
  assert.equal(b.snapshot(),null);
  const next = f.open("A","third");
  assert.equal(next.snapshot(),null);
  next.stop();assert.equal(f.calls[2].init.signal.aborted,true);
  const fresh = f.open("A","third");
  f.calls[2].reply([{companyId:"studio",due:true}]);await turn();
  assert.equal(fresh.snapshot(),null);
  a.stop();b.stop();fresh.stop();
});

test("visible stale tabs wake up at the upcoming review and do not poll on every focus",async () => {
  const f = fixture(), bell = f.open();
  f.calls[0].reply([{companyId:null,due:false,dueAt:new Date(600_000).toISOString()}]);await turn();
  assert.equal(bell.snapshot(),null);
  assert.deepEqual([...f.timers.values()],[600_000]);
  f.setTime(599_999);f.visible(true);assert.equal(f.calls.length,1);
  f.visible(false);f.setTime(600_000);[...f.timers.keys()][0]();assert.equal(f.calls.length,1);
  f.visible(true);assert.equal(f.calls.length,2);
  f.calls[1].reply([{companyId:null,due:true}]);await turn();
  assert.equal(bell.snapshot(),"/dashboard/inventory-review?personal=1");
  bell.stop();
});

test("the Fundus links to its own review only with a shared or published piece", () => {
  const require = createRequire(import.meta.url);
  const page = readFileSync(new URL("../app/dashboard/fundus/page.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(page + "\nexport { InventoryManager };", {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
  }).outputText;
  function hasReview(visibility,published) {
    let state = 0;
    const mocks = {
      "next/link":{default:"a"}, "next-intl":{useTranslations:()=>key=>key},
      "@clerk/nextjs":{}, "@/components/MediaImage":{}, "@/components/fundus/FundusEditor":{},
      "@/lib/marketplace-offer":{}, "@/components/fundus/FundusSections":{sections:{costume:{Icon:"span"}}},
      "@/lib/fundus":{FUNDUS_KINDS:["costume"]},
      react:{useEffect(){},useState:initial=>[state++ ? initial : {items:[{kind:"costume",visibility,published}]}]},
    };
    const mod = {exports:{}};
    new Function("module","exports","require",code)(mod,mod.exports,name=>mocks[name]??require(name));
    const tree = mod.exports.InventoryManager({account:"A"});
    function containsLink(node) {
      return React.isValidElement(node) && (node.props.href==="/dashboard/inventory-review?personal=1"
        || React.Children.toArray(node.props.children).some(containsLink));
    }
    return containsLink(tree);
  }
  assert.equal(hasReview("private",false),false);
  assert.equal(hasReview("marketplace",false),false);
  assert.equal(hasReview("marketplace",true),true);
  assert.equal(hasReview("profile",false),true);
});
