import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
const root=new URL('./fixtures/team-documents/native37-map/',import.meta.url);
const observations=JSON.parse(readFileSync(new URL('result.safe.json',root))).observations;
const pins=JSON.parse(readFileSync(new URL('fixture-manifest.safe.json',root))).files;
for(const o of observations)test('actual native37/server acceptance agrees: '+o.path,()=>{
 const bytes=readFileSync(new URL(o.path,root)),pin=pins[o.path];
 assert.equal(bytes.length,pin.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256);
 const before=Buffer.from(bytes),kind=o.path.endsWith('.cgplan')?'floorplan':'shotmaker';
 const check=()=>validateTeamDocumentContent(bytes,o.path.split('/').at(-1),'application/vnd.cinegenius.'+kind+'+json');
 if(o.accepted)assert.deepEqual(check(),{kind,formatVersion:1});else assert.throws(check);
 assert.deepEqual(bytes,before);
});
test('MapReference is negotiated in both exact supported feature lists',()=>{
 const f=teamDocumentFeatureFormats();assert.deepEqual(f.map(v=>v.features.length),[17,24]);
 assert.ok(f.every(v=>v.features.filter(x=>x==='floorplan-map-reference-v1').length===1));
});
