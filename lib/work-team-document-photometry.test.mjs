import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {validateTeamFileContent} from './work-team-file-content.ts';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';
import {createTeamPhotometryRegistry,TEAM_PHOTOMETRY_FEATURE as tag,TEAM_PHOTOMETRY_INDEX_SHA256} from './work-team-document-photometry.ts';

// Native-generated public synthetic examples. Never production/user documents.
const root=new URL('./fixtures/team-photometry/native-r3/',import.meta.url);
const read=name=>readFileSync(new URL(name,root)),json=name=>JSON.parse(read(name));
const sha=b=>createHash('sha256').update(b).digest('hex'),encode=v=>Buffer.from(JSON.stringify(v));
const manifest=json('fixture-manifest.safe.json');
const originals=JSON.parse(readFileSync(new URL('./work-team-document-photometry-data.json',import.meta.url)));
const index=JSON.parse(originals.indexUTF8),profiles=originals.profilesUTF8.map(JSON.parse);
const kind=v=>v.format==='cinegenius.floorplan'?'floorplan':'shotmaker';
const file=v=>'Synthetic.'+(kind(v)==='floorplan'?'cgplan':'cgshot');
const mime=v=>'application/vnd.cinegenius.'+kind(v)+'+json';
const check=v=>validateTeamDocumentContent(encode(v),file(v),mime(v));
const rig=v=>v.document.setups[0].lighting;
const lamp=v=>rig(v).elements[0].lamp;
const edit=(change,accept=false)=>{const v=json('rig-only-shot.cgshot');change(v);if(accept)check(v);else assert.throws(()=>check(v));return v;};

test('native manifests, actual reader reports and all immutable profile bytes are bound',()=>{
 assert.equal(manifest.syntheticOnly,true);assert.equal(manifest.entries.length,44);
 assert.equal(manifest.profileCount,587);assert.equal(sha(originals.indexUTF8),TEAM_PHOTOMETRY_INDEX_SHA256);
 assert.equal(manifest.profileIndexSHA256,TEAM_PHOTOMETRY_INDEX_SHA256);
 for(const e of manifest.entries){const b=read(e.path);assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);}
 for(const [i,e] of index.profiles.entries()){assert.equal(sha(originals.profilesUTF8[i]),e.sha256);assert.equal(profiles[i].id,e.id);assert.equal(e.file,e.id+'.json');}
 for(const reader of ['current32','old31']){
  const actual=json(reader+'-result.safe.json');assert.equal(actual.manifestSHA256,sha(read('fixture-manifest.safe.json')));assert.equal(actual.allPassed,true);
  assert.equal(actual.results.length,44);assert.equal(actual.rejectedMalformed,22);assert.equal(actual.acceptedLegacy,5);
  for(const r of actual.results){const e=manifest.entries.find(e=>e.path===r.path);assert.equal(r.actualAcceptance,e[reader+'Accept']);assert.equal(r.passed,true);}
 }
 assert.equal(json('current32-result.safe.json').acceptedNew,17);assert.equal(json('old31-result.safe.json').rejectedNew,17);
 const roundtrips=json(manifest.profileRoundtripsPath);assert.equal(sha(read(manifest.profileRoundtripsPath)),manifest.profileRoundtripsSHA256);
 assert.equal(roundtrips.length,587);assert.ok(roundtrips.every(r=>r.actualRoundtripPassed&&index.profiles.some(e=>e.id===r.id&&e.sha256===r.profileSHA256)));
});

for(const e of manifest.entries.filter(e=>e.kind==='portable'))test('actual native portable/file bytes: '+e.path,async()=>{
 const b=read(e.path),before=Buffer.from(b),v=JSON.parse(b);
 if(e.current32Accept){assert.deepEqual(validateTeamDocumentContent(b,file(v),mime(v)),{kind:kind(v),formatVersion:1});await validateTeamFileContent(b,file(v),mime(v));}
 else {assert.throws(()=>validateTeamDocumentContent(b,file(v),mime(v)));await assert.rejects(()=>validateTeamFileContent(b,file(v),mime(v)));}
 assert.deepEqual(b,before);
});

// Local-only representations cannot be uploaded raw. Embed their actual inner
// objects into an explicitly synthetic portable wrapper to exercise each guard.
for(const e of manifest.entries.filter(e=>['rig','floor','library'].includes(e.kind)))test('native local boundary / rig-only synthetic wrapper: '+e.path,()=>{
 const raw=json(e.path);assert.throws(()=>validateTeamDocumentContent(read(e.path),'Raw.cgshot','application/vnd.cinegenius.shotmaker+json'));
 if(e.kind!=='rig')return; // Account-bound archives require native export/rebinding.
 const v=json('rig-only-shot.cgshot');v.document.setups[0].lighting=raw;v.requiredFeatures=['shotmaker-v1','shotmaker-lighting-v1',...(raw.elements.some(e=>e.lamp?.photometry!==undefined)?[tag]:[])].sort();
 if(e.current32Accept)check(v);else assert.throws(()=>check(v));
});

for(const e of manifest.entries.filter(e=>e.kind==='working'))test('actual working source validated before asset commit: '+e.path,async()=>{
 const m=inspectWorkingManifest(read(e.path)),source=read(e.sourceAssetPath),asset=m.assets[0];
 assert.equal(m.assets.length,1);assert.equal(source.length,asset.size);assert.equal(sha(source),asset.sha256);
 const caller={userId:'user_SyntheticPhotometry',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),upload=randomUUID(),calls=[];let downloaded=false;
 const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:randomUUID(),folderId:randomUUID()};
 const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset.id,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:asset.mime,size:asset.size,sha256:asset.sha256};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>{downloaded=true;return source;},sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
 if(e.current32Accept)await transfer.commit(caller,team,bundle,asset.id);else await assert.rejects(()=>transfer.commit(caller,team,bundle,asset.id));
 assert.equal(downloaded,true);assert.equal(calls.filter(c=>c==='asset_commit').length,e.current32Accept?1:0);assert.equal(sha(source),asset.sha256);
});

test('closed references reject null, extra fields, wrong primitives and noncanonical IDs/digests',()=>{
 for(const value of [null,true,0,'profile',[],{}])edit(v=>lamp(v).photometry=value);
 for(const key of ['version','profileID','profileSHA256'])edit(v=>delete lamp(v).photometry[key]);
 edit(v=>lamp(v).photometry.extra='data');
 for(const version of [true,false,null,0,2,1.1,'1'])edit(v=>lamp(v).photometry.version=version);
 for(const id of ['',null,3,'-id','A','a/b','a'.repeat(97),'unknown-id','é','a\n'])edit(v=>lamp(v).photometry.profileID=id);
 for(const hash of ['',null,true,'0'.repeat(64),'F'.repeat(64),'0'.repeat(63),'0'.repeat(65)])edit(v=>lamp(v).photometry.profileSHA256=hash);
 edit(v=>lamp(v).photometry.profileID+='\n');edit(v=>lamp(v).photometry.profileSHA256+='\n');
 edit(v=>lamp(v).photometry.profileSHA256=index.profiles[0].sha256);
});

test('all587 exact profile bindings preserve bounded planning fields, and reject identity mismatches',()=>{
 for(const [i,p] of profiles.entries()){
  // Synthetic settings, distinct from actual native byte-roundtrip evidence.
  const v=json('rig-only-shot.cgshot'),l=lamp(v),c=p.configuration;
  Object.assign(l,{fixtureID:p.fixtureID,technology:c.technology,form:c.form,modifier:c.modifier,kelvin:c.kelvin,beamDegrees:c.beamDegrees,sourceWatts:c.sourceWatts??1200,inputWatts:999999,relativeOutput:7,photometry:{version:1,profileID:p.id,profileSHA256:index.profiles[i].sha256}});
  if(c.modifierID!==undefined)l.modifierID=c.modifierID;else delete l.modifierID;
  check(v);assert.equal(l.inputWatts,999999);assert.equal(l.relativeOutput,7);
  for(const key of ['fixtureID','technology','form','modifier','modifierID','kelvin','beamDegrees']){
   const changed=structuredClone(v);lamp(changed)[key]=typeof l[key]==='number'?l[key]+0.01:'mismatch';assert.throws(()=>check(changed),p.id+':'+key);
  }
  if(c.sourceWatts!==undefined){const changed=structuredClone(v);delete lamp(changed).sourceWatts;assert.throws(()=>check(changed));lamp(changed).sourceWatts=c.sourceWatts===1e6?c.sourceWatts-1:c.sourceWatts+1;assert.throws(()=>check(changed));}
  else {delete l.sourceWatts;check(v);l.sourceWatts=1e6;check(v);}
  for(const key of ['inputWatts','relativeOutput','sourceWatts']){const changed=structuredClone(v);lamp(changed)[key]=1e6+1;assert.throws(()=>check(changed));}
  l.dimmer=0;l.gridDegrees=179;l.diffusionStops=16;l.tiltDegrees=-90;check(v);
 }
});

test('legacy arbitrary model snapshots and omitted refs retain their original behavior',()=>{
 const v=json('rig-only-shot.cgshot');delete lamp(v).photometry;delete rig(v).requiredFeatures;v.requiredFeatures=v.requiredFeatures.filter(f=>f!==tag);
 lamp(v).fixtureID='Unknown fixture from a later catalogue';lamp(v).modifierID='Custom optic';check(v);
 for(const key of ['fixtureID','modifierID','sourceWatts','inputWatts'])delete lamp(v)[key];check(v);
 v.requiredFeatures.push(tag);v.requiredFeatures.sort();assert.throws(()=>check(v));
});

test('hidden, disabled and unused sources still require exact inner and outer tags',()=>{
 edit(v=>{rig(v).elements[0].enabled=false;rig(v).elements[0].object.isHidden=true;},true);
 edit(v=>delete rig(v).requiredFeatures);edit(v=>rig(v).requiredFeatures=null);edit(v=>rig(v).requiredFeatures=[tag,tag]);
 for(const name of ['practical-floor.cgplan','unused-base-shot.cgshot','combined-env-sketch-rig.cgshot']){
  const v=json(name),floors=kind(v)==='floorplan'?[v.document]:v.document.bases.map(b=>b.snapshot);
  for(const floor of floors){const old=[...floor.requiredFeatures];floor.requiredFeatures=[...old].reverse();assert.throws(()=>check(v),'portable inner order: '+name);floor.requiredFeatures=old;
   floor.requiredFeatures=old.filter(f=>f!==tag);assert.throws(()=>check(v));floor.requiredFeatures=old;}
  check(v);v.requiredFeatures=v.requiredFeatures.filter(f=>f!==tag);assert.throws(()=>check(v));
 }
});

test('registry corruption cannot introduce an unbound profile or silently advertise partial support',()=>{
 const changed=structuredClone(originals);changed.profilesUTF8[0]+=' ';assert.throws(()=>createTeamPhotometryRegistry(changed));
 changed.profilesUTF8[0]=originals.profilesUTF8[1];assert.throws(()=>createTeamPhotometryRegistry(changed));
 changed.profilesUTF8.pop();assert.throws(()=>createTeamPhotometryRegistry(changed));
 assert.throws(()=>createTeamPhotometryRegistry({...originals,indexUTF8:originals.indexUTF8+' '}));
 const formats=teamDocumentFeatureFormats();assert.deepEqual(formats.map(f=>f.features.length),[17,24]);
 for(const f of formats){assert.deepEqual(f.features,[...new Set(f.features)].sort());assert.ok(f.features.includes(tag));}
});

test('all587 actual native lamp byte originals match prior R3 hashes and validate in both portable kinds',()=>{
 const nativeRoot=new URL('./fixtures/team-photometry/native-lamps-r1/',import.meta.url);
 const readNative=path=>readFileSync(new URL(path,nativeRoot));
 const native=JSON.parse(readNative('encoded-lamp-manifest.safe.json')),prior=json(manifest.profileRoundtripsPath);
 assert.equal(native.actualCount,587);assert.equal(native.entries.length,587);assert.equal(native.allMatchExistingR3Hashes,true);
 assert.equal(native.r3ProfileRowsSHA256,sha(read(manifest.profileRoundtripsPath)));
 assert.equal(native.rawProfileIndexSHA256,TEAM_PHOTOMETRY_INDEX_SHA256);
 for(const e of native.entries){
  const bytes=readNative(e.path),old=prior.find(r=>r.id===e.profileID);assert.equal(bytes.length,e.bytes);assert.equal(sha(bytes),e.encodedLampSHA256);assert.equal(e.encodedLampSHA256,old.encodedLampSHA256);assert.equal(e.rawProfileSHA256,old.profileSHA256);
  for(const name of ['rig-only-shot.cgshot','practical-floor.cgplan']){
   const v=json(name),originalLamp=kind(v)==='shotmaker'?lamp(v):v.document.objects[0].environment.practical.lamp;
   // Splice exact UTF-8 native lamp bytes, without reserializing their numbers.
   const marker=JSON.stringify(originalLamp),template=JSON.stringify(v);assert.equal(template.split(marker).length,2);
   const wrapped=Buffer.from(template.replace(marker,()=>bytes.toString('utf8')));
   assert.deepEqual(validateTeamDocumentContent(wrapped,file(v),mime(v)),{kind:kind(v),formatVersion:1});
  }
 }
});

test('actual R4 reader distinguishes local feature sets from strict portable array order',()=>{
 const r4=new URL('./fixtures/team-photometry/native-order-r4/',import.meta.url),readOrder=path=>readFileSync(new URL(path,r4));
 const preparation=JSON.parse(readOrder('preparation-receipt.safe.json')),observed=JSON.parse(readOrder('observations.safe.json'));
 assert.equal(observed.length,4);
 for(const e of observed){const bytes=readOrder(e.path),binding=preparation.files[e.path];assert.equal(sha(bytes),binding.sha256);assert.equal(bytes.length,binding.bytes);assert.equal(e.passed,true);
  if(e.path.endsWith('.floor.json')){assert.equal(e.accepted,true);continue;}
  assert.equal(e.accepted,false);const v=JSON.parse(bytes);assert.throws(()=>validateTeamDocumentContent(bytes,file(v),mime(v)));
 }
});
