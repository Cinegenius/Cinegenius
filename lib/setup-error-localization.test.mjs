import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
function load(file,imports={}) {
 const source=readFileSync(new URL(file,import.meta.url),'utf8');
 const module={exports:{}};
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(id=>{assert.ok(imports[id],id);return imports[id]},module,module.exports);
 return module.exports;
}
const ui=load('./ui-error-message.ts');
const {localizeSetupError}=load('./i18n/setup-messages.ts',{'../ui-error-message':ui});
for(const file of readdirSync(new URL('../messages/',import.meta.url)).filter(x=>x.endsWith('.json'))) {
 const messages=JSON.parse(readFileSync(new URL('../messages/'+file,import.meta.url),'utf8'));
 const t=key=>messages.setup[key];
 test(`${file}: actual API validation copy survives setup error rendering`,()=>{
  for(const error of [messages.System.m_10cf186e7bfb,messages.System.m_ad57e76d7073,messages.System.requestFailed,messages.responsiblePerson.required,messages.ProfileLinks.invalid]) {
   assert.ok(error);
   assert.equal(localizeSetupError(ui.uiErrorMessage(new Error(error),t('requestError')),t),error);
  }
  assert.equal(localizeSetupError('Bitte gib den Namen deiner Firma ein.',t),t('companyNameRequired'));
  for(const error of ['TypeError: Failed to fetch','Failed to fetch','PGRST204','23505','HTTP 503',''])assert.equal(localizeSetupError(error,t),t('requestError'));
 });
}
