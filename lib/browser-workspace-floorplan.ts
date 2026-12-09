import {WorkspaceEditError, createWorkspaceObject, workspaceNumber, workspaceText, workspaceUUID} from './browser-workspace-document';
import type {WorkspaceEnvelope, WorkspaceFloor, WorkspaceObject, WorkspacePoint, WorkspaceRoom} from './browser-workspace-document';
import {refreshWorkspaceFloorFeatures} from './browser-workspace-floor-features';

const same = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
export function workspaceFloor(envelope: WorkspaceEnvelope): WorkspaceFloor {
  if (envelope.format !== 'cinegenius.floorplan') throw new WorkspaceEditError('invalid');
  return envelope.document as WorkspaceFloor;
}
function commit(envelope: WorkspaceEnvelope, floor: WorkspaceFloor): WorkspaceEnvelope {
  return refreshWorkspaceFloorFeatures(envelope, {...floor, revision: (Number(floor.revision) || 0) + 1});
}
export function workspaceRooms(floor: WorkspaceFloor): {room: WorkspaceRoom; sketch: boolean}[] {
  return [...(floor.editorState?.rooms ?? []).map(room => ({room, sketch: false})), ...(floor.editorState?.sketchGroup?.rooms ?? []).map(room => ({room, sketch: true}))];
}
export function workspaceRoomPoint(floor: WorkspaceFloor, point: WorkspacePoint, sketch: boolean): WorkspacePoint {
  const calibration = sketch && floor.editorState?.sketchGroup?.calibration;
  return calibration ? {x: calibration.pivot.x + (point.x - calibration.pivot.x) * calibration.metresPerDrawingUnit, z: calibration.pivot.z + (point.z - calibration.pivot.z) * calibration.metresPerDrawingUnit} : point;
}
export function addWorkspaceObject(envelope: WorkspaceEnvelope, kind: 'camera' | 'filmLight' | 'table' | 'chair', label: string, point: WorkspacePoint): WorkspaceEnvelope {
  const floor = workspaceFloor(envelope);
  if ((floor.objects?.length ?? 0) >= 200) throw new WorkspaceEditError('limit');
  return commit(envelope, {...floor, schemaVersion: Math.max(4, floor.schemaVersion), objects: [...(floor.objects ?? []), createWorkspaceObject(kind, label, point)]});
}
export function updateWorkspaceObject(envelope: WorkspaceEnvelope, id: string, patch: Partial<Pick<WorkspaceObject, 'center' | 'width' | 'depth' | 'rotation' | 'label' | 'note' | 'isHidden'>>): WorkspaceEnvelope {
  const floor = workspaceFloor(envelope), object = floor.objects?.find(item => same(item.id, id));
  if (!object) throw new WorkspaceEditError('invalid');
  if (Object.keys(patch).some(key => !['center', 'width', 'depth', 'rotation', 'label', 'note', 'isHidden'].includes(key))) throw new WorkspaceEditError('invalid');
  if ((object.sketchOpening || object.sourceID) && ['center', 'width', 'depth', 'rotation'].some(key => Object.hasOwn(patch, key))) throw new WorkspaceEditError('linkedGeometry');
  if (patch.center) {workspaceNumber(patch.center.x, -10000, 10000); workspaceNumber(patch.center.z, -10000, 10000);}
  if (patch.width !== undefined) workspaceNumber(patch.width, .05, 100);
  if (patch.depth !== undefined) workspaceNumber(patch.depth, .05, 100);
  if (patch.rotation !== undefined) workspaceNumber(patch.rotation, -36000, 36000);
  if (patch.label !== undefined) workspaceText(patch.label, 100);
  if (patch.note !== undefined) workspaceText(patch.note, 500);
  const changed:WorkspaceObject = {...object, ...patch};
  // Maintain circular native catalogue geometry instead of introducing an invalid oval.
  if (['roundTable', 'standingTable', 'stool'].includes(object.kind) && (patch.width !== undefined || patch.depth !== undefined)) changed.width = changed.depth = patch.width ?? patch.depth!;
  const environment=object.environment as {obstacle?:{shape:string}}|undefined;
  if(environment?.obstacle?.shape==='cylinder'&&(patch.width!==undefined||patch.depth!==undefined))changed.width=changed.depth=patch.width??patch.depth!;
  const geometry=changed.geometry as {points:WorkspacePoint[]}|undefined;
  if(geometry){const angle=changed.rotation*Math.PI/180;for(const p of geometry.points){const x=p.x*changed.width,z=p.z*changed.depth;workspaceNumber(changed.center.x+x*Math.cos(angle)-z*Math.sin(angle),-10000,10000);workspaceNumber(changed.center.z+x*Math.sin(angle)+z*Math.cos(angle),-10000,10000);}}
  return commit(envelope, {...floor, objects: floor.objects!.map(item => same(item.id, id) ? changed : item)});
}
export function deleteWorkspaceObject(envelope: WorkspaceEnvelope, id: string): WorkspaceEnvelope {
  const floor = workspaceFloor(envelope);
  if (floor.editorState?.shots.some(shot => same(shot.cameraObjectID, id))) throw new WorkspaceEditError('referenced');
  return commit(envelope, {...floor, objects: (floor.objects ?? []).filter(item => !same(item.id, id))});
}

export function validWorkspaceContour(points: WorkspacePoint[]): boolean {
  if (points.length < 3 || points.length > 24 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(p.x) > 10000 || Math.abs(p.z) > 10000)) return false;
  const cross = (a: WorkspacePoint, b: WorkspacePoint, c: WorkspacePoint) => (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  const on = (a: WorkspacePoint, b: WorkspacePoint, p: WorkspacePoint) => Math.abs(cross(a,b,p)) < 1e-7 && p.x >= Math.min(a.x,b.x)-1e-7 && p.x <= Math.max(a.x,b.x)+1e-7 && p.z >= Math.min(a.z,b.z)-1e-7 && p.z <= Math.max(a.z,b.z)+1e-7;
  let area = 0;
  for (let i=0; i<points.length; i++) {
    const a=points[i], b=points[(i+1)%points.length], c=points[(i+2)%points.length];
    if (Math.hypot(a.x-b.x,a.z-b.z)<.001 || Math.abs(cross(a,b,c))<1e-7 && (a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z)>1e-7) return false;
    area += a.x*b.z-b.x*a.z;
    for(let j=i+1;j<points.length;j++) {
      if(j===i+1 || i===0 && j===points.length-1) continue;
      const c=points[j], d=points[(j+1)%points.length];
      if(cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0 || on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) return false;
    }
  }
  return Math.abs(area)>1e-7;
}

export function updateWorkspaceRoom(envelope: WorkspaceEnvelope, id: string, patch: {name?: string; points?: WorkspacePoint[]}): WorkspaceEnvelope {
  const floor=workspaceFloor(envelope), entry=workspaceRooms(floor).find(entry=>same(entry.room.id,id));
  if (!entry) throw new WorkspaceEditError('invalid');
  if (patch.name !== undefined) workspaceText(patch.name,100,true);
  if (patch.points) {
    if ((floor.objects ?? []).some(object => object.sketchOpening && same((object.sketchOpening as {roomID: string}).roomID,id))) throw new WorkspaceEditError('linkedGeometry');
    if (!validWorkspaceContour(patch.points)) throw new WorkspaceEditError('bounds');
    const measured=!entry.sketch || !!floor.editorState?.sketchGroup?.calibration;
    if(measured) {
      const points=patch.points.map(p=>workspaceRoomPoint(floor,p,entry.sketch));
      if (points.some((p,i)=> {const n=points[(i+1)%points.length],length=Math.hypot(n.x-p.x,n.z-p.z); return length<.05 || length>100;}) || Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x))>100 || Math.max(...points.map(p=>p.z))-Math.min(...points.map(p=>p.z))>100) throw new WorkspaceEditError('bounds');
    }
  }
  const map=(rooms: WorkspaceRoom[])=>rooms.map(room=>same(room.id,id)?{...room,...patch}:room);
  const editor={...floor.editorState!};
  if(entry.sketch) editor.sketchGroup={...editor.sketchGroup!,rooms:map(editor.sketchGroup!.rooms)};
  else editor.rooms=map(editor.rooms!);
  return commit(envelope,{...floor,editorState:editor});
}

export function addWorkspaceRoom(envelope: WorkspaceEnvelope,name: string,points: WorkspacePoint[]): WorkspaceEnvelope {
  const floor=workspaceFloor(envelope); workspaceText(name,100,true);
  if(workspaceRooms(floor).length>=50) throw new WorkspaceEditError('limit');
  if(!validWorkspaceContour(points)) throw new WorkspaceEditError('bounds');
  const editor={templates:[],shots:[],...floor.editorState};
  const room={id:workspaceUUID(),name,kind:'indoor',points};
  if(editor.sketchGroup) {
    // New outlines in a calibrated plan are supplied in world units.
    const c=editor.sketchGroup.calibration;
    const raw=c?points.map(p=>({x:c.pivot.x+(p.x-c.pivot.x)/c.metresPerDrawingUnit,z:c.pivot.z+(p.z-c.pivot.z)/c.metresPerDrawingUnit})):points;
    editor.sketchGroup={...editor.sketchGroup,rooms:[...editor.sketchGroup.rooms,{...room,points:raw}]};
    const next=commit(envelope,{...floor,editorState:editor});
    return updateWorkspaceRoom(next,room.id,{points:raw});
  }
  editor.rooms=[...(editor.rooms??[]),{...room,version:1}];
  const ordered=[...(floor.requiredFeatures??[])];
  if(!ordered.includes('rooms-v1')) {
    const following=ordered.findIndex(feature=>['unscaled-room-group-v1','solar-world-anchor-v1'].includes(feature));
    ordered.splice(following<0?ordered.length:following,0,'rooms-v1');
  }
  const next=commit({...envelope,requiredFeatures:[...new Set([...envelope.requiredFeatures,'rooms-v1'])].sort()},{...floor,schemaVersion:Math.max(5,floor.schemaVersion),requiredFeatures:ordered,editorState:editor});
  return updateWorkspaceRoom(next,room.id,{points});
}

export function calibrateWorkspaceSketch(envelope: WorkspaceEnvelope, roomID: string, edge: number, metres: number): WorkspaceEnvelope {
  const floor=workspaceFloor(envelope), group=floor.editorState?.sketchGroup, room=group?.rooms.find(r=>same(r.id,roomID));
  if(!room || !group || group.calibration || !Number.isInteger(edge) || edge<0 || edge>=room.points.length) throw new WorkspaceEditError('invalid');
  // Bound openings require the native topology conversion; never detach them.
  if((floor.objects??[]).some(object=>object.sketchOpening)) throw new WorkspaceEditError('linkedGeometry');
  workspaceNumber(metres,.05,100);
  const a=room.points[edge],b=room.points[(edge+1)%room.points.length],scale=metres/Math.hypot(a.x-b.x,a.z-b.z);
  const next=commit(envelope,{...floor,editorState:{...floor.editorState!,sketchGroup:{...group,calibration:{version:1,origin:'known-edge',metresPerDrawingUnit:scale,pivot:{...a}}}}});
  for(const item of group.rooms) updateWorkspaceRoom(next,item.id,{points:item.points});
  return next;
}
