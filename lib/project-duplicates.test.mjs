import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as series from './project-series.ts';
const require=createRequire(import.meta.url),{NextRequest,NextResponse}=require('next/server');
const id='10000000-0000-4000-8000-000000000001';
function load(file,mocks){const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),mod,mod.exports);return mod.exports}
const rules=load('./project-duplicates.ts',{'@/lib/project-series':series});
test('candidate parsing preserves explicit production identity and rejects malformed lookup inputs',()=>{
 assert.deepEqual(rules.projectDuplicateCandidate({title:' Die Chefin ',type:'Serie',year:'2026',series_parent_id:id,episode_title:' Die Zeugin ',season_number:'2',episode_number:'5'}),{title:'Die Chefin',type:'Serie',year:2026,series_parent_id:id,episode_title:'Die Zeugin',season_number:2,episode_number:5});
 for(const value of [{title:''},{title:'x',year:'bad'},{title:'x',year:'2026.5'},{title:'x',year:'1799'},{title:'x',type:[]},{title:'x',type:'Serie',series_parent_id:'forged'},{title:'x',type:'Serie',season_number:0}])assert.equal(rules.projectDuplicateCandidate(value),null);
 assert.equal(rules.projectDuplicateCandidate({title:'Title',type:'Film',series_parent_id:id}).series_parent_id,null);
 assert.equal(rules.isProjectDuplicateError({code:'PT409',message:'project_duplicate'}),true);
 assert.ok(rules.isProjectDuplicateError({code:'23505',message:'violates "projects_creation_identity_unique"'}));
 assert.ok(rules.isProjectDuplicateError({code:'23505',message:'violates projects_series_episode_number_unique'}));
 assert.ok(!rules.isProjectDuplicateError({code:'PT409',message:'revision_changed'}));
 assert.ok(!rules.isProjectDuplicateError({code:'23505',message:'another_constraint'}));
});
test('server lookup queries only the normalized candidate and projects no private data',async()=>{
 const calls=[];let result={data:[{id,title:'Die Chefin',type:'Serie',year:2026,series_parent_id:null,episode_title:null,season_number:null,episode_number:5,created_by:'private',metadata:{secret:'private'}}],error:null};
 const api=load('./project-duplicates-server.ts',{'@/lib/project-duplicates':rules,'@/lib/db':{db:{rpc:async(name,args)=>{calls.push({name,args});return result}}}});
 assert.deepEqual(await api.findProjectDuplicates({title:' Die Chefin ',type:'Serie',year:'2026',owner:'forged'}),[{id,title:'Die Chefin',type:'Serie',year:2026,series_parent_id:null,episode_title:null,season_number:null,episode_number:5}]);
 assert.equal(calls[0].name,'find_project_duplicates_v2');assert.equal(calls[0].args.p_candidate.owner,undefined);
 for(const failure of [{error:{code:'error'},data:[]},{error:null,data:null}]){result=failure;await assert.rejects(api.findProjectDuplicates({title:'Title'}));}
 const count=calls.length;assert.deepEqual(await api.findProjectDuplicates({title:''}),[]);assert.equal(calls.length,count);
});
test('match endpoint requires authentication and fails closed without exposing provider failures or caching identities',async()=>{
 let allowed=false,failed=false;const calls=[];
 const api=load('../app/api/projects/matches/route.ts',{'@/lib/project-duplicates':rules,'@/lib/project-duplicates-server':{findProjectDuplicates:async value=>{calls.push(value);if(failed)throw Error('private provider stack');return [{id,title:'Die Chefin'}]}},'@/lib/auth':{requireAuth:async()=>allowed?{userId:'owner'}:NextResponse.json({}, {status:401})},'next-intl/server':{getTranslations:async()=>key=>key}});
 const req=new NextRequest('https://fixture.invalid/api/projects/matches?title=Die+Chefin&type=Serie&year=2026');
 assert.equal((await api.GET(req)).status,401);assert.equal(calls.length,0);allowed=true;
 const response=await api.GET(req);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.deepEqual((await response.json()).projects,[{id,title:'Die Chefin'}]);
 failed=true;const failure=await api.GET(req);assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private|provider|stack/);
 const invalid=await api.GET(new NextRequest('https://fixture.invalid/api/projects/matches?title=Title&year=bad'));assert.equal(invalid.status,200);assert.deepEqual((await invalid.json()).projects,[]);assert.equal(calls.length,2);
});
