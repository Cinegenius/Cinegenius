import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {nativeGenieEngineError} from './native-genie-engine.mjs';
import {AnalysisError} from './native-genie-core/personal/core.mjs';
import {createCompactPersonalDispoProvider,personalDispoProviderSchema} from './native-genie-core/personal/compact-provider.mjs';
import {createCompactWireContract} from './native-genie-core/personal/compact-wire.mjs';
import {PERSONAL_DISPO_SCHEMA,validatePersonalDispoAnalysis} from './native-genie-core/personal/personal-dispo-strict-core.mjs';
import {executePersonalDispo} from './native-genie-core/personal/personal-dispo-core.mjs';
import {personalDispoSpans,personalDispoSchemaForSpans} from './native-genie-core/personal/personal-dispo-spans.mjs';
import {personalDispoTimesPlacesTestArgs} from './native-genie-core/personal/personal-dispo-times-places-test.mjs';

const text='DISPO 22.11.2026\nDrehbeginn 08:00\nProduktion\nMotive Studio Nord\n';
const input={schemaVersion:1,locale:'de',document:{id:'00000000-0000-4000-8000-000000000001',title:'Synthetic fixture only',sha256:createHash('sha256').update(text).digest('hex'),pages:[{number:1,text}]},analysisScope:{departmentIDs:['licht']}};
const spans=personalDispoSpans(input.document);
const schema=personalDispoTimesPlacesTestArgs({instructions:'fixture',context:{kind:'personal_dispo',analysisScope:{departmentIDs:['licht']}},schema:personalDispoSchemaForSpans(PERSONAL_DISPO_SCHEMA,spans)}).schema;
const wire=createCompactWireContract(schema,spans);
// Independently hand-authored raw wire: do not use the decoder's own encoder
// to generate its success fixture. Pin only the aliases used by this input.
assert.equal(wire.keyMapping.days,'f');assert.equal(wire.keyMapping.id,'k');
assert.equal(wire.enumMapping.shootingStart,'w');assert.equal(wire.enumMapping.general,'h');
assert.deepEqual(wire.spanMapping,{'p1-0-64':'a'});
const base={f:[{k:'d1',d:'2026-11-22',e:'22.11.2026',w:null,j:[{x:'a'}],s:[],z:[{k:'t1',l:'w',n:'08:00',b:{l:'h',t:[],h:[],A:null,j:[{x:'a'}]},j:[{x:'a'}]}],o:[],q:[],c:[]}]};
const changed=mutate=>{const value=structuredClone(base);mutate(value);return JSON.stringify(value);};
// Synthetic wire only: an unsupported day header enters the existing recovery
// path before it encounters a separate invalid location. No real dispo is read.
const locationFailure=(rule,recovery)=>changed(v=>{
 if(recovery){v.f[0].d='2026-11-23';v.f[0].e='23.11.2026';}
 const location=(id,order)=>({k:id,l:'l',m:'Studio Nord',a:null,r:order,b:{l:'h',t:[],h:[],A:null,j:[{x:'a'}]},j:[{x:'a'}]});
 v.f[0].o=rule==='record_id_duplicate'?[location('d1',1)]:
  rule==='location_order_sequence'?[location('l1',2),location('l2',1)]:[location('l1',1001)];
});
const cases=[
 {name:'valid_baseline',body:()=>JSON.stringify(base),code:'success'},
 {name:'duplicate_local_id',body:()=>changed(v=>{v.f[0].z[0].k='d1';}),code:'invalid_schema',stage:'canonical_validation',reason:'canonical_schema',area:'times',rule:'record_id_duplicate'},
 {name:'day_id_over_canonical_limit',body:()=>changed(v=>{v.f[0].k='x'.repeat(101);}),code:'invalid_schema',stage:'canonical_validation',reason:'canonical_schema',area:'day',rule:'record_id_invalid'},
 {name:'motive_order_over_canonical_limit',body:()=>changed(v=>{v.f[0].o=[{k:'l1',l:'l',m:'Studio Nord',a:null,r:1001,b:{l:'h',t:[],h:[],A:null,j:[{x:'a'}]},j:[{x:'a'}]}];}),code:'invalid_schema',stage:'canonical_validation',reason:'canonical_schema',area:'locations',rule:'location_order_value'},
 {name:'audience_general_with_department',body:()=>changed(v=>{v.f[0].z[0].b.h=['Produktion'];}),code:'invalid_schema',stage:'compact_wire',reason:'wire_schema_mismatch',area:'unknown'},
 {name:'wrong_wire_key',body:()=>changed(v=>{v.unexpected=[];}),code:'invalid_schema',stage:'compact_wire',reason:'wire_schema_mismatch',area:'unknown'},
 {name:'duplicate_wire_key',body:()=>'{"f":[],"f":[]}',code:'invalid_schema',stage:'compact_wire',reason:'duplicate_key',area:'unknown'},
 {name:'invalid_json',body:()=>'{',code:'provider_invalid_response',stage:'compact_wire',reason:'other',area:'unknown'},
 {name:'unsupported_clock',body:()=>changed(v=>{v.f[0].z[0].n='23:59';}),code:'invalid_evidence',stage:'recovery',reason:'other',area:'times'},
];

for(const recovery of [false,true])for(const rule of ['record_id_duplicate','location_order_value','location_order_sequence']){
 test(`synthetic location ${rule} remains rejected with its rule through ${recovery?'recovery':'strict validation'}`,async()=>{
  let generations=0;
  const provider=createCompactPersonalDispoProvider('synthetic-only',{promptVariant:'focused',fetchImpl:async(_url,init)=>{
   if(init.method==='GET')return Response.json({id:'gpt-6.1-sol'});
   generations++;
   return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:locationFailure(rule,recovery)}]}]});
  }});
  await assert.rejects(executePersonalDispo(input,{provider}),error=>{
   assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,
    rejectionStage:recovery?'recovery':'canonical_validation',rejectionReason:recovery?'recovery_schema':'canonical_schema',
    rejectionArea:'locations',rejectionRule:rule});
   return true;
  });
  assert.equal(generations,1);
 });
}

test('handwritten raw wire keeps successful output and identifies rejection boundaries without retries',async()=>{
 for(const fixture of cases){
  let generations=0,modelChecks=0;
  const provider=createCompactPersonalDispoProvider('synthetic-only',{promptVariant:'focused',fetchImpl:async(_url,init)=>{
   if(init.method==='GET'){modelChecks++;return Response.json({id:'gpt-6.1-sol'});}
   generations++;const request=JSON.parse(init.body);assert.deepEqual(request.text.format.schema,personalDispoProviderSchema(wire.schema));
   return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:fixture.body()}]}]});
  }});
  if(fixture.code==='success'){
   const value=await executePersonalDispo(input,{provider});
   assert.equal(value.documentID,input.document.id);assert.equal(value.sourceSHA256,input.document.sha256);
   assert.equal(value.days[0].times[0].literal,'08:00');
   assert.deepEqual(value.analysisScope,{departmentIDs:['licht']});
  }else{
   await assert.rejects(executePersonalDispo(input,{provider}),error=>{
    assert.equal(error.code,fixture.code,fixture.name);assert.equal(error.status,502,fixture.name);
    assert.deepEqual(nativeGenieEngineError(error),{code:fixture.code,status:502,rejectionStage:fixture.stage,rejectionReason:fixture.reason,rejectionArea:fixture.area,rejectionRule:fixture.rule??'unknown'},fixture.name);
    return true;
   });
  }
  assert.equal(generations,1,fixture.name);assert.equal(modelChecks,1,fixture.name);
 }
});

test('unsupported day header evidence is cleared without losing supported dispo facts',async()=>{
 let generations=0;
 const provider=createCompactPersonalDispoProvider('synthetic-only',{promptVariant:'focused',fetchImpl:async(_url,init)=>{
  if(init.method==='GET')return Response.json({id:'gpt-6.1-sol'});
  generations++;
  const value=structuredClone(base);
  value.f[0].d='2026-11-23';
  value.f[0].e='23.11.2026';
  return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
 }});
 const diagnostics=[];
 const result=await executePersonalDispo(input,{provider,onPrivateDiagnostic:event=>diagnostics.push(event)});
 assert.equal(generations,1);
 assert.equal(result.days[0].dateISO,undefined);
 assert.equal(result.days[0].dateLiteral,undefined);
 assert.equal(result.days[0].times[0].literal,'08:00');
 assert.ok(diagnostics.some(event=>event.stage==='recovery'&&event.recovered===true&&event.clearedDayHeaders?.length===1));
});

test('only complete canonical path shapes map to a closed area without indices',()=>{
 for(const [validationPath,rejectionArea]of [
  ['root','root'],['days[0]','day'],['days[19]','day'],
  ['days[0].people[399]','people'],['days[0].times[1999]','times'],
  ['days[0].locations[299]','locations'],['days[0].notes[499]','notes'],['days[0].contacts[1999]','contacts'],
 ]){
  const error=new AnalysisError('invalid_schema',502);error.validationStage='validation';error.validationPath=validationPath;
  const result=nativeGenieEngineError(error);
  assert.deepEqual(result,{code:'invalid_schema',status:502,rejectionStage:'canonical_validation',rejectionReason:'canonical_schema',rejectionArea,rejectionRule:'unknown'});
  assert.doesNotMatch(JSON.stringify(result),/days\[|validationPath/);
 }
});

test('partial, noncanonical, suffixed and hostile paths never become a known area',()=>{
 for(const path of [undefined,null,42,{},[],['times'],Symbol('PRIVATE'),()=> 'PRIVATE',
  'PRIVATE_PATH',' root','root\n','days[0]\n','days[0]\r\n','days[0].times[0]\n','days[0].times[0]\r\n',
  'days[0].times','days[0].times[0].audience','prefixdays[0]','days[-1]','days[01]','days[0].times[01]',
  'days[0].times[1e1]','days[0].times[Infinity]','days[0].times[0]\0','days['+'1'.repeat(101)+']']){
  const error=new AnalysisError('invalid_schema',502);error.validationStage='validation';error.validationPath=path;error.rejectionArea='people';
  assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,rejectionStage:'canonical_validation',rejectionReason:'canonical_schema',rejectionArea:'unknown',rejectionRule:'unknown'});
 }
});

test('engine independently allowlists stage/reason and does not trust a supplied area',()=>{
 const error=new AnalysisError('invalid_schema',502);
 error.rejectionStage='PRIVATE_SOURCE';error.rejectionReason={secret:'PRIVATE'};error.validationPath='PRIVATE_PATH';error.validationStage='validation';error.rejectionArea='people';
 assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,rejectionStage:'canonical_validation',rejectionReason:'canonical_schema',rejectionArea:'unknown',rejectionRule:'unknown'});
 error.validationStage='PRIVATE_STAGE';error.validationPath='days[0].times[0]';
 assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,rejectionStage:'unknown',rejectionReason:'other',rejectionArea:'unknown',rejectionRule:'unknown'});
 error.rejectionStage='compact_wire';error.rejectionReason='duplicate_key';
 assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,rejectionStage:'compact_wire',rejectionReason:'duplicate_key',rejectionArea:'unknown',rejectionRule:'unknown'});
 assert.equal(nativeGenieEngineError(new Error('PRIVATE_STACK')),null);
});

test('throwing diagnostic accessors cannot replace the original engine error',()=>{
 for(const property of ['rejectionStage','rejectionReason','validationStage','validationPath','rejectionRule']){
  const error=new AnalysisError('invalid_schema',502);error.validationStage='validation';error.validationPath='days[0].times[0]';
  Object.defineProperty(error,property,{get(){throw new Error('PRIVATE_DIAGNOSTIC_GETTER');}});
  assert.deepEqual(nativeGenieEngineError(error),{code:'invalid_schema',status:502,rejectionStage:'unknown',rejectionReason:'other',rejectionArea:'unknown',rejectionRule:'unknown'});
 }
});

test('stateful diagnostic getters are captured once before the independent engine allowlists',()=>{
 const error=new AnalysisError('invalid_schema',502);const reads={stage:0,reason:0,validation:0,path:0,rule:0};
 Object.defineProperties(error,{
  validationStage:{get(){reads.validation++;return reads.validation===1?'validation':'PRIVATE_VALIDATION';}},
  rejectionStage:{get(){reads.stage++;return reads.stage===1?'canonical_validation':'PRIVATE_STAGE';}},
  rejectionReason:{get(){reads.reason++;return reads.reason===1?'canonical_schema':'PRIVATE_REASON';}},
  validationPath:{get(){reads.path++;return reads.path===1?'days[0].times[0]':'PRIVATE_PATH';}},
  rejectionRule:{get(){reads.rule++;return reads.rule===1?'record_id_duplicate':'PRIVATE_RULE';}},
 });
 const result=nativeGenieEngineError(error);
 assert.deepEqual(result,{code:'invalid_schema',status:502,rejectionStage:'canonical_validation',rejectionReason:'canonical_schema',rejectionArea:'times',rejectionRule:'record_id_duplicate'});
 assert.deepEqual(reads,{stage:1,reason:1,validation:1,path:1,rule:1});
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE|days\[/);
});

test('engine rule allowlist is closed, single-valued and limited to canonical schema failures',()=>{
 const allowed=['record_id_invalid','record_id_duplicate','audience_form','audience_duplicate_reference','location_kind','location_order_kind','location_order_value','location_order_sequence','unknown'];
 for(const stage of ['canonical_validation','recovery'])for(const value of [...allowed,undefined,null,42,{},[],Symbol('PRIVATE'),()=> 'PRIVATE','record_id_invalid\n','PRIVATE_PATH']){
  const error=new AnalysisError('invalid_schema',502);error.validationStage='validation';error.rejectionStage=stage;error.validationPath='days[0].locations[0]';error.rejectionRule=value;
  const result=nativeGenieEngineError(error);
  assert.equal(result.rejectionRule,allowed.includes(value)?value:'unknown');
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|days\[/);
  error.rejectionStage='provider';assert.equal(nativeGenieEngineError(error).rejectionRule,'unknown');
  error.rejectionStage=stage;error.code='invalid_evidence';assert.equal(nativeGenieEngineError(error).rejectionRule,'unknown');
 }
});

test('location diagnostics preserve allowed kinds, order bounds and source rejection',()=>{
 const proof=[{page:1,quote:text}];
 const location=(kind='motive',order)=>({id:'l1',kind,label:'Studio Nord',audience:{kind:'general',personIDs:[],departments:[],evidence:proof},evidence:proof,...(order===undefined?{}:{order})});
 const result=locations=>({schemaVersion:1,documentID:input.document.id,sourceSHA256:input.document.sha256,analysisScope:input.analysisScope,
  days:[{id:'d1',evidence:proof,people:[],times:[],locations,notes:[],contacts:[]}]});
 const kinds=['motive','base','techbase','parking','makeup','costume','catering','meetingPoint','other'];
 for(const kind of kinds)assert.doesNotThrow(()=>validatePersonalDispoAnalysis(result([location(kind)]),input));
 for(const order of [1,2,1000])assert.doesNotThrow(()=>validatePersonalDispoAnalysis(result([location('motive',order)]),input));
 const bad=[
  [location('PRIVATE_KIND'),'location_kind'],
  ...kinds.filter(kind=>kind!=='motive').map(kind=>[location(kind,1),'location_order_kind']),
  ...[0,1001,-1,1.5,'1',null,NaN,Infinity].map(order=>[location('motive',order),'location_order_value']),
 ];
 for(const [item,rule]of bad)assert.throws(()=>validatePersonalDispoAnalysis(result([item]),input),error=>error.code==='invalid_schema'&&error.status===502&&error.rejectionRule===rule);
 for(const next of [1,2])assert.throws(()=>validatePersonalDispoAnalysis(result([location('motive',2),{...location('motive',next),id:'l2'}]),input),error=>error.rejectionRule==='location_order_sequence');
 assert.doesNotThrow(()=>validatePersonalDispoAnalysis(result([location('motive',1),{...location('motive',2),id:'l2'}]),input));
 assert.throws(()=>validatePersonalDispoAnalysis(result([{...location(),address:'PRIVATE_UNSUPPORTED_ADDRESS'}]),input),error=>error.code==='invalid_evidence');
});
