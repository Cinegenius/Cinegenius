import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// Actual Mac-generated synthetic originals from the independently bound
// current353/old29 execution. Earlier native-r2 fixtures remain untouched.
const root=new URL('./fixtures/team-light-environment/native-rig-r3/',import.meta.url);
const read=name=>readFileSync(new URL(name,root)),sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(read('fixture-manifest.safe.json'));
assert.equal(manifest.entries.length,48);
for(const e of manifest.entries){const b=read(e.path);assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);}
for(const e of manifest.entries.filter(e=>e.kind==='portable'))test('native353 complete original accepted unchanged: '+e.path,()=>{
 const b=read(e.path),before=Buffer.from(b),v=JSON.parse(b),kind=v.format==='cinegenius.floorplan'?'floorplan':'shotmaker';
 assert.deepEqual(validateTeamDocumentContent(b,e.path,'application/vnd.cinegenius.'+kind+'+json'),{kind,formatVersion:1});
 assert.deepEqual(b,before);assert.deepEqual(v.requiredFeatures,e.declaredFeatures);
 assert.ok(v.requiredFeatures.every(tag=>teamDocumentFeatureFormats().find(f=>f.kind===kind).features.includes(tag)));
});
for(const e of manifest.entries.filter(e=>e.kind==='working'))test('native353 working original checks the full source before committing: '+e.path,async()=>{
 const m=inspectWorkingManifest(read(e.path)),source=read(e.sourceAssetPath),asset=m.assets[0];
 assert.equal(m.assets.length,1);assert.equal(source.length,asset.size);assert.equal(sha(source),asset.sha256);
 const caller={userId:'user_SyntheticRig',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),upload=randomUUID(),file=randomUUID(),folder=randomUUID(),calls=[];
 const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:file,folderId:folder};
 const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset.id,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:asset.mime,size:asset.size,sha256:asset.sha256};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
 await transfer.commit(caller,team,bundle,asset.id);assert.equal(calls.filter(c=>c==='asset_commit').length,1);
 assert.equal(sha(source),asset.sha256);
});
test('raw native353 local representations remain outside the portable Team format',()=>{
 for(const e of manifest.entries.filter(e=>['floor','library'].includes(e.kind)))assert.throws(()=>validateTeamDocumentContent(read(e.path),'SYNTHETIC.cgplan','application/vnd.cinegenius.floorplan+json'));
});
test('actual old29 decoder evidence is bound to these48 originals, including rig-only acceptance and environment refusal',()=>{
 const observed=JSON.parse(read('old29-result.safe.json'));
 assert.equal(observed.manifestSHA256,sha(read('fixture-manifest.safe.json')));assert.equal(observed.results.length,48);assert.equal(observed.allPassed,true);
 assert.equal(observed.results.filter(r=>r.actualAcceptance).length,12);assert.equal(observed.results.filter(r=>!r.actualAcceptance).length,36);
 for(const row of observed.results){const input=manifest.entries.find(e=>e.path===row.path);assert.ok(input);assert.equal(row.passed,true);assert.equal(row.actualAcceptance,input.expectedOld29Accept);}
 for(const prefix of ['rig-only','environment-and-rig'])for(const suffix of ['.cgshot','.cgw','.library.json'])assert.equal(observed.results.find(r=>r.path===prefix+suffix).actualAcceptance,prefix==='rig-only');
});
