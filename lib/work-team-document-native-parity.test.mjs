import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateTeamDocumentContent} from './work-team-document-content.ts';
const root=new URL('./fixtures/team-light-environment/native-parity/',import.meta.url);
const observations=JSON.parse(readFileSync(new URL('observations.json',root)));
assert.equal(observations.caseCount,44);
assert.equal(observations.results.length,44);
const check=b=>validateTeamDocumentContent(b,'synthetic.cgplan','application/vnd.cinegenius.floorplan+json');
for(const result of observations.results)test('actual native portable lamp parity: '+result.id,()=>{
 const bytes=readFileSync(new URL(result.portablePath,root)),before=Buffer.from(bytes);
 assert.equal(bytes.length,result.portableSize);assert.equal(createHash('sha256').update(bytes).digest('hex'),result.portableSHA256);
 result.portable.accepted?assert.doesNotThrow(()=>check(bytes)):assert.throws(()=>check(bytes));assert.deepEqual(bytes,before);
 // A direct local decode may normalize nil; portable imports must not lose it.
 if(result.mutation==='null'){assert.equal(result.localLamp.accepted,true);assert.equal(result.portable.accepted,false);}
});
test('independently native-accepted single grapheme label keeps every combining scalar',()=>{
 const b=readFileSync(new URL('counterexample-label-grapheme.cgplan',root)),v=JSON.parse(b),label=v.document.objects[0].label;
 assert.equal(label.length,2001);assert.equal([...new Intl.Segmenter('und',{granularity:'grapheme'}).segment(label)].length,1);
 assert.doesNotThrow(()=>check(b));assert.equal(JSON.parse(b).document.objects[0].label,label);
 v.document.objects[0].label='a'.repeat(101);assert.throws(()=>check(Buffer.from(JSON.stringify(v))));
});
test('native-rejected reordered inner capabilities are refused rather than silently rewritten',()=>{
 const b=readFileSync(new URL('counterexample-feature-order.cgplan',root)),before=Buffer.from(b);assert.throws(()=>check(b));assert.deepEqual(b,before);
 const old=JSON.parse(readFileSync(new URL('./fixtures/team-documents/floor-complex.cgplan',import.meta.url)));
 assert.doesNotThrow(()=>check(Buffer.from(JSON.stringify(old))));assert.ok(old.document.requiredFeatures.length>1);old.document.requiredFeatures.reverse();assert.throws(()=>check(Buffer.from(JSON.stringify(old))));
 const shot=JSON.parse(readFileSync(new URL('./fixtures/team-light-environment/native-r2/unused-base.cgshot',import.meta.url)));
 const snapshot=shot.document.bases.find(b=>(b.snapshot.requiredFeatures?.length??0)>1).snapshot;snapshot.requiredFeatures.reverse();
 assert.throws(()=>validateTeamDocumentContent(Buffer.from(JSON.stringify(shot)),'synthetic.cgshot','application/vnd.cinegenius.shotmaker+json'));
});
