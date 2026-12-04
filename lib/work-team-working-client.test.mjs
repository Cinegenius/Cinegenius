import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript'),cache=new Map();
function load(file){if(cache.has(file))return cache.get(file);if(file.endsWith('.json'))return JSON.parse(readFileSync(resolve(file),'utf8'));const m={exports:{}};cache.set(file,m.exports);const code=ts.transpileModule(readFileSync(resolve(file),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(n=>n.startsWith('.')?load(resolve(dirname(file),n)+'.ts'):require(n),m,m.exports);return m.exports;}
const {readWorkingTeamListing,validWorkingTeamFile}=load('lib/work-team-working-client.ts');
const {nativeWorkTeamContainer,postNativeWorkTeamWorkingDocument}=load('lib/native-work-team-container.ts');
const team='a0000000-0000-4000-8000-000000000001',folder='a0000000-0000-4000-8000-000000000002',file='a0000000-0000-4000-8000-000000000003',version='a0000000-0000-4000-8000-000000000004',account='user_SyntheticAuthor';
const row=()=>({id:file,teamId:team,folderId:folder,name:'Synthetic.cgwork',title:'Complete synthetic work',revision:2,versionId:version,mime:'application/vnd.cinegenius.team-working+json',size:1200,sha256:'a'.repeat(64),uploadedBy:account,updatedAt:'2026-12-03T22:00:00Z',trashedAt:null,tool:'continuity',createdBy:account,lastEditedBy:'user_SyntheticColleague',createdByName:'Synthetic author',lastEditedByName:'Synthetic colleague'});
const listing=()=>({version:1,accountId:account,teamId:team,teamRevision:3,filesRevision:7,role:'member',folders:[{id:folder,revision:1,name:'Continuity',parentId:null,tool:'continuity',usesToolLabel:true,live:true}],files:[row()],nextCursor:null});
test('shared working metadata keeps original creator independent of last editor and rejects foreign/extra authority',()=>{
 assert.ok(validWorkingTeamFile(row(),team));assert.equal(readWorkingTeamListing(listing(),account,team).files[0].createdBy,account);
 for(const changed of [{uploadedBy:'user_SyntheticColleague'},{teamId:folder},{mime:'text/html'},{href:'https://foreign.invalid'},{title:''},{sha256:'bad'},{createdByName:'bad\u202ename'}])assert.equal(validWorkingTeamFile({...row(),...changed},team),false);
 assert.throws(()=>readWorkingTeamListing({...listing(),accountId:'user_Foreign'},account,team));
});
test('folder cycles duplicates and cross-page cursor cannot be treated as current selected metadata',()=>{
 for(const change of [{folders:[...listing().folders,...listing().folders]},{folders:[{...listing().folders[0],parentId:folder}]},{files:[row(),row()]},{nextCursor:version},{folders:[{...listing().folders[0],live:false}]}])assert.throws(()=>readWorkingTeamListing({...listing(),...change},account,team));
});
test('native open is explicit opt-in, exact original reader and current lease; metadata contains no URL',()=>{
 const original=globalThis.window,calls=[],cap={version:1,nonce:version,leaseId:file,accountId:account,teamId:team,linking:false,files:'v1',documents:'v1',workingDocuments:'v1'};
 try{
  globalThis.window={__cgNativeWorkTeamContainer:cap,webkit:{messageHandlers:{cinegeniusWorkTeamContainer:{postMessage:v=>calls.push(v)}}}};
  assert.equal(nativeWorkTeamContainer(),cap);assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,row()),true);assert.equal(calls.length,1);assert.equal(calls[0].action,'openWorkingDocument');assert.deepEqual(Object.keys(calls[0]).sort(),['version','nonce','leaseId','accountId','action','teamId','file'].sort());
  window.__cgNativeWorkTeamLease=folder;assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,row()),false);
  window.__cgNativeWorkTeamLease=file;cap.workingDocuments='v2';assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,row()),false);delete cap.workingDocuments;assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,row()),false);
  cap.workingDocuments='v1';assert.equal(postNativeWorkTeamWorkingDocument({...cap},file,team,row()),false);cap.linking=true;assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,row()),false);cap.linking=false;
  assert.equal(postNativeWorkTeamWorkingDocument(cap,file,team,{...row(),url:'https://foreign.invalid'}),false);assert.equal(calls.length,1);
 }finally{if(original===undefined)delete globalThis.window;else globalThis.window=original;}
});
