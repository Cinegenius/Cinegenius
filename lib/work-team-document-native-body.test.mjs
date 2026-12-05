import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {createWorkingTransfer} from './work-team-working-transfer.ts';

// Actual Mac current353/old29 generated/decoded synthetic originals. Native
// results are separately bound evidence, not executions performed by Node.
const root=new URL('./fixtures/team-camera-body/native-r1/',import.meta.url);
const read=name=>readFileSync(new URL(name,root)),sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(read('fixture-manifest.safe.json'));
assert.equal(manifest.entries.length,96);
for(const e of manifest.entries){const b=read(e.path);assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);}
for(const e of manifest.entries.filter(e=>e.kind==='portable'))test('actual native Body portable result matches: '+e.path,()=>{
 const b=read(e.path),before=Buffer.from(b),v=JSON.parse(b),kind=v.format==='cinegenius.floorplan'?'floorplan':'shotmaker';
 const check=()=>validateTeamDocumentContent(b,e.path,'application/vnd.cinegenius.'+kind+'+json');
 if(e.expectedCurrentAccept){assert.deepEqual(check(),{kind,formatVersion:1});assert.ok(v.requiredFeatures.every(tag=>teamDocumentFeatureFormats().find(f=>f.kind===kind).features.includes(tag)));}
 else assert.throws(check);
 assert.deepEqual(b,before);assert.deepEqual(v.requiredFeatures,e.requiredFeatures);
});
for(const e of manifest.entries.filter(e=>e.kind==='working'))test('actual native Body working source is validated before commit: '+e.path,async()=>{
 const m=inspectWorkingManifest(read(e.path)),source=read(e.sourceAssetPath),asset=m.assets[0];
 assert.equal(m.assets.length,1);assert.equal(source.length,asset.size);assert.equal(sha(source),asset.sha256);
 const caller={userId:'user_SyntheticBodyNative',sessionHash:'a'.repeat(64)},team=randomUUID(),bundle=randomUUID(),upload=randomUUID(),file=randomUUID(),folder=randomUUID(),calls=[];
 const base={version:1,accountId:caller.userId,teamId:team,bundleId:bundle,fileId:file,folderId:folder};
 const transfer=createWorkingTransfer({storageOrigin:'https://synthetic.invalid',rpc:async(c,action)=>{assert.deepEqual(c,caller);calls.push(action);if(action==='part')return {...base,state:'uploadRequired',uploadId:upload,versionId:randomUUID(),ownerId:caller.userId,assetId:asset.id,bucket:'workspace-team-files',path:team+'/'+upload+'/original',mime:asset.mime,size:asset.size,sha256:asset.sha256};return {...base,state:action==='asset_commit'?'assetReady':'pending'};},download:async()=>source,sign:async()=>{throw Error('unexpected signing');},validateImage:async()=>{throw Error('unexpected image');}});
 await transfer.commit(caller,team,bundle,asset.id);assert.equal(calls.filter(c=>c==='asset_commit').length,1);assert.equal(sha(source),asset.sha256);
});
test('local Body archives do not become accepted portable Team uploads',()=>{
 for(const e of manifest.entries.filter(e=>['floor','library'].includes(e.kind)))assert.throws(()=>validateTeamDocumentContent(read(e.path),'SYNTHETIC.cgplan','application/vnd.cinegenius.floorplan+json'));
});
test('actual current/old29 direct Body parity and full representation outcomes remain bound',()=>{
 const old=JSON.parse(read('old29-result.safe.json'));
 assert.equal(old.fixtureManifestSHA256,sha(read('fixture-manifest.safe.json')));assert.equal(old.allPassed,true);assert.equal(old.entries.length,96);
 assert.equal(old.actualAccepted,61);assert.equal(old.actualRejected,35);assert.equal(old.environmentRepresentationsRejected,12);
 for(const row of old.entries){const input=manifest.entries.find(e=>e.path===row.path);assert.ok(input);assert.equal(row.passed,true);assert.equal(row.actualAcceptance,input.expectedOld29Accept);}
 assert.equal(old.directBodyParity.length,27);for(const row of old.directBodyParity){assert.equal(row.passed,true);assert.equal(row.currentAccepted,row.old29Accepted);}
});
test('native Unicode/null/catalog-ID observations match actual original scalars and portable outcomes',()=>{
 const bytes=read(manifest.bodyObservationsPath);assert.equal(sha(bytes),manifest.bodyObservationsSHA256);const observations=JSON.parse(bytes);assert.equal(observations.length,27);
 for(const o of observations){assert.equal(sha(Buffer.from(o.rawBodyJSON)),o.rawBodySHA256);const entry=manifest.entries.find(e=>e.path===o.portablePath);assert.ok(entry);assert.equal(entry.expectedCurrentAccept,o.portableAccepted);}
 for(const o of observations.filter(o=>o.name.startsWith('optional-'))){assert.equal(o.bodyDecodeAccepted,true);assert.equal(o.portableAccepted,false);}
 const long=observations.find(o=>o.name==='unicode-one-egc-over-1600-utf16'),text=JSON.parse(long.rawBodyJSON).manufacturer;
 assert.equal(text.length,1701);assert.equal([...new Intl.Segmenter('und',{granularity:'grapheme'}).segment(text)].length,1);assert.equal(long.portableAccepted,true);
 const endings={lf:'\n',cr:'\r',crlf:'\r\n',u0085:'\u0085',u2028:'\u2028',u2029:'\u2029'};
 for(const [name,end] of Object.entries(endings)){const o=observations.find(o=>o.name==='future-id-terminal-'+name);assert.ok(JSON.parse(o.rawBodyJSON).catalogID.endsWith(end));assert.equal(o.catalogIDRegexMatched,false);assert.equal(o.bodyDecodeAccepted,false);assert.equal(o.portableAccepted,false);}
 const last=observations.find(o=>o.name==='future-id-100-ascii-plus-lf');assert.equal(JSON.parse(last.rawBodyJSON).catalogID.length,101);assert.equal(last.catalogIDRegexMatched,false);assert.equal(last.portableAccepted,false);
});
