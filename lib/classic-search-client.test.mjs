import test from 'node:test';
import assert from 'node:assert/strict';
import {readClassicResolution,classicSearchFailure,readClassicGroups} from './classic-search-client.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {translatorFor} from './i18n-test-fixture.mjs';
const input={version:1,mode:'terms',text:'Godox F800R',area:'marketplace'};
const plan={version:2,searches:[{area:'marketplace',query:input.text,department:'',places:[]}]};
const response=(patch={})=>({version:1,accountId:'test-a',locale:'de',input,status:'ready',plan,...patch});
for(const locale of SUPPORTED_LOCALES)test(`classic envelope and six actual translated controls: ${locale}`,()=>{
 const read=readClassicResolution(response({locale}),'test-a',locale,input);assert.deepEqual(read,{status:'ready',plan});
 const t=translatorFor(locale,'UnifiedSearch.classic');for(const key of ['placeholder','choose_terms','choose_place','choose_scope','limits','rateLimited'])assert.ok(t(key).length>5);
});
test('reject crossed account/language/input and malformed plans; never silently use terms',()=>{
 for(const patch of [{accountId:'test-b'},{locale:'en'},{input:{...input,text:'Lampe'}},{input:{...input,extra:true}},{version:2},{plan:{version:2,searches:[]}},{status:'anything'}])assert.equal(readClassicResolution(response(patch),'test-a','de',input),null);
 for(const reason of ['choose_terms','choose_place','choose_scope'])assert.deepEqual(readClassicResolution(response({status:'needs_selection',reason,plan:undefined}),'test-a','de',input),{status:'needs_selection',reason});
 assert.equal(readClassicResolution(response({status:'needs_selection',reason:'choose_terms'}),'test-a','de',input),null);
});
test('proxy status works without JSON or provider error keys',()=>{
 for(const [code,expected] of [[401,'unauthorized'],[403,'unauthorized'],[429,'rate_limited'],[400,'invalid'],[413,'invalid'],[408,'unavailable'],[503,'unavailable']])assert.equal(classicSearchFailure(code),expected);
});
test('result envelope rejects malformed groups while accepting zero results and existing map/cursor metadata',()=>{
 const group={area:'marketplace',wishIndex:0,label:'Test',results:[],nextOffset:null,totalCount:0};
 assert.deepEqual(readClassicGroups({groups:[group],mapGroups:[group]}),{groups:[group],mapGroups:[group]});
 assert.deepEqual(readClassicGroups({groups:[]}),{groups:[]});
 for(const data of [{groups:null},{groups:[{...group,results:{}}]},{groups:[{...group,wishIndex:6}]},{groups:[{...group,area:'fake'}]},{groups:[],mapGroups:'bad'}])assert.equal(readClassicGroups(data),null);
});
