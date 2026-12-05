import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// Synthetic mutations of preserved native originals. These are not additional
// native executions; the separately supplied native Body set remains required.
const native=new URL('./fixtures/team-light-environment/native-r2/',import.meta.url);
const original=name=>JSON.parse(readFileSync(new URL(name,native)));
const bodyCatalog=JSON.parse(readFileSync(new URL('./work-team-document-camera-body-catalog.json',import.meta.url)));
const feature='camera-bodies-v1',own=()=>({type:'custom',manufacturer:'Synthetic',model:'Body A'});
const encoded=value=>Buffer.from(JSON.stringify(value));
const check=value=>validateTeamDocumentContent(encoded(value),'SYNTHETIC.'+(value.format==='cinegenius.floorplan'?'cgplan':'cgshot'),'application/vnd.'+value.format+'+json');
const addFeature=(v,tag)=>v.requiredFeatures=[...new Set([...v.requiredFeatures,tag])].sort();
function floor(body=own()){
 const v=original('legacy.cgplan');v.document.schemaVersion=5;v.document.requiredFeatures=['film-equipment-v1'];
 Object.assign(v.document.objects[0],{kind:'camera',filmEquipment:{version:1,camera:{body}}});
 v.requiredFeatures=[feature,'film-equipment-v1','floorplan-v1'];return v;
}
const selection=v=>v.document.objects[0].filmEquipment.camera.body;
const cameraObject=()=>({...floor().document.objects[0],id:randomUUID()});
function shot(placement){
 const v=original('combined-shot.cgshot'),d=v.document;addFeature(v,feature);
 if(placement==='profile'){d.cameraProfiles=[{id:randomUUID(),name:'A',color:'blue',defaultSettings:{body:own()}}];addFeature(v,'camera-profiles-v1');}
 if(placement==='shot')d.shots[0].cameraSettings.body=own();
 if(placement==='setup')d.setups[0].cameras.push(cameraObject());
 if(placement==='unused-base'){const b=floor().document;b.id=randomUUID();d.bases.push({id:b.id,snapshot:b});addFeature(v,'film-equipment-v1');}
 if(placement==='selected-base'){d.bases[0].snapshot.objects.push(cameraObject());d.bases[0].snapshot.requiredFeatures.push('film-equipment-v1');addFeature(v,'film-equipment-v1');}
 return v;
}
for(const preset of bodyCatalog.bodies)test('exact native catalog snapshot stays bound: '+preset.id,()=>{
 const {id:catalogID,...snapshot}=preset,v=floor({...snapshot,catalogID}),before=encoded(v);assert.doesNotThrow(()=>check(v));assert.deepEqual(encoded(v),before);
 for(const patch of [{type:snapshot.type==='custom'?'film16':'custom'},{manufacturer:snapshot.manufacturer+' X'},{model:snapshot.model+' X'}]){const bad=structuredClone(v);Object.assign(selection(bad),patch);assert.throws(()=>check(bad));}
});
test('all eleven actual camera body types are independent from optics and sensor',()=>{
 assert.equal(bodyCatalog.types.length,11);assert.equal(bodyCatalog.bodies.length,26);
 for(const type of bodyCatalog.types){const v=floor({type});assert.doesNotThrow(()=>check(v));assert.deepEqual(v.document.objects[0].filmEquipment.camera,{body:{type}});}
});
test('body has exactly four allowed keys and portable optional values cannot be null',()=>{
 for(const body of [null,[],{},true,{type:'future'},{type:1},{type:'custom',future:1},{type:'custom',sensor:{}},{type:'custom',manufacturer:null},{type:'custom',model:null},{type:'custom',catalogID:null}])assert.throws(()=>check(floor(body)));
 for(const key of ['manufacturer','model','catalogID'])assert.throws(()=>check(floor({type:'custom',[key]:42})));
});
test('bounded future snapshots remain own entries, while model and catalog require their original names',()=>{
 for(const body of [{type:'custom'},{type:'custom',manufacturer:'Synthetic'},own(),{...own(),catalogID:'future-camera-2027'},{...own(),catalogID:'a'.repeat(100)}])assert.doesNotThrow(()=>check(floor(body)));
 for(const body of [{type:'custom',model:'Model'},{type:'custom',catalogID:'future'},{type:'custom',manufacturer:'Synthetic',catalogID:'future'},{...own(),catalogID:''},{...own(),catalogID:'A'},{...own(),catalogID:'x_1'},{...own(),catalogID:'-x'},{...own(),catalogID:'a'.repeat(101)}])assert.throws(()=>check(floor(body)));
});
test('manufacturer and model use trimmed native graphemes and forbid control/format scalars',()=>{
 for(const key of ['manufacturer','model']){
  for(const value of ['Synthetic name','é'.repeat(100),'e\u0301'.repeat(100),'e'+'\u0301'.repeat(2000),'x\u2028y','x\u2029y'])assert.doesNotThrow(()=>check(floor({...own(),[key]:value})));
  for(const value of ['', ' ', ' x', 'x ', '\u00a0x', 'x\u3000', '\u2028x', 'x\u2029', 'x\u0000y','x\u0085y','x\u200By','x\u200Dy','x\uFEFFy','é'.repeat(101)])assert.throws(()=>check(floor({...own(),[key]:value})));
 }
});
test('camera body capability belongs only to the outer portable floor union',()=>{
 const v=floor(),before=encoded(v);assert.doesNotThrow(()=>check(v));assert.deepEqual(encoded(v),before);assert.deepEqual(v.document.requiredFeatures,['film-equipment-v1']);
 for(const mutate of [v=>v.requiredFeatures=v.requiredFeatures.filter(f=>f!==feature),v=>v.requiredFeatures.push(feature),v=>v.document.requiredFeatures.push(feature),v=>delete v.document.objects[0].filmEquipment.camera.body]){const bad=structuredClone(v);mutate(bad);assert.throws(()=>check(bad));}
});
for(const placement of ['profile','shot','setup','selected-base','unused-base'])test('body content is checked and advertised in the outer union from '+placement,()=>{
 const v=shot(placement);assert.doesNotThrow(()=>check(v));v.requiredFeatures=v.requiredFeatures.filter(f=>f!==feature);assert.throws(()=>check(v));
});
test('an unused base cannot hide a malformed body, despite a valid declared feature union',()=>{
 const v=shot('unused-base');v.document.bases.at(-1).snapshot.objects[0].filmEquipment.camera.body.model=null;assert.throws(()=>check(v));
});
test('combined Body, environment and complete lamp rig preserve all independent settings',()=>{
 const v=shot('setup'),lamp=original('street-practical.cgplan').document.objects[0].environment.practical.lamp;
 const marker={...cameraObject(),kind:'filmLight',label:'Synthetic rig light'};delete marker.filmEquipment;
 v.document.setups[0].lighting={version:1,groundElevationMetres:0,groundSlopeX:0,groundSlopeZ:0,elements:[{object:marker,role:'light',heightMetres:2,enabled:true,lamp,verticalSizeMetres:2}]};addFeature(v,'shotmaker-lighting-v1');
 const before=encoded(v);assert.doesNotThrow(()=>check(v));assert.deepEqual(encoded(v),before);assert.equal(v.document.shots[0].cameraSettings.focalLengthMM,35);
});
test('a body cannot grant optics/sensor acceptance or change the object role',()=>{
 for(const patch of [{focalLengthMM:0},{focalLengthMM:2001},{sensor:{widthMM:0,heightMM:24}},{fovMode:'future'},{catalogID:'known-without-snapshot'}]){
  const v=floor();Object.assign(v.document.objects[0].filmEquipment.camera,patch);
  if(patch.sensor||patch.fovMode){v.document.requiredFeatures.push('camera-sensor-v1');addFeature(v,'camera-sensor-v1');}
  assert.throws(()=>check(v));
 }
 const v=floor();v.document.objects[0].kind='table';assert.throws(()=>check(v));
});
test('duplicate body keys are rejected before either valid snapshot can win',()=>{
 const b=encoded(floor()).toString(),bad=b.replace('"type":"custom"','"type":"custom","type":"digitalCinema"');assert.notEqual(b,bad);
 assert.throws(()=>validateTeamDocumentContent(Buffer.from(bad),'SYNTHETIC.cgplan','application/vnd.cinegenius.floorplan+json'));
});
test('matching working source hash never bypasses the complete body validator',async()=>{
 const caller={userId:'user_SyntheticBody',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),asset=randomUUID(),upload=randomUUID(),file=randomUUID(),folder=randomUUID();
 for(const valid of [true,false]){
  const v=shot('profile');if(!valid)v.document.cameraProfiles[0].defaultSettings.body.future=true;
  const source=encoded(v),calls=[],base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:file,folderId:folder};
  const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:'application/vnd.cinegenius.shotmaker+json',size:source.length,sha256:createHash('sha256').update(source).digest('hex')};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
  if(valid){await transfer.commit(caller,team,bundle,asset);assert.ok(calls.includes('asset_commit'));}else{await assert.rejects(()=>transfer.commit(caller,team,bundle,asset));assert.ok(!calls.includes('asset_commit'));}
 }
});
test('body capability is advertised once, with the separately verified native original support',()=>{
 const formats=teamDocumentFeatureFormats();assert.deepEqual(formats.map(f=>f.features.length),[14,21]);
 for(const format of formats){assert.equal(format.features.filter(f=>f===feature).length,1);assert.ok(!format.features.includes('camera-bodies-v99'));}
});
