import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextResponse} from 'next/server.js';
import {profileAccess,projectProfilePrivacy,DEFAULT_PRIVACY,USER_SETTINGS_COLUMNS} from './profile-privacy.ts';

test('cached presence pings no longer read identities or write activity',async()=>{
 const source=readFileSync(new URL('../app/api/presence/route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(name=>{
  assert.equal(name,'next/server','retired endpoint must not read auth, database or other services');
  return {NextResponse};
 },mod,mod.exports);
 for(let i=0;i<3;i++){
  const response=await mod.exports.POST();
  assert.equal(response.status,204);assert.equal(await response.text(),'');
  assert.match(response.headers.get('cache-control'),/no-store/);
 }
});
test('historical activity cannot be exposed by old settings, owner access or cached permissions',()=>{
 const record={display_name:'Synthetic member',last_seen_at:'2026-12-01T12:34:56Z',last_active_at:'2026-12-01T12:34:56Z'};
 for(const audience of ['public','members','friends','hidden'])for(const viewer of [null,'member','friend','owner']){
  const access=profileAccess({activity_visibility:audience},'owner',viewer,viewer==='friend');
  assert.equal(access.activity,false);
  for(const permission of [access,{...access,activity:true}]){
   const result=projectProfilePrivacy(record,permission);
   assert.equal(result.last_seen_at,null);assert.equal(result.last_active_at,null);
   assert.equal(result.display_name,record.display_name);
  }
 }
 assert.equal(record.last_seen_at,'2026-12-01T12:34:56Z');
 assert.equal(Object.hasOwn(DEFAULT_PRIVACY,'activity_visibility'),false);
 assert.equal(USER_SETTINGS_COLUMNS.includes('activity_visibility'),false);
});
