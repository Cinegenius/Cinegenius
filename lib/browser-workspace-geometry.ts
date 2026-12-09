import type {WorkspaceFloor,WorkspaceObject,WorkspacePoint} from './browser-workspace-document';
import {workspaceRooms,workspaceRoomPoint} from './browser-workspace-floorplan';

export function workspaceRotate(point:WorkspacePoint,degrees:number,center:WorkspacePoint={x:0,z:0}):WorkspacePoint {
  const a=degrees*Math.PI/180,x=point.x-center.x,z=point.z-center.z;
  return {x:center.x+x*Math.cos(a)-z*Math.sin(a),z:center.z+x*Math.sin(a)+z*Math.cos(a)};
}
export function workspaceRectangle(center:WorkspacePoint,width:number,depth:number,rotation:number):WorkspacePoint[] {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>workspaceRotate({x:center.x+x*width/2,z:center.z+z*depth/2},rotation,center));
}
export function workspaceCameraField(object:WorkspaceObject):WorkspacePoint[] {
  // Native37: zero degrees points along +X; positive rotation points toward +Z.
  // This is the native schematic cone, never a measured optical/light range.
  const radius=Math.max(object.width,object.depth)*2,half=(object.fieldOfView??60)*Math.PI/360;
  return [{x:0,z:0},{x:radius*Math.cos(half),z:-radius*Math.sin(half)},{x:radius*Math.cos(half),z:radius*Math.sin(half)}];
}
export function workspaceCanvasBounds(floor:WorkspaceFloor|null,objects:WorkspaceObject[]) {
  const map=floor?.editorState?.mapReference as {hidden:boolean;center:WorkspacePoint;widthMetres:number;heightMetres:number;rotation:number}|undefined;
  const points:WorkspacePoint[]=[...(map&&!map.hidden?workspaceRectangle(map.center,map.widthMetres,map.heightMetres,map.rotation):[]),
    ...(floor?workspaceRooms(floor).flatMap(entry=>entry.room.points.map(p=>workspaceRoomPoint(floor,p,entry.sketch))):[]),
    ...(floor?.plan.segments??[]).flatMap(s=>[s.start,s.end]),
    ...(floor?.editorState?.templates??[]).filter(t=>!t.hidden).flatMap(t=>workspaceRectangle(t.center as WorkspacePoint,Number(t.displayWidth),Number(t.displayWidth)*Number(t.pixelHeight)/Number(t.pixelWidth),Number(t.rotation))),
    ...objects.filter(o=>!o.isHidden).flatMap(o=>workspaceRectangle(o.center,o.width,o.depth,o.rotation))
  ].map(p=>workspaceRotate(p,Number(floor?.rotationDegrees??0)));
  if(!points.length)return {x:-5,z:-4,width:10,height:8};
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const p of points){minX=Math.min(minX,p.x);minZ=Math.min(minZ,p.z);maxX=Math.max(maxX,p.x);maxZ=Math.max(maxZ,p.z);}
  const width=Math.max(5,maxX-minX),height=Math.max(4,maxZ-minZ);
  return {x:minX-width*.15,z:minZ-height*.15,width:width*1.3,height:height*1.3};
}
