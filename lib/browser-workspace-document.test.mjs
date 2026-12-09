import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorkspaceFloor,decodeWorkspaceDocument,encodeWorkspaceDocument,renameWorkspaceDocument,workspaceMime,workspaceText} from './browser-workspace-document.ts';
import {addWorkspaceObject,updateWorkspaceObject,deleteWorkspaceObject,addWorkspaceRoom,updateWorkspaceRoom,calibrateWorkspaceSketch,workspaceRooms,workspaceFloor} from './browser-workspace-floorplan.ts';
import {validateTeamDocumentContent,teamDocumentFeatureFormats} from './work-team-document-content.ts';
const names=['floor-simple.cgplan','floor-complex.cgplan','floor-sensor-synthetic.cgplan','shotmaker-multicamera.cgshot'];
const read=name=>readFileSync(new URL('./fixtures/team-documents/'+name,import.meta.url));
const valid=e=>assert.doesNotThrow(()=>validateTeamDocumentContent(Buffer.from(encodeWorkspaceDocument(null,e)),'document'+(e.format.endsWith('floorplan')?'.cgplan':'.cgshot'),workspaceMime(e)));
for(const name of names)test('no-op export is byte-identical and isolated: '+name,()=>{
  const bytes=read(name),original=Buffer.from(bytes),source=decodeWorkspaceDocument(bytes,teamDocumentFeatureFormats());
  bytes.fill(0);
  assert.equal(Buffer.from(encodeWorkspaceDocument(source,source.envelope)).equals(original),true);
  const changed=renameWorkspaceDocument(source.envelope,'Edited title');valid(changed);
  const key=name.endsWith('cgplan')?'name':'title';
  assert.deepEqual({...changed.document,[key]:source.envelope.document[key]},source.envelope.document);
  assert.deepEqual(source.envelope,JSON.parse(original));
});
test('unknown features and duplicate-key input are refused without an edited export',()=>{
  const value=JSON.parse(read(names[0]));value.requiredFeatures.push('future-v9');value.requiredFeatures.sort();
  assert.throws(()=>decodeWorkspaceDocument(new TextEncoder().encode(JSON.stringify(value)),teamDocumentFeatureFormats()));
  assert.throws(()=>decodeWorkspaceDocument(new TextEncoder().encode('{"format":"cinegenius.floorplan","format":"cinegenius.shotmaker"}'),teamDocumentFeatureFormats()));
});
test('new sketch remains explicitly unscaled until a measured edge is supplied',()=>{
  const sketch=createWorkspaceFloor('My plan','Room');valid(sketch);
  const room=sketch.document.editorState.sketchGroup.rooms[0];
  const measured=calibrateWorkspaceSketch(sketch,room.id,0,10);valid(measured);
  assert.equal(measured.document.editorState.sketchGroup.calibration.metresPerDrawingUnit,2);
  assert.equal(sketch.document.editorState.sketchGroup.calibration,undefined);
  assert.throws(()=>calibrateWorkspaceSketch(sketch,room.id,0,0));
  assert.throws(()=>calibrateWorkspaceSketch(measured,room.id,0,5));
});
for(const name of names.filter(n=>n.endsWith('cgplan')))test('camera add/move/undo-source preservation: '+name,()=>{
  const initial=decodeWorkspaceDocument(read(name),teamDocumentFeatureFormats()).envelope;
  const added=addWorkspaceObject(initial,'camera','B',{x:2,z:3});valid(added);
  const camera=added.document.objects.at(-1);
  const moved=updateWorkspaceObject(added,camera.id,{center:{x:3,z:2},rotation:90,note:'Camera note'});valid(moved);
  assert.deepEqual(moved.document.editorState,initial.document.editorState);
  assert.deepEqual(moved.document.objects.slice(0,-1),initial.document.objects);
  assert.deepEqual(camera.center,{x:2,z:3});
  const removed=deleteWorkspaceObject(moved,camera.id);valid(removed);
  assert.deepEqual(removed.document.objects,initial.document.objects);
  assert.throws(()=>updateWorkspaceObject(added,camera.id,{width:0}));
  assert.throws(()=>updateWorkspaceObject(added,camera.id,{center:{x:Infinity,z:0}}));
});
test('room editing rejects crossed contours and preserves templates and other rooms',()=>{
  const initial=decodeWorkspaceDocument(read('floor-complex.cgplan'),teamDocumentFeatureFormats()).envelope;
  const added=addWorkspaceRoom(initial,'Extra room',[{x:10,z:0},{x:14,z:0},{x:14,z:3},{x:10,z:3}]);valid(added);
  assert.deepEqual(added.document.editorState.templates,initial.document.editorState.templates);
  const room=workspaceRooms(workspaceFloor(added)).at(-1).room;
  const renamed=updateWorkspaceRoom(added,room.id,{name:'Studio'});valid(renamed);
  assert.throws(()=>updateWorkspaceRoom(added,room.id,{points:[{x:0,z:0},{x:2,z:2},{x:0,z:2},{x:2,z:0}]}));
  assert.equal(room.name,'Extra room');
});
test('adding a metric room to an older plan negotiates the exact native feature set',()=>{
  const initial=decodeWorkspaceDocument(read('floor-simple.cgplan'),teamDocumentFeatureFormats()).envelope;
  const added=addWorkspaceRoom(initial,'Room',[{x:7,z:0},{x:10,z:0},{x:10,z:3},{x:7,z:3}]);valid(added);
  assert.equal(added.document.schemaVersion,5);
  assert.deepEqual(added.requiredFeatures,['floorplan-v1','rooms-v1']);
});

test('server discovery alone never opts the editor into future features',()=>{
 const value=JSON.parse(read('floor-simple.cgplan'));value.requiredFeatures.push('future-v9');value.requiredFeatures.sort();
 const future=teamDocumentFeatureFormats().map(f=>({...f,features:[...f.features,'future-v9']}));
 assert.throws(()=>decodeWorkspaceDocument(Buffer.from(JSON.stringify(value)),future));
});
test('text limits match native graphemes, including combining accents',()=>{
 const label='e\u0301'.repeat(100);assert.equal(workspaceText(label,100),label);
 assert.throws(()=>workspaceText(label+'x',100));
 valid(renameWorkspaceDocument(createWorkspaceFloor('Test','Room'),label));
});
