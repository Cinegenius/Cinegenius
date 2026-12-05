import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// All fixture bytes come from the bound native generator; mutations below are
// explicitly synthetic adversarial cases, never user documents or device tests.
const root=new URL('./fixtures/team-light-environment/native-r2/',import.meta.url);
const bytes=name=>readFileSync(new URL(name,root));
const original=name=>JSON.parse(bytes(name));
const manifest=original('fixture-manifest.safe.json');
const contract=original('contract.safe.json');
const sha=value=>createHash('sha256').update(value).digest('hex');
const encode=value=>Buffer.from(JSON.stringify(value));
const kind=value=>value.format==='cinegenius.floorplan'?'floorplan':'shotmaker';
const check=value=>validateTeamDocumentContent(encode(value),'original.'+(kind(value)==='floorplan'?'cgplan':'cgshot'),'application/vnd.cinegenius.'+kind(value)+'+json');
const edit=(name,fn,accept=false)=>{const v=original(name);fn(v);accept?assert.doesNotThrow(()=>check(v)):assert.throws(()=>check(v));return v;};
const object=v=>v.document.objects[0];
const practical=v=>object(v).environment.practical;
const lamp=v=>practical(v).lamp;
const feature='floorplan-light-environment-v1';

for(const e of manifest.entries.filter(e=>e.kind==='portable'))test('native portable/source original is accepted unchanged: '+e.path,()=>{
 const b=bytes(e.path),before=Buffer.from(b),v=JSON.parse(b),format=kind(v);
 assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);
 assert.deepEqual(validateTeamDocumentContent(b,e.path,'application/vnd.cinegenius.'+format+'+json'),{kind:format,formatVersion:1});
 assert.deepEqual(b,before);
 const supported=teamDocumentFeatureFormats().find(row=>row.kind===format).features;
 assert.ok(v.requiredFeatures.every(tag=>supported.includes(tag)));
});
for(const e of manifest.entries.filter(e=>e.kind==='working'))test('native working manifest binds and validates the full source bytes: '+e.path,async()=>{
 const b=bytes(e.path),m=inspectWorkingManifest(b),source=bytes(e.sourceAssetPath),a=m.assets[0];
 assert.equal(sha(b),e.sha256);assert.equal(m.assets.length,1);assert.equal(source.length,a.size);assert.equal(sha(source),a.sha256);
 const f=transfer(source,a.mime,a.id);await f.run();assert.equal(f.calls.filter(c=>c==='asset_commit').length,1);
});
test('raw local archives are preserved test evidence, not accepted as portable Team originals',()=>{
 for(const e of manifest.entries.filter(e=>['floor','library'].includes(e.kind))){const b=bytes(e.path);assert.equal(sha(b),e.sha256);assert.equal(b.length,e.bytes);assert.throws(()=>validateTeamDocumentContent(b,'unwrapped.cgplan','application/vnd.cinegenius.floorplan+json'));}
});

test('environment is omitted on legacy objects; explicit null, future keys, versions and mixed roles are rejected',()=>{
 edit('legacy.cgplan',v=>object(v).environment=null);
 for(const value of [null,{},[],true,{version:1},{version:true,aperture:{}},{version:2,aperture:{}},{version:1,aperture:null}])edit('window-glazed.cgplan',v=>object(v).environment=value);
 for(const fn of [e=>e.future=1,e=>e.obstacle=null,e=>e.obstacle={heightMetres:2,shape:'box'},e=>e.anchorID=randomUUID(),e=>e.aperture.future=1])edit('window-glazed.cgplan',v=>fn(object(v).environment));
});
test('new environment is mandatory in both feature layers, including every unused Shotmaker base',()=>{
 edit('window-glazed.cgplan',v=>v.requiredFeatures=v.requiredFeatures.filter(f=>f!==feature));
 edit('window-glazed.cgplan',v=>v.document.requiredFeatures=[]);
 edit('window-glazed.cgplan',v=>v.requiredFeatures.push(feature));
 edit('legacy.cgplan',v=>v.requiredFeatures.push(feature));
 for(const version of [1,2,3,4])edit('window-glazed.cgplan',v=>v.document.schemaVersion=version);
 for(const file of ['combined-shot.cgshot','unused-base.cgshot']){
  edit(file,v=>v.requiredFeatures=v.requiredFeatures.filter(f=>f!==feature));
  edit(file,v=>v.document.bases[0].snapshot.objects.find(o=>o.environment).environment.aperture.transmission=2);
 }
});
test('schema 6 retains the environment and its unscaled sketch without assigning metric calibration',()=>{
 const group={version:1,id:randomUUID(),rooms:[{id:randomUUID(),name:'Synthetic unscaled',kind:'room',points:[{x:0,z:0},{x:3,z:0},{x:0,z:3}]}]};
 // Choose the existing actual room enum, independently of the lighting data.
 group.rooms[0].kind=JSON.parse(readFileSync(new URL('./work-team-document-catalog.json',import.meta.url))).PlanRoomKind[0];
 const value=edit('window-glazed.cgplan',v=>{v.document.schemaVersion=6;v.document.editorState.sketchGroup=group;v.document.requiredFeatures.push('unscaled-room-group-v1');v.requiredFeatures.push('unscaled-room-group-v1');v.requiredFeatures.sort();},true);
 assert.ok(!Object.hasOwn(value.document.editorState.sketchGroup,'calibration'));
 value.document.requiredFeatures=value.document.requiredFeatures.filter(f=>f!==feature);assert.throws(()=>check(value));
});
test('opening states bind transmission and finite sill/height bounds without implicit clamping',()=>{
 for(const [field,values] of Object.entries({bottomMetres:[-0.001,100.1,true,'1',null],heightMetres:[0,0.049,100.1,true,'1',null],transmission:[-0.01,1.01,true,'1',null],state:['future',null,true]}))for(const value of values)edit('window-glazed.cgplan',v=>object(v).environment.aperture[field]=value);
 edit('window-glazed.cgplan',v=>Object.assign(object(v).environment.aperture,{bottomMetres:99,heightMetres:2}));
 edit('door-open.cgplan',v=>object(v).environment.aperture.transmission=0.9);
 edit('door-closed.cgplan',v=>object(v).environment.aperture.transmission=0.1);
 edit('window-glazed.cgplan',v=>Object.assign(object(v).environment.aperture,{bottomMetres:0,heightMetres:100,transmission:0}),true);
 edit('window-glazed.cgplan',v=>Object.assign(object(v).environment.aperture,{bottomMetres:99.95,heightMetres:0.05,transmission:1}),true);
});
test('physical role restrictions and cylinder equality are enforced on the original marker',()=>{
 edit('window-glazed.cgplan',v=>object(v).kind='table');
 edit('tree-opaque.cgplan',v=>object(v).kind='window');
 edit('street-practical.cgplan',v=>object(v).kind='trafficLight');
 for(const value of [0,0.049,100.1,true,'2',null])edit('tree-opaque.cgplan',v=>object(v).environment.obstacle.heightMetres=value);
 edit('tree-opaque.cgplan',v=>object(v).depth=object(v).width+Number.EPSILON*8);
 edit('tree-opaque.cgplan',v=>object(v).environment.obstacle.shape='sphere');
 edit('tree-opaque.cgplan',v=>{object(v).isHidden=true;object(v).environment.obstacle.heightMetres=100;},true);
 for(const value of [0,100])edit('street-practical.cgplan',v=>{practical(v).heightMetres=value;practical(v).enabled=false;},true);
 for(const value of [-0.001,100.1,true,null])edit('street-practical.cgplan',v=>practical(v).heightMetres=value);
 for(const value of [0,1,'false',null])edit('street-practical.cgplan',v=>practical(v).enabled=value);
});
test('complete lamp settings retain every numeric bound, exact types and canonical optional fields',()=>{
 for(const [field,[lo,hi]] of Object.entries(contract.lamp.bounds)){
  for(const value of [lo,hi])edit('street-practical.cgplan',v=>lamp(v)[field]=value,true);
  for(const value of [lo-0.00001,hi+0.00001,true,'1',null])edit('street-practical.cgplan',v=>lamp(v)[field]=value);
 }
 for(const field of contract.lamp.requiredKeys)edit('street-practical.cgplan',v=>delete lamp(v)[field]);
 for(const field of contract.lamp.optionalKeys){edit('street-practical.cgplan',v=>delete lamp(v)[field],true);edit('street-practical.cgplan',v=>lamp(v)[field]=null);}
 edit('street-practical.cgplan',v=>lamp(v).lux=1000);
 edit('street-practical.cgplan',v=>practical(v).lamp={});
});
test('lamp enums and fillings preserve their actual independent choices, never infer output from watts',()=>{
 for(const [field,values] of Object.entries(contract.lamp.enums)){
  for(const value of values)edit('street-practical.cgplan',v=>{lamp(v)[field]=value;if(field==='filling')lamp(v).form='balloon';},true);
  edit('street-practical.cgplan',v=>lamp(v)[field]='future');
 }
 for(const form of ['balloon','mattress','lantern'])edit('street-practical.cgplan',v=>Object.assign(lamp(v),{form,filling:'helium'}),true);
 edit('street-practical.cgplan',v=>Object.assign(lamp(v),{form:'panel',filling:'air'}));
 edit('street-practical.cgplan',v=>Object.assign(lamp(v),{sourceWatts:1000000,inputWatts:0,relativeOutput:0,dimmer:0}),true);
});
test('lamp IDs use native graphemes without adding trimming or a UTF-16 bound',()=>{
 for(const field of ['fixtureID','modifierID']){
  for(const value of ['   ','é'.repeat(100),'e\u0301'.repeat(100),'e'+'\u0301'.repeat(2000),'x\u2028y','x\u2029y'])edit('street-practical.cgplan',v=>lamp(v)[field]=value,true);
  for(const value of ['', 'é'.repeat(101),'x\u0000y','x\u0085y','x\u200By','x\u200Dy',42])edit('street-practical.cgplan',v=>lamp(v)[field]=value);
 }
});
test('unknown and duplicate nested keys or non-finite JSON numbers cannot hide in lamp metadata',()=>{
 const source=bytes('street-practical.cgplan').toString();
 for(const replacement of ['"kelvin":5600,"kelvin":5600','"kelvin":5600,"\\u006belvin":5600','"kelvin":1e400']){
  const bad=source.replace(/"kelvin":\d+(?:\.\d+)?/,replacement);assert.notEqual(bad,source);assert.throws(()=>validateTeamDocumentContent(Buffer.from(bad),'x.cgplan','application/vnd.cinegenius.floorplan+json'));
 }
});

const rigElement=()=>({object:{id:randomUUID(),kind:'filmLight',center:{x:1,z:1},width:1,depth:1,rotation:0,label:'Synthetic lamp',note:'',isHidden:false,openingStyle:'unspecified',openingReversed:false,fieldOfView:60},role:'light',heightMetres:2,enabled:true,lamp:lamp(original('street-practical.cgplan')),verticalSizeMetres:2});
const rig=()=>({version:1,elements:[rigElement()],groundElevationMetres:0,groundSlopeX:0,groundSlopeZ:0});
function withRig(){const v=original('legacy-shot.cgshot');v.document.setups[0].lighting=rig();v.requiredFeatures.push('shotmaker-lighting-v1');v.requiredFeatures.sort();return v;}
const rigEdit=(fn,accept=false)=>{const v=withRig();fn(v.document.setups[0].lighting,v);accept?assert.doesNotThrow(()=>check(v)):assert.throws(()=>check(v));};
const addFeature=(v,tag)=>{v.requiredFeatures.push(tag);v.requiredFeatures.sort();};
const grip=()=>({material:'translucent',transmission:0.5,reflectance:0.8,spreadDegrees:120,tiltDegrees:0});
test('ordinary rigs remain separate from original environments and require their own capability',()=>{
 assert.doesNotThrow(()=>check(withRig()));
 rigEdit((r,v)=>v.requiredFeatures=v.requiredFeatures.filter(f=>f!=='shotmaker-lighting-v1'));
 rigEdit(r=>r.elements[0].object.environment={version:1,practical:practical(original('street-practical.cgplan'))});
 rigEdit(r=>r.elements[0].object.sourceID=randomUUID());
 rigEdit(r=>r.elements[0].object.filmEquipment={version:1,lamp:r.elements[0].lamp});
 rigEdit(r=>r.future=true);rigEdit(r=>r.version=true);rigEdit(r=>r.elements[0].future=true);
 rigEdit((r,v)=>v.document.setups[0].lighting=null);
 rigEdit(r=>r.elements=[],true);
});
test('rig role/kind/payload combinations are closed; materials and supports have their own feature tags',()=>{
 for(const [role,kinds] of Object.entries({tree:['outdoorTree','outdoorHedge'],wall:['partitionWall'],diffusion:['diffusionFrame'],net:['diffusionFrame'],bounce:['bounceReflector'],flag:['flag'],negative:['molton','flag']}))for(const kind of kinds)rigEdit(r=>{Object.assign(r.elements[0],{role});r.elements[0].object.kind=kind;delete r.elements[0].lamp;},true);
 rigEdit(r=>r.elements[0].object.kind='streetLamp');rigEdit(r=>delete r.elements[0].lamp);rigEdit(r=>r.elements[0].grip=grip());
 rigEdit((r,v)=>{Object.assign(r.elements[0],{role:'diffusion',grip:{...grip(),materialID:'lee-216-white-diffusion',gridDegrees:40},support:{kind:'cStand',count:2}});delete r.elements[0].lamp;r.elements[0].object.kind='diffusionFrame';addFeature(v,'shotmaker-lighting-materials-v1');addFeature(v,'shotmaker-lighting-supports-v1');},true);
 rigEdit((r,v)=>{r.elements[0].support={kind:'truss',count:4};addFeature(v,'shotmaker-lighting-supports-v1');},true);
 rigEdit(r=>r.elements[0].support={kind:'truss',count:1});
 for(const value of [0,5,true,1.5])rigEdit((r,v)=>{r.elements[0].support={kind:'combo',count:value};addFeature(v,'shotmaker-lighting-supports-v1');});
 for(const role of ['tree','wall'])rigEdit((r,v)=>{r.elements[0].role=role;r.elements[0].object.kind=role==='tree'?'outdoorTree':'partitionWall';delete r.elements[0].lamp;r.elements[0].support={kind:'combo',count:1};addFeature(v,'shotmaker-lighting-supports-v1');});
});
test('rig lamps, passive elements and numeric limits are bounded including disabled emitters',()=>{
 rigEdit(r=>{r.elements=Array.from({length:16},()=>({...rigElement(),enabled:false}));},true);
 rigEdit(r=>{r.elements=Array.from({length:17},()=>({...rigElement(),enabled:false}));});
 rigEdit(r=>r.elements.push(structuredClone(r.elements[0])));
 for(const [field,lo,hi] of [['groundElevationMetres',-1000,1000],['groundSlopeX',-2,2],['groundSlopeZ',-2,2]]){for(const value of [lo,hi])rigEdit(r=>r[field]=value,true);for(const value of [lo-.01,hi+.01,true,null])rigEdit(r=>r[field]=value);}
 rigEdit(r=>r.elements[0].verticalSizeMetres=0.01);rigEdit(r=>r.elements[0].heightMetres=1000.1);rigEdit(r=>r.elements[0].object.width=0.01);
 rigEdit(r=>r.elements[0].lamp.dimmer=2);rigEdit(r=>r.elements[0].lamp.fixtureID=null);
});
function xorUUID(uuid,mask){const b=Buffer.from(uuid.replaceAll('-',''),'hex'),m=Buffer.from(mask,'hex'),h=Buffer.from(b.map((v,i)=>v^m[i])).toString('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
test('setup draws have disjoint shared/camera/light IDs and retain derived camera/movement collisions',()=>{
 rigEdit((r,v)=>r.elements[0].object.id=v.document.bases[0].snapshot.objects[0].id);
 rigEdit((r,v)=>r.elements[0].object.id=xorUUID(v.document.shots[0].id,'43414d564945575391a2b3c4d5e6f718'));
 rigEdit((r,v)=>{v.document.shots[0].movementPath=[{x:0,z:0},{x:1,z:1}];addFeature(v,'movement-paths-v1');r.elements[0].object.id=xorUUID(v.document.shots[0].id,'53484f544d4f5645a1b2c3d4e5f61728');});
 rigEdit((r,v)=>{const base=v.document.bases[0].snapshot;base.objects=Array.from({length:200},()=>({...structuredClone(base.objects[0]),id:randomUUID()}));});
});

function transfer(source,mime,asset=randomUUID()){
 const caller={userId:'user_SyntheticLighting',sessionHash:'a'.repeat(64)},team='a0000000-0000-4000-8000-000000000001',bundle='a0000000-0000-4000-8000-000000000002',upload='a0000000-0000-4000-8000-000000000003',file='a0000000-0000-4000-8000-000000000004',folder='a0000000-0000-4000-8000-000000000005';
 const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:file,folderId:folder},calls=[];
 const io={storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime,size:source.length,sha256:sha(source)};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}};
 return {calls,run:()=>createWorkingTransfer(io).commit(caller,team,bundle,asset)};
}
test('working source commit checks actual nested bytes even when supplied checksums are internally consistent',async()=>{
 for(const name of ['street-practical.cgplan','unused-base.cgshot']){
  const v=original(name),floor=kind(v)==='floorplan'?v.document:v.document.bases.find(b=>b.snapshot.objects.some(o=>o.environment)).snapshot;
  floor.objects.find(o=>o.environment).environment.version=2;
  const f=transfer(encode(v),'application/vnd.cinegenius.'+kind(v)+'+json');await assert.rejects(()=>f.run());assert.ok(!f.calls.includes('asset_commit'));
 }
});

test('rig grip fields and each role-dependent extension remain bounded and closed',()=>{
 const configure=(r,v)=>{const e=r.elements[0];e.role='diffusion';e.object.kind='diffusionFrame';delete e.lamp;e.grip=grip();return e;};
 for(const [field,lo,hi] of [['transmission',0,1],['reflectance',0,1],['spreadDegrees',1,180],['tiltDegrees',-90,90]]){
  for(const value of [lo,hi])rigEdit((r,v)=>configure(r,v).grip[field]=value,true);
  for(const value of [lo-.01,hi+.01,true,null])rigEdit((r,v)=>configure(r,v).grip[field]=value);
 }
 for(const change of [g=>g.future=true,g=>g.materialID='future',g=>g.gridDegrees=180,g=>g.material='future',g=>delete g.tiltDegrees])rigEdit((r,v)=>{change(configure(r,v).grip);addFeature(v,'shotmaker-lighting-materials-v1');});
 rigEdit((r,v)=>{const e=configure(r,v);e.role='net';e.grip.gridDegrees=10;addFeature(v,'shotmaker-lighting-materials-v1');});
 rigEdit((r,v)=>{const e=configure(r,v);e.role='bounce';e.object.kind='bounceReflector';e.grip.materialID='lee-216-white-diffusion';addFeature(v,'shotmaker-lighting-materials-v1');});
 rigEdit((r,v)=>{configure(r,v);r.elements=Array.from({length:16},()=>{const e=structuredClone(r.elements[0]);e.object.id=randomUUID();return e;});},true);
 rigEdit((r,v)=>{configure(r,v);r.elements=Array.from({length:17},()=>{const e=structuredClone(r.elements[0]);e.object.id=randomUUID();return e;});});
 for(const [count,accept] of [[64,true],[65,false]])rigEdit(r=>{r.elements=Array.from({length:count},()=>{const e=rigElement();e.object.kind='partitionWall';e.role='wall';delete e.lamp;return e;});},accept);
});
