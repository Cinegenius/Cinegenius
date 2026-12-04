import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {inspectWorkingManifest} from './work-team-working-content.ts';
import {validateTeamDocumentContent} from './work-team-document-content.ts';
import {parseTeamDocumentJSON} from './work-team-document-json.ts';

const root=process.env.CG_WORKING_FIXTURES;
assert.ok(root,'Use only the explicit native-produced synthetic fixture directory');
const files=readdirSync(root).filter(name=>name.endsWith('.json'));
assert.equal(files.length,26,'One Continuity, ten imported-document, twelve editable-form and three plan/Shotmaker manifests');
for(const file of files) {
 test('actual native source framing and immutable asset bindings: '+file,()=>{
  const bytes=readFileSync(join(root,file)),value=inspectWorkingManifest(bytes);
  assert.equal(value.bytes,bytes.length);assert.equal(value.sha256,createHash('sha256').update(bytes).digest('hex'));
  for(const asset of value.assets) {
   const data=readFileSync(join(root,asset.id+'.bin'));
   assert.equal(data.length,asset.size);assert.equal(createHash('sha256').update(data).digest('hex'),asset.sha256);
   if(value.tool==='plans'||value.tool==='shotmaker')validateTeamDocumentContent(data,'original.'+(value.tool==='plans'?'cgplan':'cgshot'),asset.mime);
  }
 });
}
const original=JSON.parse(readFileSync(join(root,'continuity.json'),'utf8'));
const clone=()=>structuredClone(original);
const rejects=edit=>{const value=clone();edit(value);assert.throws(()=>inspectWorkingManifest(Buffer.from(JSON.stringify(value))));};
test('neither account authority nor provider URLs enter the portable frame',()=>{
 rejects(v=>v.accountId='user_Foreign');rejects(v=>v.assets[0].url='https://outside.invalid/photo');
 rejects(v=>v.document.series.projectID=randomUUID());rejects(v=>v.document.photos[0].record.storageID=randomUUID());
});
test('unknown versions and tools or a dishonest tool label are rejected',()=>{
 rejects(v=>v.version=true);rejects(v=>v.version=2);rejects(v=>v.tool='newtool');rejects(v=>v.tool='dispos');
});
test('missing unused or duplicate media cannot be committed as a full series',()=>{
 rejects(v=>v.assets.pop());rejects(v=>v.assets.push({...v.assets[0],id:randomUUID()}));rejects(v=>v.assets.push(v.assets[0]));
 rejects(v=>v.document.photos.pop());rejects(v=>v.document.photos.push(v.document.photos[0]));
});
test('foreign media references and contradictory checksums sizes MIME or roles fail closed',()=>{
 rejects(v=>v.document.photos[0].originalAssetID=randomUUID());
 rejects(v=>v.assets[0].sha256='e'.repeat(64));rejects(v=>v.assets[0].size++);
 rejects(v=>v.assets[0].size=true);rejects(v=>v.assets[0].size=26214401);
 rejects(v=>v.assets[0].mime='application/zip');rejects(v=>v.assets[0].role='unknown');
});
test('series photo ownership ordering and real capture metadata are constrained',()=>{
 rejects(v=>v.document.photos[0].record.seriesID=randomUUID());rejects(v=>v.document.photos[0].record.ordinal=0);
 rejects(v=>v.document.photos[0].record.orientation=9);rejects(v=>v.document.photos[0].record.pixelWidth=40000);
 rejects(v=>v.document.photos[0].record.captureSource='unknown');rejects(v=>v.document.photos[0].record.captureUTCOffsetMinutes=841);
});
test('unknown native payload fields cannot silently enter Continuity',()=>{
 rejects(v=>v.document.future=true);rejects(v=>v.document.series.future=true);rejects(v=>v.document.photos[0].record.future=true);
});
test('duplicate root and escaped-equivalent nested JSON keys are rejected',()=>{
 const bytes=readFileSync(join(root,'continuity.json'),'utf8');
 assert.throws(()=>inspectWorkingManifest(Buffer.from(bytes.replace('"version":1','"version":1,"version":1'))));
 assert.throws(()=>parseTeamDocumentJSON(Buffer.from('{"x":1,"\\u0078":2}')));
});
test('legacy parser defaults stay exact while the separate bounded manifest can hold working dictionaries',()=>{
 const data=Buffer.from(JSON.stringify(Object.fromEntries(Array.from({length:129},(_,i)=>['field'+i,i]))));
 assert.throws(()=>parseTeamDocumentJSON(data));
 assert.equal(Object.keys(parseTeamDocumentJSON(data,{maxBytes:16*1024*1024,maxDepth:64,maxKeys:100_000})).length,129);
 for(const limits of [{maxDepth:65},{maxKeys:100_001},{maxBytes:25*1024*1024+1},{maxDepth:0}])assert.throws(()=>parseTeamDocumentJSON(data,limits));
});
test('draft frame omits private history and binds its one complete original',()=>{
 const good=JSON.parse(readFileSync(join(root,'draft-callSheet.json'),'utf8'));
 for(const mutate of [v=>v.document.draft.management={},v=>v.document.draft.reanalysisOrigin={},v=>v.document.draft.workspace.schedulePublications=[],v=>v.document.draft.document.sha256='e'.repeat(64),v=>v.document.sourceAssetID=randomUUID()]) {
  const value=structuredClone(good);mutate(value);assert.throws(()=>inspectWorkingManifest(Buffer.from(JSON.stringify(value))));
 }
});
