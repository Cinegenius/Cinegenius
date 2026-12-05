import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {emptyAppContent,validateAppContent} from './app-catalog.ts';

function fixture({visible=true,privacyError=false,dbError=false}={}){
 const calls=[],checks=[];
 const mocks={'server-only':{},'@/lib/db':{db:{rpc:async(...args)=>{calls.push(args);return {data:{rows:[{id:'approved'}],total:1},error:dbError?{}:null};}}},'@/lib/profile-privacy-server':{profileAccessFor:async(ids,viewer,options)=>{checks.push({ids,viewer,options});if(privacyError)throw Error('privacy_unavailable');return new Map(ids.map(id=>[id,{profile:visible}]));}}};
 const m={exports:{}};
 new Function('require','module','exports',ts.transpileModule(readFileSync(new URL('./app-profile-server.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(key=>{if(!(key in mocks))throw Error(key);return mocks[key];},m,m.exports);
 return {...m.exports,calls,checks};
}
test('hidden personal profiles never query apps; permitted reads carry the actual current viewer',async()=>{
 const hidden=fixture({visible:false});assert.deepEqual(await hidden.profileApps({userId:'owner',viewerId:'visitor'}),{rows:[],total:0});assert.equal(hidden.calls.length,0);
 const f=fixture();await f.profileApps({userId:'owner',viewerId:'visitor'});await f.profileApps({userId:'owner',viewerId:null});assert.deepEqual(f.checks.map(v=>v.viewer),['visitor',null]);assert.equal(f.calls.length,2);assert.deepEqual(f.calls[0],['app_catalog_profile',{p_user:'owner',p_company:null}]);assert.equal(f.checks[0].options.throwOnError,true);
});
test('privacy failures fail closed and database failures are not empty successful reads',async()=>{const f=fixture({privacyError:true});await assert.rejects(()=>f.profileApps({userId:'owner',viewerId:null}));assert.equal(f.calls.length,0);await assert.rejects(()=>fixture({dbError:true}).profileApps({companyId:'company'}));});
test('company shelf relies on independent current company authorization, not a personal Ghost profile',async()=>{const f=fixture({visible:false});await f.profileApps({companyId:'company'});assert.equal(f.checks.length,0);assert.deepEqual(f.calls,[['app_catalog_profile',{p_user:null,p_company:'company'}]]);});
test('new entries explicitly default to own profile but old entries without a selection are not silently associated',()=>{assert.deepEqual(emptyAppContent().profileAssociation,{kind:'person'});const legacy=emptyAppContent();delete legacy.profileAssociation;assert.equal(validateAppContent(legacy).content.profileAssociation,null);for(const choice of [null,{kind:'person'},{kind:'company',companyId:'c0000000-0000-4000-8000-000000000001'}])assert.deepEqual(validateAppContent({...legacy,profileAssociation:choice}).content.profileAssociation,choice);});
test('untrusted profile IDs or unknown fields cannot enter saved or restored form content',()=>{for(const choice of [{kind:'person',userId:'other'},{kind:'company',companyId:'invalid'},{kind:'company',companyId:'c0000000-0000-4000-8000-000000000001',other:true},[],true,'person'])assert.equal(validateAppContent({...emptyAppContent(),profileAssociation:choice}).field,'profileAssociation');});
