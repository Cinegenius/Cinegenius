import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import React from "react";
import * as jsx from "react/jsx-runtime";
import {renderToStaticMarkup} from "react-dom/server";
import {NextIntlClientProvider} from "next-intl";
import * as intl from "next-intl";
import * as icons from "lucide-react";
import ts from "typescript";
import {SUPPORTED_LOCALES} from "./i18n/locales.ts";
import {messagesFor} from "./i18n-test-fixture.mjs";

function component(name, account=null) {
  const source=readFileSync(new URL("../components/"+name+".tsx",import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{
    target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX,
  }}).outputText;
  const mocks={
    react:React,"react/jsx-runtime":jsx,"next-intl":intl,"lucide-react":icons,
    "next/link":{default:({href,children})=>React.createElement("a",{href},children)},
    "./NewsDirectoryContent.module.css":{default:{invitation:"invitation"}},
    "@/lib/public-session":{useAuth:()=>({isSignedIn:!!account,userId:account})},
  };
  const output={};
  new Function("require","exports",code)(key=>{assert.ok(Object.hasOwn(mocks,key),key);return mocks[key];},output);
  return output.default;
}

test("completed setup offers Spotlight directly, saved profiles can revisit it and News keeps a separate link",()=>{
  const Invitation=component("FocusInvitation");
  const MemberNews=component("organizations/NewsMemberInvitation","member");
  const GuestNews=component("organizations/NewsMemberInvitation");
  for (const locale of SUPPORTED_LOCALES) {
    const {FocusInvitation,Focus}=messagesFor(locale);
    const render=(element,props={})=>renderToStaticMarkup(React.createElement(NextIntlClientProvider,
      {locale,messages:{FocusInvitation,Focus},timeZone:"UTC",onError(error){throw error;}}, React.createElement(element,props)));
    const setup=render(Invitation,{setup:true});
    const intro=renderToStaticMarkup(React.createElement("p",null,Focus.tagline)).slice(3,-4);
    assert.ok(setup.includes(intro) && render(Invitation).includes(intro),locale);
    assert.doesNotMatch(setup, /text-balance/);
    assert.match(setup,/href="\/spotlight"/);
    assert.match(setup,/href="\/spotlight\/einreichen"/);
    assert.ok(setup.includes("Spotlight"));
    assert.match(setup,/<button type="button"/);
    assert.doesNotMatch(setup,/<form|<textarea|Journal/);
    const profile=render(Invitation,{collapsed:true});
    assert.match(profile,/aria-expanded="false"/);
    assert.ok(profile.includes("Spotlight"));
    assert.doesNotMatch(profile,/href=/);
    const news=render(MemberNews);
    assert.match(news,/href="\/spotlight"/);
    assert.doesNotMatch(news,/einreichen|<form|<textarea/);
    assert.equal(render(GuestNews),"");
  }
});
