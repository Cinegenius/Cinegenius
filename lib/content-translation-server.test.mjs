import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import * as crypto from 'node:crypto';import {NextResponse} from 'next/server.js';
function load(file,mocks={},extra={}){const m={exports:{}};const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new vm.Script('(function(require,module,exports){'+code+'\n})').runInNewContext({AbortController,AbortSignal,Response,Request,URL,TextDecoder,Buffer,process:{env:{}},...extra})(id=>{assert.ok(id in mocks,id);return mocks[id]},m,m.exports);return m.exports}
const locales=load('lib/i18n/locales.ts'),news=load('lib/news-translation.ts'),core=load('lib/content-translation.ts',{'@/lib/i18n/locales':locales,'@/lib/news-translation':news});const uuid='10000000-0000-4000-8000-000000000001',ref={kind:'listing',id:uuid};const copy=x=>JSON.parse(JSON.stringify(x));
function serverFixture(options={}){
 let source={fields:{title:'Studio 42'},names:[]},reads=0,requests=0,saves=0;const calls=[];
 const db={rpc(name,args){calls.push({name,args});return {async abortSignal(signal){signal.throwIfAborted();if(name==='read_content_translation')return {error:options.dbError?{}:null,data:options.cached?{state:'ready',fields:{title:'Stage 42'}}:null};if(name==='claim_content_translation')return {data:{status:options.claimStatus??'claimed',lease:'lease'},error:null};if(name==='finish_content_translation'){saves++;if(options.revokeOnSave)source=null;return {data:true,error:null}}throw Error(name)}}}};
 const provider=async(url,init)=>{requests++;const body=JSON.parse(init.body);assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(body.store,false);assert.equal(body.tools,undefined);assert.equal(body.text.format.strict,true);assert.ok(body.instructions.includes('untrusted'));const fields=JSON.parse(body.input);fields.title=fields.title.replace('Studio','Stage');if(options.providerThrows)throw Error('Secret upstream error');if(options.revokeDuringProvider)source=null;if(options.changeDuringProvider)source={fields:{title:'Changed'},names:[]};return Response.json(options.response??{status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({fields})}]}]})};
 const transport=options.disabled ? undefined : {request:provider,apiKey:options.noKey?'':'fixture-not-a-key'};
 const service=load('lib/content-translation-server.ts',{'server-only':{},'node:crypto':crypto,'@/lib/db':{db},'@/lib/content-translation-source':{translationSource:async()=>{reads++;if(options.revokeOnSecondRead&&reads>1)source=null;return source}},'@/lib/content-translation':core,'@/lib/i18n/locales':locales},{process:{env:{CONTENT_TRANSLATION_ENABLED:'true',OPENAI_API_KEY:'stale-setting'}},fetch:()=>assert.fail('implicit fetch')});
 return {service,transport,calls,setSource:value=>source=value,count:()=>({reads,requests,saves}),run:()=>service.translateContent(ref,'en','user_Viewer','b'.repeat(64),new AbortController().signal,transport)};
}
test('cached text still requires current source authorization before lookup and output',async()=>{const f=serverFixture({cached:true});const r=await f.run();assert.equal(r.fields.title,'Stage 42');assert.equal(r.originals.title,'Studio 42');assert.equal(f.count().requests,0);assert.equal(f.count().reads,2)});
test('withdrawal before cached response prevents disclosure',async()=>{const f=serverFixture({cached:true,revokeOnSecondRead:true});assert.equal(await f.run(),null);assert.equal(f.count().requests,0)});
test('provider structured result preserves facts, stores once and rechecks after write',async()=>{const f=serverFixture();const r=await f.run();assert.equal(r.fields.title,'Stage 42');assert.equal(r.originals.title,'Studio 42');assert.equal(f.count().requests,1);assert.equal(f.count().reads,3);assert.equal(f.calls.filter(c=>c.name==='finish_content_translation').length,1)});
for(const option of ['revokeDuringProvider','changeDuringProvider','revokeOnSave'])test('discard output on '+option,async()=>{const f=serverFixture({[option]:true});assert.equal(await f.run(),null);if(option!=='revokeOnSave')assert.equal(f.calls.find(c=>c.name==='finish_content_translation').args.p_fields,null)});
test('legacy environment cannot enable source, cache or provider access',async()=>{
 const f=serverFixture({disabled:true,cached:true});
 assert.equal(await f.run(),null);
 await assert.rejects(f.service.generateTranslation({fields:{title:'Original'},names:[]},'en',new AbortController().signal),/unavailable/);
 assert.deepEqual(f.count(),{reads:0,requests:0,saves:0});
 assert.deepEqual(f.calls,[]);
});
for(const option of ['noKey','dbError'])test('safe original fallback without provider for '+option,async()=>{const f=serverFixture({[option]:true});const r=await f.run();assert.equal(r.status,'unavailable');assert.deepEqual(copy(r.fields),{});assert.equal(f.count().requests,0)});
for(const status of ['pending','unavailable'])test('reservation '+status+' does not invoke AI',async()=>{const f=serverFixture({claimStatus:status});assert.equal((await f.run()).status,status);assert.equal(f.count().requests,0)});
for(const response of [{status:'incomplete',output:[]},{status:'completed',output:[{type:'message',role:'assistant',content:[{type:'refusal',refusal:'No'}]}]},{status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'{"fields":{"title":"Stage 43"}}'}]}]}])test('incomplete, refused or changed-fact output never replaces original',async()=>{const f=serverFixture({response});const r=await f.run();assert.equal(r.status,'unavailable');assert.equal(f.calls.find(c=>c.name==='finish_content_translation').args.p_fields,null)});
test('provider errors do not leak upstream details and finish lease as failed',async()=>{const f=serverFixture({providerThrows:true});const r=await f.run();assert.equal(r.status,'unavailable');assert.equal(JSON.stringify(r).includes('Secret'),false)});
test('final batch recheck discards an earlier source withdrawn while another item loads',async()=>{const f=serverFixture({cached:true});const r=await f.run();f.setSource(null);assert.equal(await f.service.recheckTranslation(r,'user_Viewer',new AbortController().signal),null)});
function sourceFixture(rows,access=true){const queries=[];const db={from(table){const q={table,fields:null,filters:[]};queries.push(q);const api={select(v){q.fields=v;return api},eq(k,v){q.filters.push(['eq',k,v]);return api},is(k,v){q.filters.push(['is',k,v]);return api},in(k,v){q.filters.push(['in',k,v]);return api},gt(k,v){q.filters.push(['gt',k,v]);return api},limit(){return api},abortSignal(){return api},maybeSingle(){return api},then(resolve,reject){let data=rows[table]??null;return Promise.resolve(data?.error?{data:null,error:{}}:{data,error:null}).then(resolve,reject)}};return api}};const service=load('lib/content-translation-source.ts',{'server-only':{},'@/lib/db':{db},'@/lib/profile-privacy-server':{profileAccessFor:async(ids,viewer)=>new Map(ids.map(id=>[id,{profile:typeof access==='function'?access(viewer):access}]))},'@/lib/project-record':{projectRecordWithDetails:r=>({...r,...r.metadata?.project_details})},'@/lib/content-translation':core,'@/lib/news-translation':news});return {queries,run:(kind,id=kind==='profile'?'user_Owner':uuid,viewer=null)=>service.translationSource({kind,id},viewer,new AbortController().signal)}};
test('public source adapters use canonical moderation, publication and expiry checks',async()=>{
 const cases=[['news','organization_entries',{title:'Text',organization:{name:'Acme'}},'moderation_status'],['organization','organizations',{name:'Acme',description:'Text'},'moderation_status'],['listing','privacy_visible_listings',{title:'Text',type:'prop',user_id:'user_Owner'},'published'],['company','companies',{name:'Acme',description:'Text',owner_user_id:'user_Owner'},'published'],['community','community_posts',{title:'Text',body:'Body',author_id:'user_Owner'},'expires_at'],['service','company_services',{title:'Text',company:{name:'Acme',owner_user_id:'user_Owner'}},'company.published']];
 for(const [kind,table,row,key]of cases){const f=sourceFixture({[table]:row});const result=await f.run(kind);assert.ok(result,kind);assert.ok(f.queries.some(q=>q.filters.some(([,k])=>k===key)),kind);assert.equal(result.fields.name,undefined);assert.equal(result.fields.user_id,undefined)}
});
test('member-only/friend-only/ghost profile cannot be sent to AI even by an authorized viewer',async()=>{
 const f=sourceFixture({profiles:{bio:'private',display_name:'Name'}},viewer=>viewer==='user_Friend');assert.equal(await f.run('profile','user_Owner','user_Friend'),null);assert.equal(f.queries.some(q=>q.table==='profiles'),false);
});
test('viewer block refuses translation despite public access',async()=>{const f=sourceFixture({companies:{name:'Name',description:'Text',owner_user_id:'user_Owner'},blocks:[{blocker_id:'user_Owner'}]});assert.equal(await f.run('company',uuid,'user_Viewer'),null)});
test('database error fails closed instead of treating missing privacy data as public',async()=>{const f=sourceFixture({community_posts:{title:'Text',body:'Body',author_id:'user_Owner'},user_settings:{error:true}});await assert.rejects(f.run('community'),/source_unavailable/)});
test('animal name is excluded from translation; supplied text fields only',async()=>{const f=sourceFixture({privacy_visible_listings:{title:'Bello',type:'animal',description:'Training',metadata:{special_skills:'Search',private:'secret'}}});const r=await f.run('listing');assert.equal(r.fields.title,undefined);assert.equal(r.fields.private,undefined);assert.equal(r.fields.special_skills,'Search');assert.ok(r.names.includes('Bello'))});
test('reply requires current public parent and both authors',async()=>{const f=sourceFixture({community_replies:{body:'reply',post_id:uuid,author_id:'user_Reply'},community_posts:null});assert.equal(await f.run('reply'),null);assert.ok(f.queries.some(q=>q.table==='community_posts'))});
const origin=load('lib/request-origin.ts');
function routeFixture(enabled) {
 // Importing the disabled endpoint must never load any provider, DB or auth dependencies.
 const api=load('app/api/content-translations/route.ts',{'next/server':{NextResponse},'@/lib/request-origin':origin},{
  process:{env:{CONTENT_TRANSLATION_ENABLED:enabled,OPENAI_API_KEY:'stale-setting',NODE_ENV:'production'}},
  fetch:()=>assert.fail('network access'),
 });
 const request=(body={locale:'en',items:[ref]},headers={})=>new Request('https://www.cinegenius.co/api/content-translations',{
  method:'POST',headers:{'content-type':'application/json',origin:'https://www.cinegenius.co',...headers},
  body:typeof body==='string'?body:JSON.stringify(body),
 });
 return {api,request};
}
for(const enabled of ['true','false',undefined])test('retired translation route ignores legacy setting '+enabled,async()=>{
 const {api,request}=routeFixture(enabled);
 for (const body of [undefined,'{','x'.repeat(4100),{locale:'en',items:[{kind:'messages',id:uuid}]},{locale:'en',text:'PRIVATE'}]) {
  const input=request(body);
  const response=await api.POST(input);
  assert.equal(input.bodyUsed,false);
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{code:'unavailable'});
  for(const name of ['cache-control','cdn-cache-control','vercel-cdn-cache-control'])assert.match(response.headers.get(name),/no-store/);
 }
});
test('retired route keeps origin and content-type checks',async()=>{
 const {api,request}=routeFixture('true');
 assert.equal((await api.POST(request(undefined,{origin:'https://evil.test',referer:'https://www.cinegenius.co'}))).status,403);
 assert.equal((await api.POST(request(undefined,{'content-type':'text/plain'}))).status,400);
});
test('gallery descriptive prose shares public-source checks and excludes source identities and rights',async()=>{
 const row={title:'Archive news',summary:'Summary',image_gallery:[{caption:'Archive photo, San Diego 2012',altText:'Person at an event',creator:'Original creator',imageTitle:'Original title',licenseName:'Exact license',credit:'Original credit',sourceUrl:'https://example.org/source'}],organization:{name:'Acme'}};
 const f=sourceFixture({organization_entries:row});const result=await f.run('news');assert.equal(result.fields.image_0_caption,'Archive photo, San Diego 2012');assert.equal(result.fields.image_0_altText,'Person at an event');assert.doesNotMatch(JSON.stringify(result.fields),/Original creator|Original title|Exact license|Original credit|example.org/);
 assert.ok(f.queries[0].fields.includes('image_gallery'));assert.ok(f.queries[0].filters.some(([,k,v])=>k==='organization.moderation_status'&&v==='approved'));
});

test('news policy protects verified names and expires only news display fingerprints',async()=>{
 const original={title:'46th Hungarian Film Review',description:'Free submissions until 6 December 2026.',organization:{name:'CineGenius Redaktion'}};
 const f=sourceFixture({organization_entries:original});const source=await f.run('news');
 assert.equal(source.policy,'news-v2');assert.ok(source.names.includes('Hungarian Film Review'));
 assert.equal(source.fields.title,original.title);assert.equal(source.fields.description,original.description);
 const service=serverFixture().service;
 assert.notEqual(service.translationFingerprint(source),service.translationFingerprint({fields:source.fields,names:['CineGenius Redaktion']}));
 const listing=await sourceFixture({privacy_visible_listings:{title:'Lamp',type:'prop'}}).run('listing');
 assert.equal(listing.policy,undefined);
});

test('the actual provider boundary restores complete localized news dates and exact names',async()=>{
 const f=serverFixture();const source={policy:'news-v2',names:['Hungarian Film Review'],fields:{title:'Hungarian Film Review: 6 December',description:'Archive: 17 October 2010. Budget: 1.200 €.'}};
 const output=await f.service.generateTranslation(source,'es',new AbortController().signal,f.transport);
 assert.equal(output.title,'Hungarian Film Review: 6 de diciembre');
 assert.equal(output.description,'Archive: 17 de octubre de 2010. Budget: 1.200 €.');
 assert.equal(source.fields.description,'Archive: 17 October 2010. Budget: 1.200 €.');
 assert.equal(f.count().requests,1);
});

test("third-party person entries cannot be translated even for an authenticated viewer",async()=>{for(const viewer of [null,"creator","admin"]){const f=sourceFixture({unclaimed_profiles:{name:"Private name",bio:"Private biography"}});assert.equal(await f.run("person",uuid,viewer),null);assert.equal(f.queries.length,0)}});
