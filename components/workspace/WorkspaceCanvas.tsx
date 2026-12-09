"use client";

import {useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type KeyboardEvent} from 'react';
import {useTranslations} from 'next-intl';
import {Maximize, Minus, Plus} from 'lucide-react';
import type {WorkspaceFloor, WorkspaceObject, WorkspacePoint} from '@/lib/browser-workspace-document';
import {workspaceRooms, workspaceRoomPoint} from '@/lib/browser-workspace-floorplan';
import styles from './Workspace.module.css';
import {workspaceCanvasBounds,workspaceCameraField} from '@/lib/browser-workspace-geometry';

export type WorkspaceSelection = {kind: 'object' | 'room'; id: string} | null;
type Props = {
  floor: WorkspaceFloor | null; objects: WorkspaceObject[]; selection: WorkspaceSelection;
  drawing: boolean; disabled?: boolean;
  readOnlyObjectIds?: string[];
  onSelect: (selection: WorkspaceSelection) => void;
  onMove: (id: string, point: WorkspacePoint) => void;
  onVertex: (roomID: string, index: number, point: WorkspacePoint) => void;
  onDraw: (points: WorkspacePoint[]) => void; onCancelDraw: () => void;
};
type Drag = {pointer: number; start: WorkspacePoint; point: WorkspacePoint; object?: WorkspaceObject; room?: string; vertex?: number};
const pointList=(points: WorkspacePoint[])=>points.map(p=>`${p.x},${p.z}`).join(' ');
function imageSource(data: unknown): string | undefined {
  if(typeof data!=='string')return;
  const mime=data.startsWith('iVBOR')?'image/png':data.startsWith('/9j/')?'image/jpeg':data.startsWith('R0lGOD')?'image/gif':data.startsWith('UklGR')?'image/webp':null;
  return mime ? `data:${mime};base64,${data}` : undefined;
}

export default function WorkspaceCanvas({floor,objects,selection,drawing,disabled,readOnlyObjectIds=[],onSelect,onMove,onVertex,onDraw,onCancelDraw}: Props) {
  const t=useTranslations('BrowserWorkspace'), gridID=useId().replaceAll(':',''), groupRef=useRef<SVGGElement>(null);
  const map=floor?.editorState?.mapReference as {hidden:boolean;center:WorkspacePoint;widthMetres:number;heightMetres:number;rotation:number;opacity:number}|undefined;
  const rooms=useMemo(()=>floor?workspaceRooms(floor).map(entry=>({...entry,points:entry.room.points.map(point=>workspaceRoomPoint(floor,point,entry.sketch))})):[],[floor]);
  const bounds=useMemo(()=>workspaceCanvasBounds(floor,objects),[floor,objects]);
  const [view,setView]=useState(bounds),[drag,setDrag]=useState<Drag|null>(null),[outline,setOutline]=useState<WorkspacePoint[]>([]);
  const pan=useRef<{x:number;y:number;view:typeof view}|null>(null), svgRef=useRef<SVGSVGElement>(null);
  const [viewport,setViewport]=useState({width:800,height:600});
  useLayoutEffect(()=>{
    const svg=svgRef.current;if(!svg)return;
    const measure=()=>{const rect=svg.getBoundingClientRect();if(rect.width>0&&rect.height>0)setViewport(old=>old.width===rect.width&&old.height===rect.height?old:{width:rect.width,height:rect.height});};
    measure();const observer=new ResizeObserver(measure);observer.observe(svg);window.addEventListener('resize',measure);
    return()=>{observer.disconnect();window.removeEventListener('resize',measure);};
  },[]);
  // SVG meet scaling may be limited by height, especially on a laptop. Keep
  // touch targets and labels in screen pixels without changing stored geometry.
  const pixel=Math.max(view.width/viewport.width,view.height/viewport.height),hit=44*pixel,font=12*pixel,line=pixel;
  const coordinates=(clientX: number,clientY: number): WorkspacePoint|null=>{
    const matrix=groupRef.current?.getScreenCTM();if(!matrix)return null;
    const p=new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());
    return {x:Math.round(p.x*100)/100,z:Math.round(p.y*100)/100};
  };
  const zoom=(factor: number)=>setView(old=>{
    const width=Math.min(20000,Math.max(.5,old.width*factor)),height=old.height*width/old.width;
    return {x:old.x+(old.width-width)/2,z:old.z+(old.height-height)/2,width,height};
  });
  const finish=()=>{if(!disabled&&outline.length>=3){onDraw(outline);setOutline([]);}};
  function down(event: PointerEvent<SVGGElement>, object?: WorkspaceObject, room?: string, vertex?: number) {
    if(disabled||drawing||event.button!==0||object&&readOnlyObjectIds.includes(object.id))return;
    event.stopPropagation();const p=coordinates(event.clientX,event.clientY);if(!p)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({pointer:event.pointerId,start:p,point:p,object,room,vertex});
    onSelect(object?{kind:'object',id:object.id}:{kind:'room',id:room!});
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if(pan.current) {const rect=event.currentTarget.getBoundingClientRect(),ratio=Math.max(pan.current.view.width/rect.width,pan.current.view.height/rect.height);setView({...pan.current.view,x:pan.current.view.x-(event.clientX-pan.current.x)*ratio,z:pan.current.view.z-(event.clientY-pan.current.y)*ratio});return;}
    if(!drag||event.pointerId!==drag.pointer)return;
    const point=coordinates(event.clientX,event.clientY);if(point)setDrag({...drag,point});
  }
  function up(event: PointerEvent<SVGSVGElement>) {
    if(pan.current){pan.current=null;return;}
    if(!drag||event.pointerId!==drag.pointer)return;
    const final=coordinates(event.clientX,event.clientY)??drag.point;setDrag(null);
    if(disabled)return;
    if(drag.object){if(final.x!==drag.start.x||final.z!==drag.start.z)onMove(drag.object.id,{x:drag.object.center.x+final.x-drag.start.x,z:drag.object.center.z+final.z-drag.start.z});}
    else if(drag.room&&drag.vertex!==undefined)onVertex(drag.room,drag.vertex,final);
  }
  function objectKey(event: KeyboardEvent<SVGGElement>, object: WorkspaceObject) {
    if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect({kind:'object',id:object.id});}
    if(!disabled&&!readOnlyObjectIds.includes(object.id)&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const step=event.shiftKey?1:.1;
      onMove(object.id,{x:object.center.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0),z:object.center.z+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)});
    }
  }
  return <div className={styles.canvasWrap}>
    <div className={styles.canvasTools}>
      <span>{floor?.editorState?.sketchGroup&&!floor.editorState.sketchGroup.calibration?t('unscaled'):t('metres')}</span>
      <div><button type="button" onClick={()=>zoom(1.25)} aria-label={t('zoomOut')}><Minus size={18}/></button><button type="button" onClick={()=>zoom(.8)} aria-label={t('zoomIn')}><Plus size={18}/></button><button type="button" onClick={()=>setView(bounds)} aria-label={t('fit')}><Maximize size={18}/></button></div>
    </div>
    <svg ref={svgRef} className={styles.canvas} viewBox={`${view.x} ${view.z} ${view.width} ${view.height}`} aria-label={t('canvas')} role="group" tabIndex={0}
      onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{setDrag(null);pan.current=null;}}
      onPointerDownCapture={event=>{if(event.button===1||event.altKey){event.preventDefault();event.stopPropagation();event.currentTarget.setPointerCapture(event.pointerId);pan.current={x:event.clientX,y:event.clientY,view};return;}if(drawing&&!disabled){event.stopPropagation();const p=coordinates(event.clientX,event.clientY);if(p&&outline.length<24)setOutline([...outline,p]);}}}
      onKeyDown={event=>{if(event.key==='Escape'){setOutline([]);setDrag(null);onCancelDraw();}if(drawing&&event.key==='Enter'){event.preventDefault();finish();}}}
      onPointerDown={event=>{if(event.target!==event.currentTarget&&!(event.target as Element).hasAttribute('data-canvas-background'))return;if(drawing&&!disabled){const p=coordinates(event.clientX,event.clientY);if(p&&outline.length<24)setOutline([...outline,p]);}else onSelect(null);}}>
      <defs><pattern id={gridID} width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="#d4dae1" strokeWidth={line*.55}/></pattern></defs>
      <rect data-canvas-background x={view.x} y={view.z} width={view.width} height={view.height} fill={`url(#${gridID})`}/>
      <g ref={groupRef} transform={`rotate(${Number(floor?.rotationDegrees??0)})`}>
        {map&&!map.hidden&&<rect data-workspace-map x={map.center.x-map.widthMetres/2} y={map.center.z-map.heightMetres/2} width={map.widthMetres} height={map.heightMetres} transform={`rotate(${map.rotation} ${map.center.x} ${map.center.z})`} fill="#b9c7cf22" stroke="#7f94a8" strokeWidth={line} strokeDasharray={`${line*6} ${line*3}`} pointerEvents="none"/>}
        {(floor?.editorState?.templates??[]).filter(template=>!template.hidden).map(template=>{
          const src=imageSource(template.originalData);if(!src)return null;
          const center=template.center as WorkspacePoint,w=Number(template.displayWidth),h=w*Number(template.pixelHeight)/Number(template.pixelWidth);
          return <image key={String(template.id)} href={src} x={center.x-w/2} y={center.z-h/2} width={w} height={h} opacity={Number(template.opacity)} transform={`rotate(${Number(template.rotation)} ${center.x} ${center.z})`} pointerEvents="none"/>;
        })}
        {rooms.map(({room,points,sketch})=>{
          const active=selection?.kind==='room'&&selection.id===room.id;
          const displayed=points.map((point,i)=>drag?.room===room.id&&drag.vertex===i?drag.point:point);
          const x=points.reduce((s,p)=>s+p.x,0)/points.length,z=points.reduce((s,p)=>s+p.z,0)/points.length;
          return <g key={room.id}>
            <polygon points={pointList(displayed)} fill={active?'#c8f42a33':'#dce6ef55'} stroke={active?'#638218':'#8495a6'} strokeWidth={active?line*2:line} strokeDasharray={sketch&&!floor?.editorState?.sketchGroup?.calibration?`${line*5} ${line*4}`:undefined}
              role="button" aria-label={room.name} tabIndex={0} onClick={()=>onSelect({kind:'room',id:room.id})} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect({kind:'room',id:room.id});}}}/>
            <text x={x} y={z} textAnchor="middle" fontSize={font} fill="#47515b" pointerEvents="none">{room.name}</text>
            {active&&!disabled&&displayed.map((p,i)=><g key={i} role="button" tabIndex={0} aria-label={`${room.name} · ${i+1}`} onPointerDown={event=>down(event,undefined,room.id,i)} onKeyDown={event=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();event.stopPropagation();const step=event.shiftKey?1:.1;onVertex(room.id,i,{x:p.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0),z:p.z+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)});}}}><circle data-workspace-hit="vertex" cx={p.x} cy={p.z} r={hit/2} fill="transparent"/><circle cx={p.x} cy={p.z} r={5*pixel} fill="#c8f42a" stroke="#405018" strokeWidth={line}/><text x={p.x+8*pixel} y={p.z-8*pixel} fontSize={font} fill="#405018" pointerEvents="none">{i+1}</text></g>)}
          </g>;
        })}
        {(floor?.plan.segments??[]).map(segment=><line key={segment.id} x1={segment.start.x} y1={segment.start.z} x2={segment.end.x} y2={segment.end.z} stroke={segment.kind==='wall'?'#425466':segment.kind==='window'?'#1980ac':'#a98a52'} strokeWidth={segment.kind==='wall'?line*4:line*2} strokeLinecap="round"/>)}
        {objects.filter(o=>!o.isHidden).map(object=>{
          const active=selection?.kind==='object'&&selection.id===object.id,center=drag?.object?.id===object.id?{x:object.center.x+drag.point.x-drag.start.x,z:object.center.z+drag.point.z-drag.start.z}:object.center;
          const camera=['camera','cameraCrane','cameraTripod','steadicam','gimbal','drone','shoulderRig'].includes(object.kind),light=['filmLight','panelLight','ledTube','softboxLight','lanternLight'].includes(object.kind);
          const fill=camera?'#267994':light?'#b18a15':'#737d8c';
          const geometry=object.geometry as {kind:string;points:WorkspacePoint[]}|undefined;
          return <g key={object.id} transform={`translate(${center.x} ${center.z}) rotate(${object.rotation})`} role="button" tabIndex={0} aria-label={object.label||t(camera?'camera':light?'light':'object')} aria-pressed={active} onPointerDown={event=>down(event,object)} onKeyDown={event=>objectKey(event,object)} className={styles.canvasObject}>
            {camera&&<path data-workspace-camera-field d={`M ${workspaceCameraField(object).map(p=>`${p.x} ${p.z}`).join(' L ')} Z`} fill="#26799418" stroke="#26799455" strokeWidth={line} pointerEvents="none"/>}
            <rect data-workspace-hit="object" x={-Math.max(object.width,hit)/2} y={-Math.max(object.depth,hit)/2} width={Math.max(object.width,hit)} height={Math.max(object.depth,hit)} fill="transparent"/>
            {geometry?<polyline points={pointList([...geometry.points,...(geometry.kind==='polygon'?[geometry.points[0]]:[])].map(p=>({x:p.x*object.width,z:p.z*object.depth})))} fill={geometry.kind==='polygon'?active?'#a2c53544':fill+'44':'none'} stroke={active?'#638218':fill} strokeWidth={line*2}/>:<rect x={-object.width/2} y={-object.depth/2} width={object.width} height={object.depth} rx={Math.min(object.width,object.depth)*.15} fill={active?'#a2c535':fill} stroke={active?'#344710':'#ffffff'} strokeWidth={line*1.5}/>}
            {light&&<circle r={Math.min(object.width,object.depth)*.24} fill="#fff3a4"/>}
            <text y={object.depth/2+16*pixel} fontSize={font} textAnchor="middle" fill="#263745" transform={`rotate(${-object.rotation})`} pointerEvents="none">{object.label}</text>
          </g>;
        })}
        {drawing&&outline.length>0&&<polyline points={pointList(outline)} fill="none" stroke="#759416" strokeWidth={line*2} pointerEvents="none"/>}
      </g>
    </svg>
    {drawing&&<div className={styles.drawHint}><span>{t('drawHint')}</span><button type="button" disabled={disabled||outline.length<3} onClick={finish}>{t('finishRoom')}</button><button type="button" disabled={disabled} onClick={()=>{setOutline([]);onCancelDraw();}}>{t('cancel')}</button></div>}
    {(map&&!map.hidden||(floor?.editorState?.templates??[]).some(template=>!template.hidden&&!imageSource(template.originalData)))&&<p className={styles.hint} role="status">{t('templatePreserved')}</p>}
  </div>;
}
