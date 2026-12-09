import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceCameraField,workspaceRotate,workspaceCanvasBounds} from './browser-workspace-geometry.ts';
import {createWorkspaceFloor,encodeWorkspaceDocument} from './browser-workspace-document.ts';
import {createWorkspaceShotmaker,addCamera} from './browser-workspace-shotmaker.ts';
import {workspaceProductionOverview} from './browser-workspace-overview.ts';
for(const [rotation,axis,sign] of [[0,'x',1],[90,'z',1],[180,'x',-1],[270,'z',-1]])test('native37 camera direction '+rotation+' degrees preserves document bytes',()=>{
 const e=createWorkspaceFloor('Direction','Room'),o={id:'camera',kind:'camera',label:'A',center:{x:0,z:0},width:1,depth:.5,rotation,fieldOfView:60};e.document.objects=[o];const before=encodeWorkspaceDocument(null,e);
 const field=workspaceCameraField(o).map(p=>workspaceRotate(p,rotation));const mid={x:(field[1].x+field[2].x)/2,z:(field[1].z+field[2].z)/2};assert.ok(mid[axis]*sign>1.7);assert.ok(Math.abs(mid[axis==='x'?'z':'x'])<1e-10);assert.deepEqual(encodeWorkspaceDocument(null,e),before);
});
const inside=(b,p)=>assert.ok(p.x>=b.x&&p.x<=b.x+b.width&&p.z>=b.z&&p.z<=b.z+b.height,JSON.stringify({b,p}));
test('fit includes a 100 by 50 rotated map, including upper and lower corners',()=>{
 const e=createWorkspaceFloor('Map','Room');e.document.editorState.mapReference={center:{x:0,z:0},widthMetres:100,heightMetres:50,rotation:45,hidden:false};const b=workspaceCanvasBounds(e.document,[]);const q=Math.sqrt(.5);for(const [x,z] of [[50,25],[50,-25],[-50,25],[-50,-25]])inside(b,{x:(x-z)*q,z:(x+z)*q});
});
test('fit includes a long narrow marker at 90 degrees and the rotated floor',()=>{
 const e=createWorkspaceFloor('Long','Room');e.document.rotationDegrees=90;const o={id:'long',kind:'table',center:{x:20,z:20},width:100,depth:.1,rotation:90};const b=workspaceCanvasBounds(e.document,[o]);for(const p of [{x:30,z:20.05},{x:-70,z:20.05},{x:-70,z:19.95},{x:30,z:19.95}])inside(b,p);
});
test('monitor and dolly markers remain equipment but never inflate actual camera count',()=>{
 let e=createWorkspaceShotmaker('Counts','Setup');e=addCamera(e,e.document.setups[0].id,'A');const camera=e.document.setups[0].cameras[0];e.document.setups[0].cameras.push({...camera,id:crypto.randomUUID(),kind:'monitor'},{...camera,id:crypto.randomUUID(),kind:'cameraDolly'});const o=workspaceProductionOverview(e);assert.equal(o.setups[0].cameraCount,1);
});
