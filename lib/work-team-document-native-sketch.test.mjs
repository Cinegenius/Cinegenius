import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// Actual Mac-generated synthetic originals from Core31R3, not production data.
const root=new URL('./fixtures/team-sketch-openings/native-r3/',import.meta.url);
const read=name=>readFileSync(new URL(name,root)),sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(read('fixture-manifest.safe.json')),parity=JSON.parse(read('portable-parity-manifest.safe.json'));
assert.equal(manifest.entries.length,84);assert.equal(parity.length,9);
for(const e of [...manifest.entries,...parity]){const b=read(e.path);assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);}
const check=(b,path)=>{const kind=path.endsWith('.cgplan')?'floorplan':'shotmaker';return validateTeamDocumentContent(b,path,'application/vnd.cinegenius.'+kind+'+json');};
for(const e of manifest.entries.filter(e=>e.kind==='portable'))test('actual Core31R3 original accepted unchanged: '+e.path,()=>{
 const b=read(e.path),before=Buffer.from(b),value=JSON.parse(b),kind=e.path.endsWith('.cgplan')?'floorplan':'shotmaker';
 assert.deepEqual(check(b,e.path),{kind,formatVersion:1});assert.deepEqual(b,before);assert.deepEqual(value.requiredFeatures,e.declaredFeatures);
 assert.ok(value.requiredFeatures.every(f=>teamDocumentFeatureFormats().find(v=>v.kind===kind).features.includes(f)));
});
for(const e of parity)test('actual native portable acceptance parity: '+e.name,()=>{
 const b=read(e.path),before=Buffer.from(b);
 e.nativePortableAccepted?assert.doesNotThrow(()=>check(b,e.path)):assert.throws(()=>check(b,e.path));assert.deepEqual(b,before);
 assert.equal(e.nativeTypedAccepted,true);assert.equal(e.nativePortableAccepted,e.name==='baseline');
});
for(const e of manifest.entries.filter(e=>e.kind==='working'))test('actual Core31R3 working source validated before commit: '+e.path,async()=>{
 const m=inspectWorkingManifest(read(e.path)),source=read(e.sourceAssetPath),asset=m.assets[0];
 assert.equal(m.assets.length,1);assert.equal(source.length,asset.size);assert.equal(sha(source),asset.sha256);
 const caller={userId:'user_SyntheticNativeSketch',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),upload=randomUUID(),calls=[];
 const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:randomUUID(),folderId:randomUUID()};
 const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset.id,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:asset.mime,size:asset.size,sha256:asset.sha256};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
 await transfer.commit(caller,team,bundle,asset.id);assert.equal(calls.filter(c=>c==='asset_commit').length,1);assert.equal(sha(source),asset.sha256);
});
test('local floor/library representations do not become portable upload formats',()=>{
 for(const e of manifest.entries.filter(e=>['floor','library'].includes(e.kind)))assert.throws(()=>check(read(e.path),'SYNTHETIC.cgplan'));
});
test('actual old30 run is bound to all84 originals, with8 old accepts and76 new refusals',()=>{
 const observed=JSON.parse(read('old30-result.safe.json'));
 assert.equal(observed.manifestSHA256,sha(read('fixture-manifest.safe.json')));assert.equal(observed.results.length,84);assert.equal(observed.allPassed,true);
 assert.equal(observed.acceptedLegacy,8);assert.equal(observed.rejectedNew,76);assert.equal(observed.discovery15And22Parsed,true);
 for(const result of observed.results){const input=manifest.entries.find(e=>e.path===result.path);assert.ok(input);assert.equal(result.passed,true);assert.equal(result.actualAcceptance,input.expectedOld30Accept);}
});
test('historical15/22 discovery accepted by old30 is preserved beneath the photometry extension',()=>{
 const discovery=JSON.parse(read(manifest.discoveryPath)),formats=teamDocumentFeatureFormats();
 assert.deepEqual(discovery.formats.map(f=>f.features.length),[15,22]);
 assert.deepEqual(discovery.formats,formats.map(f=>({...f,features:f.features.filter(tag=>tag!=='lighting-photometry-v1')})));
});
