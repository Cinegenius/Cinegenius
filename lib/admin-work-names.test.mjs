import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
function fixture(fail=false){
 const queries=[],lookups=[];
 const tables={service_profiles:[{user_id:'user_named',display_name:'Team name'}],profiles:[{user_id:'user_named',display_name:'Public name'},{user_id:'user_public',display_name:'Profile name'},{user_id:'private-other',display_name:'UNRELATED PERSON'}]};
 const db={from:table=>({select:fields=>({in:async(key,ids)=>{queries.push({table,fields,key,ids});return{data:tables[table].filter(r=>ids.includes(r.user_id)),error:fail?{}:null};}})})};
 const mocks={'server-only':{},'./db':{db},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUserList:async p=>{lookups.push(p);if(fail)throw Error('Secret');return{data:p.userId.map(id=>({id,firstName:'Verified',lastName:'Name',emailAddresses:[{emailAddress:'PRIVATE@example.test'}]}))};}}})}};
 const code=ts.transpileModule(readFileSync(new URL('./admin-work-server.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new vm.Script('(function(require,module,exports){'+code+'\n})').runInNewContext({console})(name=>mocks[name],mod,mod.exports);return{...mod.exports,queries,lookups};
}
test('history names use authorized batches, prefer staff name, and never return addresses or extra profiles',async()=>{
 const f=fixture(),r=await f.workNames(['user_named','user_public','user_missing','user_missing',null,'deleted-account']);
 assert.equal(r.names.get('user_named'),'Team name');assert.equal(r.names.get('user_public'),'Profile name');assert.equal(r.names.get('user_missing'),'Verified Name');assert.equal(r.names.size,3);assert.equal(r.unavailable,false);
 assert.deepEqual([...f.lookups[0].userId],['user_missing']);assert.ok(f.queries.every(q=>q.fields==='user_id,display_name'&&!q.ids.includes('deleted-account')));assert.doesNotMatch(JSON.stringify([...r.names]),/PRIVATE|UNRELATED/);
});
test('identity failure returns available names with explicit partial flag, rather than fabricated names',async()=>{const f=fixture(true),r=await f.workNames(['user_named','user_missing']);assert.equal(r.names.get('user_named'),'Team name');assert.equal(r.names.has('user_missing'),false);assert.equal(r.unavailable,true);});
test('empty and erased actors trigger no identity or profile reads',async()=>{const f=fixture(),r=await f.workNames([null,'deleted-account']);assert.equal(r.names.size,0);assert.equal(f.queries.length,0);assert.equal(f.lookups.length,0);});
