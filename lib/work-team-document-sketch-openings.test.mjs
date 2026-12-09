import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// Synthetic server cases, not native-generated originals or physical scans.
const feature='floorplan-sketch-openings-v1',groupID='D3100000-0000-4000-8000-000000000001',roomID='D3100000-0000-4000-8000-000000000002';
const fixture=name=>JSON.parse(readFileSync(new URL('./fixtures/team-documents/'+name,import.meta.url)));
const mime=kind=>'application/vnd.cinegenius.'+kind+'+json';
const bytes=v=>Buffer.from(JSON.stringify(v));
function check(v){const kind=v.format==='cinegenius.floorplan'?'floorplan':'shotmaker',b=bytes(v),before=Buffer.from(b);const result=validateTeamDocumentContent(b,'SYNTHETIC.'+(kind==='floorplan'?'cgplan':'cgshot'),mime(kind));assert.deepEqual(b,before);return result;}
function floor(points=[{x:0,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}]){
 const v=fixture('floor-simple.cgplan');
 v.document.schemaVersion=6;v.document.requiredFeatures=[feature,'unscaled-room-group-v1'];
 v.requiredFeatures=['floorplan-v1',...v.document.requiredFeatures].sort();
 v.document.plan={source:'manual',segments:[]};
 v.document.editorState={templates:[],shots:[],sketchGroup:{version:1,id:groupID,rooms:[{id:roomID,name:'Synthetic room',kind:'indoor',points}]}};
 Object.assign(v.document.objects[0],{kind:'window',center:{x:2,z:0},width:1,depth:0.15,rotation:0,sketchOpening:{version:1,groupID,roomID,edgeIndex:0}});
 return v;
}
const marker=v=>v.document.objects[0],group=v=>v.document.editorState.sketchGroup;
const reject=change=>{const v=floor();change(v);assert.throws(()=>check(v));};
function calibrate(v,factor,pivot={x:0,z:0}){
 group(v).calibration={version:1,origin:'known-edge',metresPerDrawingUnit:factor,pivot};
 const o=marker(v);o.center={x:pivot.x+(o.center.x-pivot.x)*factor,z:pivot.z+(o.center.z-pivot.z)*factor};o.width*=factor;o.depth*=factor;
 return v;
}

test('raw and calibrated bound openings preserve original values and exact content features',()=>{
 const raw=floor();assert.doesNotThrow(()=>check(raw));
 const metric=calibrate(floor(),2);assert.equal(marker(metric).width,2);assert.doesNotThrow(()=>check(metric));
 for(const kind of ['door','doubleDoor','slidingDoor','window','opening']){const v=floor();marker(v).kind=kind;assert.doesNotThrow(()=>check(v));}
});
test('discovery advertises the content-validated sketch-opening feature in both formats',()=>{
 const formats=teamDocumentFeatureFormats();assert.deepEqual(formats.map(f=>f.features.length),[17,24]);assert.ok(formats.every(f=>f.features.includes(feature)));
});
test('raw dimensions do not loosen the old metric path; thin calibrated depths survive',()=>{
 const v=floor([{x:-10000,z:-10000},{x:10000,z:-10000},{x:10000,z:10000},{x:-10000,z:10000}]);
 Object.assign(marker(v),{center:{x:0,z:-10000},width:5000,depth:30000});assert.doesNotThrow(()=>check(v));
 marker(v).depth=30000.01;assert.throws(()=>check(v));
 const thin=floor();marker(thin).depth=0.001;calibrate(thin,2);assert.doesNotThrow(()=>check(thin));
 delete marker(thin).sketchOpening;thin.document.requiredFeatures=['unscaled-room-group-v1'];thin.requiredFeatures=['floorplan-v1','unscaled-room-group-v1'];assert.throws(()=>check(thin));
});
for(const [name,change] of [
 ['null binding',v=>marker(v).sketchOpening=null],['unknown binding key',v=>marker(v).sketchOpening.unit='metres'],
 ['future version',v=>marker(v).sketchOpening.version=2],['boolean version',v=>marker(v).sketchOpening.version=true],
 ['missing room',v=>delete marker(v).sketchOpening.roomID],['same group and room',v=>marker(v).sketchOpening.roomID=groupID],
 ['foreign group',v=>marker(v).sketchOpening.groupID=randomUUID()],['foreign room',v=>marker(v).sketchOpening.roomID=randomUUID()],
 ['negative edge',v=>marker(v).sketchOpening.edgeIndex=-1],['fractional edge',v=>marker(v).sketchOpening.edgeIndex=0.5],
 ['boolean edge',v=>marker(v).sketchOpening.edgeIndex=true],['edge above wire bound',v=>marker(v).sketchOpening.edgeIndex=24],
 ['edge not in this room',v=>marker(v).sketchOpening.edgeIndex=4],['wrong actual edge',v=>marker(v).sketchOpening.edgeIndex=1],
 ['non-indoor host',v=>group(v).rooms[0].kind='outdoor'],['unbound group',v=>delete v.document.editorState.sketchGroup],
 ['wrong object kind',v=>marker(v).kind='camera'],['source ID alias',v=>marker(v).sourceID=roomID],
 ['unknown center unit',v=>marker(v).center.unit='metres'],['subnormal dimension',v=>marker(v).depth=Number.MIN_VALUE],
 ['collapsed threshold',v=>marker(v).width=2**-1022],['off-wall center',v=>marker(v).center.z=0.000001],
 ['wrong angle',v=>marker(v).rotation=90],['genuine overwidth',v=>marker(v).width=4.000001],
 ['missing outer feature',v=>v.requiredFeatures=v.requiredFeatures.filter(f=>f!==feature)],
 ['missing inner feature',v=>v.document.requiredFeatures=v.document.requiredFeatures.filter(f=>f!==feature)],
 ['noncanonical inner order',v=>v.document.requiredFeatures.reverse()],
 ['invented feature',v=>delete marker(v).sketchOpening],
])test('reject '+name,()=>reject(change));
test('new typed markers cannot silently default omitted values or discard null sources',()=>{
 for(const key of ['isHidden','openingStyle','openingReversed','fieldOfView'])for(const value of [undefined,null])reject(v=>{if(value===undefined)delete marker(v)[key];else marker(v)[key]=value;});
 for(const key of ['sourceID','geometry','filmEquipment'])reject(v=>marker(v)[key]=null);
});
test('contiguous subdivisions extend a host; corners and a different room never extend it',()=>{
 const v=floor([{x:0,z:0},{x:1,z:0},{x:2,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}]);marker(v).width=3.5;assert.doesNotThrow(()=>check(v));
 const corner=floor([{x:0,z:0},{x:1,z:0},{x:2,z:0.1},{x:4,z:0.1},{x:4,z:3},{x:0,z:3}]);marker(corner).width=3.5;assert.throws(()=>check(corner));
 const other=floor();marker(other).width=5;group(other).rooms.push({...structuredClone(group(other).rooms[0]),id:randomUUID(),points:[{x:4,z:0},{x:8,z:0},{x:8,z:3},{x:4,z:3}]});assert.throws(()=>check(other));
});
test('R2 raw collinear topology is retained through 5000x calibration',()=>{
 const v=floor([{x:0,z:0},{x:0.0005,z:1e-14},{x:0.001,z:0},{x:0.001,z:0.001},{x:0,z:0.001}]);
 Object.assign(marker(v),{center:{x:0.0005,z:0},width:0.0008,depth:0.0001});
 assert.doesNotThrow(()=>check(v));calibrate(v,5000,{x:0,z:0.001});assert.doesNotThrow(()=>check(v));
});
test('R2 full metric width keeps ULP-only excess; real overwidth is rejected',()=>{
 const v=floor([{x:10,z:20},{x:14.63,z:20},{x:14.63,z:23},{x:10,z:23}]);
 Object.assign(marker(v),{center:{x:(10+14.63)/2,z:20},width:14.63-10});calibrate(v,0.1/(14.63-10),{x:10,z:20});
 assert.doesNotThrow(()=>check(v));marker(v).width+=1e-6;assert.throws(()=>check(v));
});
test('all Shotmaker bases derive features and validate bindings, including unused bases',()=>{
 const v=floor(),shot=fixture('shotmaker-multicamera.cgshot');v.document.id=randomUUID();
 shot.document.bases.push({id:v.document.id,snapshot:v.document});shot.requiredFeatures=[...new Set([...shot.requiredFeatures,...v.requiredFeatures])].sort();
 assert.doesNotThrow(()=>check(shot));marker(v).sketchOpening.roomID=randomUUID();assert.throws(()=>check(shot));
});
test('actual working source validation commits a valid bound original and refuses a forged host',async()=>{
 for(const valid of [true,false]){
  const v=floor();if(!valid)marker(v).sketchOpening.roomID=randomUUID();const source=bytes(v),sha=createHash('sha256').update(source).digest('hex');
  const caller={userId:'user_SyntheticSketchOpening',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),upload=randomUUID(),asset=randomUUID(),calls=[];
  const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:randomUUID(),folderId:randomUUID()};
  const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{
   assert.deepEqual(c,caller);calls.push(action);
   if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:mime('floorplan'),size:source.length,sha256:sha};
   return {...base,state:action==='asset_commit'?'assetReady':'pending'};
  },download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
  if(valid)await transfer.commit(caller,team,bundle,asset);else await assert.rejects(()=>transfer.commit(caller,team,bundle,asset));
  assert.equal(calls.includes('asset_commit'),valid);assert.equal(createHash('sha256').update(source).digest('hex'),sha);
 }
});
