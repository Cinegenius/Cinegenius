import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
import {parseTeamDocumentJSON} from './work-team-document-json.ts';
const mime=kind=>'application/vnd.cinegenius.'+kind+'+json';
const fixture=name=>readFileSync(new URL('./fixtures/team-documents/'+name,import.meta.url));
const names=['floor-simple.cgplan','floor-complex.cgplan','floor-sensor-synthetic.cgplan','shotmaker-multicamera.cgshot'];
test('advertised features cover accepted originals without promising the unimplemented environment',()=>{
 const formats=teamDocumentFeatureFormats();
 for(const name of names){const value=JSON.parse(fixture(name)),kind=name.endsWith('cgplan')?'floorplan':'shotmaker',supported=formats.find(f=>f.kind===kind).features;
  assert.ok(value.requiredFeatures.every(feature=>supported.includes(feature)));assert.ok(!supported.includes('floorplan-light-environment-v1'));
  if(kind==='floorplan')value.document.requiredFeatures=[...(value.document.requiredFeatures??[]),'floorplan-light-environment-v1'];
  value.requiredFeatures.push('floorplan-light-environment-v1');value.requiredFeatures.sort();
  assert.throws(()=>validateTeamDocumentContent(Buffer.from(JSON.stringify(value)),name,mime(kind)));
 }
 // Callers cannot mutate the parser's feature allowlist through a previous response.
 formats[0].features.push('future');assert.ok(!teamDocumentFeatureFormats()[0].features.includes('future'));
});
for(const name of names)test('native-generated synthetic original is accepted unchanged: '+name,()=>{
 const bytes=fixture(name),before=Buffer.from(bytes),kind=name.endsWith('cgplan')?'floorplan':'shotmaker';
 assert.deepEqual(validateTeamDocumentContent(bytes,name,mime(kind)),{kind,formatVersion:1});assert.deepEqual(bytes,before);
});
function reject(change,name='floor-complex.cgplan'){
 const value=JSON.parse(fixture(name));change(value);
 assert.throws(()=>validateTeamDocumentContent(Buffer.from(JSON.stringify(value)),name,mime(name.endsWith('cgplan')?'floorplan':'shotmaker')));
}
for(const key of ['ownerID','locationID','projectID','teamDestination','path','deletedIDs'])test('portable floor refuses imported authority/extra field '+key,()=>reject(v=>v.document[key]='injected'));
for(const [name,change] of [
 ['unknown format',v=>v.format='application/json'],['unknown version',v=>v.version=2],['boolean version',v=>v.version=true],
 ['missing feature',v=>v.requiredFeatures.pop()],['unknown feature',v=>v.requiredFeatures.push('future')],['duplicate feature',v=>v.requiredFeatures.push(v.requiredFeatures[0])],['noncanonical feature order',v=>v.requiredFeatures.reverse()],
 ['unknown nested field',v=>v.document.objects[0].nativeURL='file:///tmp/private'],['duplicate object',v=>v.document.objects.push(v.document.objects[0])],
 ['invalid room geometry',v=>v.document.editorState.sketchGroup.rooms[0].points[1]=v.document.editorState.sketchGroup.rooms[0].points[0]],
 ['unrecognized object',v=>v.document.objects[0].kind='future'],['invalid template bytes',v=>v.document.editorState.templates[0].originalData=Buffer.from('not an image').toString('base64')],
 ['noncanonical base64',v=>v.document.editorState.templates[0].originalData+='\n'],['sensor bytes on manual plan',v=>v.document.capturedRoomData='AQ=='],
 ])test(name,()=>reject(change));
for(const [name,change] of [
 ['imported shot owner',v=>v.document.ownerID='another'],['imported base owner',v=>v.document.bases[0].snapshot.ownerID='another'],
 ['foreign setup',v=>v.document.shots[0].setupID='00000000-0000-0000-0000-000000000000'],
 ['foreign camera',v=>v.document.shots[0].cameraObjectID='00000000-0000-0000-0000-000000000000'],
 ['foreign profile',v=>v.document.shots[0].cameraProfileID='00000000-0000-0000-0000-000000000000'],
 ['missing simultaneous partner',v=>v.document.shots.splice(1)],['duplicate shot number',v=>{const a=v.document.shots[0],b=v.document.shots[1];b.number=a.number;b.episode=a.episode;b.scene=a.scene;}],
 ['moving path outside plan bounds',v=>v.document.shots[0].movementPath=[{x:0,z:0},{x:101,z:0}]],
 ])test(name,()=>reject(change,'shotmaker-multicamera.cgshot'));
test('extensions and MIME stay paired; no generic JSON archive',()=>{
 const bytes=fixture(names[0]);for(const [name,type] of [['Floor.json','application/json'],['Floor.cgshot',mime('floorplan')],['Floor.cgplan',mime('shotmaker')]])assert.throws(()=>validateTeamDocumentContent(bytes,name,type));
});
for(const source of ['{"a":1,"a":2}','{"a":1,"\\u0061":2}','{"n":1e999}','{"a":1}false','{"a":01}','[true,]','["\\ud800"]'])test('bounded JSON rejects '+source,()=>{
 // Lone surrogates cannot be portable UTF-8 strings accepted by Foundation.
 assert.throws(()=>parseTeamDocumentJSON(Buffer.from(source)));
});
test('JSON refuses excessive nesting and malformed UTF-8',()=>{
 assert.throws(()=>parseTeamDocumentJSON(Buffer.from('['.repeat(34)+'0'+']'.repeat(34))));assert.throws(()=>parseTeamDocumentJSON(Buffer.from([0xff])));
});
