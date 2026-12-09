"use client";

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Armchair, Camera, Lightbulb, Pentagon, Trash2} from 'lucide-react';
import type {WorkspaceEnvelope, WorkspaceObject, WorkspacePoint} from '@/lib/browser-workspace-document';
import {renameWorkspaceDocument} from '@/lib/browser-workspace-document';
import {addWorkspaceObject,updateWorkspaceObject,deleteWorkspaceObject,addWorkspaceRoom,updateWorkspaceRoom,workspaceFloor,workspaceRooms,calibrateWorkspaceSketch} from '@/lib/browser-workspace-floorplan';
import WorkspaceCanvas, {type WorkspaceSelection} from './WorkspaceCanvas';
import WorkspaceField from './WorkspaceField';
import styles from './Workspace.module.css';

export default function WorkspaceFloorEditor({value,onChange,onError,disabled=false}: {value: WorkspaceEnvelope;onChange: (value: WorkspaceEnvelope)=>void;onError: (error: unknown)=>void;disabled?: boolean}) {
  const t=useTranslations('BrowserWorkspace'),scanner=useTranslations('NativeRoomScanner'),[selection,setSelection]=useState<WorkspaceSelection>(null),[drawing,setDrawing]=useState(false);
  const floor=workspaceFloor(value),objects=floor.objects??[],rooms=workspaceRooms(floor),object=selection?.kind==='object'?objects.find(o=>o.id===selection.id):null,room=selection?.kind==='room'?rooms.find(r=>r.room.id===selection.id):null;
  const unscaled=!!floor.editorState?.sketchGroup&&!floor.editorState.sketchGroup.calibration;
  const run=(operation: ()=>WorkspaceEnvelope)=>{if(disabled)return;try{onChange(operation());}catch(error){onError(error);}};
  const modify=(patch: Partial<Pick<WorkspaceObject,'label'|'note'|'center'|'width'|'depth'|'rotation'>>)=>{if(object)onChange(updateWorkspaceObject(value,object.id,patch));};
  const add=(kind: 'camera'|'filmLight'|'chair')=>run(()=>{
    const next=addWorkspaceObject(value,kind,t(kind==='filmLight'?'light':kind==='camera'?'camera':'chair'),{x:2+objects.length*.25,z:2});
    setSelection({kind:'object',id:(next.document.objects as WorkspaceObject[]).at(-1)!.id});return next;
  });
  function moveVertex(roomID: string,index: number,world: WorkspacePoint) {
    const entry=rooms.find(r=>r.room.id===roomID);if(!entry)return;
    const c=entry.sketch&&floor.editorState?.sketchGroup?.calibration;
    const point=c?{x:c.pivot.x+(world.x-c.pivot.x)/c.metresPerDrawingUnit,z:c.pivot.z+(world.z-c.pivot.z)/c.metresPerDrawingUnit}:world;
    run(()=>updateWorkspaceRoom(value,roomID,{points:entry.room.points.map((p,i)=>i===index?point:p)}));
  }
  return <div className={styles.editorBody}>
    <div className={styles.center}>
      <div className={styles.toolstrip} role="toolbar" aria-label={t('tools')}>
        <button type="button" disabled={disabled} aria-pressed={drawing} onClick={()=>setDrawing(!drawing)}><Pentagon size={17}/>{t('drawRoom')}</button>
        <button type="button" disabled={disabled||drawing} onClick={()=>add('camera')}><Camera size={17}/>{t('camera')}</button>
        <button type="button" disabled={disabled||drawing} onClick={()=>add('filmLight')}><Lightbulb size={17}/>{t('light')}</button>
        <button type="button" disabled={disabled||drawing} onClick={()=>add('chair')}><Armchair size={17}/>{t('chair')}</button>
      </div>
      <WorkspaceCanvas floor={floor} objects={objects} selection={selection} drawing={drawing} disabled={disabled} onSelect={setSelection}
        onMove={(id,center)=>run(()=>updateWorkspaceObject(value,id,{center}))} onVertex={moveVertex}
        onDraw={points=>{try{const next=addWorkspaceRoom(value,t('newRoom'),points);onChange(next);setDrawing(false);}catch(error){onError(error);}}} onCancelDraw={()=>setDrawing(false)}/>
      <p className={styles.hint}>{t('canvasHint')}</p>
    </div>
    <aside className={styles.properties} aria-label={t('properties')}>
      <h2>{t('properties')}</h2>{unscaled&&<p className={styles.hint}>{scanner('planSketchContainsUnscaled')}</p>}
      <WorkspaceField label={t('title')} value={floor.name} maxLength={100} disabled={disabled} onCommit={name=>onChange(renameWorkspaceDocument(value,name))}/>
      {object?<>
        <hr/><h2>{object.label||t('object')}</h2>
        <WorkspaceField key={object.id+'label'} label={t('label')} value={object.label} maxLength={100} disabled={disabled} onCommit={label=>modify({label})}/>
        <div className={styles.propertyRow}><WorkspaceField key={object.id+'x'} label={t(unscaled?'positionXDrawing':'positionX')} type="number" value={object.center.x} min={-10000} max={10000} step={.1} disabled={disabled||!!object.sourceID||!!object.sketchOpening} onCommit={x=>modify({center:{...object.center,x:Number(x)}})}/><WorkspaceField key={object.id+'z'} label={t(unscaled?'positionZDrawing':'positionZ')} type="number" value={object.center.z} min={-10000} max={10000} step={.1} disabled={disabled||!!object.sourceID||!!object.sketchOpening} onCommit={z=>modify({center:{...object.center,z:Number(z)}})}/></div>
        <div className={styles.propertyRow}><WorkspaceField key={object.id+'w'} label={unscaled?scanner('planMarkerWidth'):t('width')} type="number" value={object.width} min={.05} max={100} step={.1} disabled={disabled||!!object.sourceID||!!object.sketchOpening} onCommit={width=>modify({width:Number(width)})}/><WorkspaceField key={object.id+'d'} label={unscaled?scanner('planMarkerDepth'):t('depth')} type="number" value={object.depth} min={.05} max={100} step={.1} disabled={disabled||!!object.sourceID||!!object.sketchOpening} onCommit={depth=>modify({depth:Number(depth)})}/></div>
        <WorkspaceField key={object.id+'r'} label={t('rotation')} type="number" value={object.rotation} min={-36000} max={36000} step={1} disabled={disabled||!!object.sourceID||!!object.sketchOpening} onCommit={rotation=>modify({rotation:Number(rotation)})}/>
        <WorkspaceField key={object.id+'note'} label={t('notes')} type="textarea" value={object.note} maxLength={500} disabled={disabled} onCommit={note=>modify({note})}/>
        <button type="button" className={styles.danger} disabled={disabled} onClick={()=>run(()=>{const next=deleteWorkspaceObject(value,object.id);setSelection(null);return next;})}><Trash2 size={17}/>{t('removeObject')}</button>
      </>:room?<>
        <hr/><WorkspaceField key={room.room.id} label={t('roomName')} value={room.room.name} maxLength={100} disabled={disabled} onCommit={name=>onChange(updateWorkspaceRoom(value,room.room.id,{name}))}/>
        {room.sketch&&!floor.editorState?.sketchGroup?.calibration&&<><p className={styles.hint}>{t('scaleHint')}</p><WorkspaceField label={t('firstEdgeMetres')} type="number" value="" min={.05} max={100} step={.01} commitOnBlur disabled={disabled} onCommit={metres=>onChange(calibrateWorkspaceSketch(value,room.room.id,0,Number(metres)))}/></>}
        <p className={styles.hint}>{t('verticesHint')}</p>
      </>:<p className={styles.hint}>{t('selectHint')}</p>}
      <hr/><h2>{t('inThisPlan')}</h2>
      <div className={styles.objectList}>{rooms.map(({room})=><button type="button" key={room.id} aria-pressed={selection?.id===room.id} onClick={()=>setSelection({kind:'room',id:room.id})}><Pentagon size={16}/>{room.name}</button>)}{objects.map(o=><button type="button" key={o.id} aria-pressed={selection?.id===o.id} onClick={()=>setSelection({kind:'object',id:o.id})}>{o.label||t('object')}</button>)}</div>
    </aside>
  </div>;
}
