"use client";

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Camera,Clapperboard,Lightbulb,Plus,Trash2} from 'lucide-react';
import {renameWorkspaceDocument,type WorkspaceEnvelope,type WorkspaceFloor,type WorkspaceRecord,type WorkspaceObject,WorkspaceEditError} from '@/lib/browser-workspace-document';
import {addSetup,updateSetup,deleteSetup,addShot,updateShot,deleteShot,addCamera,updateCamera,deleteCamera,addLight,updateLight,deleteLight,workspaceCameraFieldOfView,type WorkspaceSetup,type WorkspaceShot,type WorkspaceLight,type CameraPatch,type LightPatch} from '@/lib/browser-workspace-shotmaker';
import WorkspaceCanvas,{type WorkspaceSelection} from './WorkspaceCanvas';
import WorkspaceField from './WorkspaceField';
import styles from './Workspace.module.css';

const cameraKinds=new Set(['camera','cameraCrane','cameraTripod','steadicam','gimbal','drone','shoulderRig','dollyStraight','dollyCurved','cameraMonitor','cameraDolly','cameraSlider']);
export default function WorkspaceShotmakerEditor({value,onChange,onError,disabled=false}:{value:WorkspaceEnvelope;onChange:(value:WorkspaceEnvelope)=>void;onError:(cause:unknown)=>void;disabled?:boolean}) {
  const t=useTranslations('BrowserWorkspace'),scanner=useTranslations('NativeRoomScanner');
  const setups=value.document.setups as WorkspaceSetup[],shots=value.document.shots as WorkspaceShot[];
  const bases=value.document.bases as {id:string;snapshot:WorkspaceFloor}[];
  const [setupID,setSetupID]=useState(setups[0]?.id??''),[selection,setSelection]=useState<WorkspaceSelection>(null),[shotID,setShotID]=useState('');
  const setup=setups.find(s=>s.id===setupID)??setups[0];
  const base=bases.find(b=>b.id===setup?.baseID)?.snapshot??null;
  const unscaled=!!base?.editorState?.sketchGroup&&!base.editorState.sketchGroup.calibration;
  const lights=((setup?.lighting as WorkspaceRecord|undefined)?.elements??[]) as WorkspaceLight[];
  const camera=setup?.cameras.find(o=>o.id===selection?.id),light=lights.find(l=>l.object.id===selection?.id);
  const marker=camera??light?.object,shot=shots.find(s=>s.id===shotID&&s.setupID===setup?.id);
  const baseObjects=(base?.objects??[]).filter(o=>!cameraKinds.has(o.kind));
  const objects:WorkspaceObject[]=[...baseObjects,...(setup?.cameras??[]).map(o=>({...o,fieldOfView:workspaceCameraFieldOfView(o)})),...lights.map(l=>l.object)];
  const run=(operation:()=>WorkspaceEnvelope)=>{if(disabled)return;try{onChange(operation());}catch(cause){onError(cause);}};
  const select=(next:WorkspaceSelection)=>{setSelection(next);setShotID('');};
  const mutateMarker=(patch:CameraPatch|LightPatch)=>{if(!setup||!marker)return;onChange(camera?updateCamera(value,setup.id,marker.id,patch):updateLight(value,setup.id,marker.id,patch));};
  function add(kind:'camera'|'light') {
    if(!setup)return;
    run(()=>{const next=kind==='camera'?addCamera(value,setup.id,t('camera'),{x:2,z:2}):addLight(value,setup.id,t('light'),{x:1,z:1});
      const selected=(next.document.setups as WorkspaceSetup[]).find(s=>s.id===setup.id)!;
      const id=kind==='camera'?selected.cameras.at(-1)!.id:((selected.lighting as WorkspaceRecord).elements as WorkspaceLight[]).at(-1)!.object.id;
      setSelection({kind:'object',id});setShotID('');return next;
    });
  }
  return <div className={styles.editorBody}>
    <div className={styles.center}>
      <div className={styles.toolstrip}>
        <label className={styles.setupSelect}>{t('setup')}<select aria-label={t('setup')} value={setup?.id??''} onChange={event=>{setSetupID(event.target.value);setSelection(null);setShotID('');}}>{setups.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <button type="button" disabled={disabled} onClick={()=>run(()=>{const next=addSetup(value,t('newSetup'));setSetupID((next.document.setups as WorkspaceSetup[]).at(-1)!.id);setSelection(null);setShotID('');return next;})}><Plus size={16}/>{t('newSetup')}</button>
        <button type="button" disabled={disabled||!setup} onClick={()=>add('camera')}><Camera size={17}/>{t('addCamera')}</button>
        <button type="button" disabled={disabled||!setup} onClick={()=>add('light')}><Lightbulb size={17}/>{t('addLight')}</button>
      </div>
      <WorkspaceCanvas key={setup?.id} floor={base} objects={objects} selection={selection} drawing={false} disabled={disabled} readOnlyObjectIds={baseObjects.map(o=>o.id)}
        onSelect={select} onMove={(id,center)=>run(()=>{if(!setup)throw new WorkspaceEditError('invalid');if(setup.cameras.some(c=>c.id===id))return updateCamera(value,setup.id,id,{center});if(lights.some(l=>l.object.id===id))return updateLight(value,setup.id,id,{center});throw new WorkspaceEditError('linkedGeometry');})}
        onVertex={()=>onError(new WorkspaceEditError('linkedGeometry'))} onDraw={()=>{}} onCancelDraw={()=>{}}/>
      <div className={styles.toolstrip}><h2>{t('shots')}</h2><button type="button" disabled={disabled||!setup} onClick={()=>run(()=>{const next=addShot(value,setup.id);setShotID((next.document.shots as WorkspaceShot[]).at(-1)!.id);setSelection(null);return next;})}><Clapperboard size={17}/>{t('addShot')}</button></div>
      <div className={styles.shotList}><table><thead><tr><th>{t('shotNumber')}</th><th>{t('scene')}</th><th>{t('description')}</th></tr></thead><tbody>{shots.filter(s=>s.setupID===setup?.id).map(s=><tr key={s.id} aria-selected={shotID===s.id}><td><button type="button" onClick={()=>{setShotID(s.id);setSelection(null);}} aria-label={`${t('shots')} ${s.number}`}>{s.number}</button></td><td>{s.scene}</td><td>{s.description}</td></tr>)}</tbody></table></div>
      <p className={styles.hint}>{t('canvasHint')}</p>
    </div>
    <aside className={styles.properties} aria-label={t('properties')}>
      <h2>{t('properties')}</h2>{unscaled&&<p className={styles.hint}>{scanner('planSketchContainsUnscaled')}</p>}
      <WorkspaceField label={t('title')} value={String(value.document.title)} maxLength={100} disabled={disabled} onCommit={title=>onChange(renameWorkspaceDocument(value,title))}/>
      {setup&&<>
        <WorkspaceField key={setup.id+'name'} label={t('setupName')} value={setup.title} maxLength={100} disabled={disabled} onCommit={title=>onChange(updateSetup(value,setup.id,{title}))}/>
        <label>{t('base')}<select aria-label={t('base')} value={setup.baseID??''} disabled={disabled} onChange={event=>run(()=>updateSetup(value,setup.id,{baseID:event.target.value||null}))}><option value="">{t('noBase')}</option>{bases.map(b=><option key={b.id} value={b.id}>{b.snapshot.name}</option>)}</select></label>
      </>}
      {shot?<>
        <hr/><h2>{t('shots')} {shot.number}</h2>
        {(['number','episode','scene','description','size','movement','notes'] as const).map(key=><WorkspaceField key={shot.id+key} label={t(key==='number'?'shotNumber':key==='size'?'shotSize':key)} value={shot[key]} type={key==='description'||key==='notes'?'textarea':'text'} maxLength={key==='number'?40:key==='description'?500:key==='notes'?2000:100} disabled={disabled} onCommit={text=>onChange(updateShot(value,shot.id,{[key]:text}))}/>)}
        <label>{t('camera')}<select aria-label={t('camera')} value={String(shot.cameraObjectID??'')} disabled={disabled} onChange={event=>run(()=>updateShot(value,shot.id,{cameraObjectID:event.target.value||null}))}><option value="">{t('noCamera')}</option>{setup.cameras.filter(c=>['camera','cameraCrane','steadicam','gimbal','drone','cameraTripod','shoulderRig'].includes(c.kind)).map(c=><option key={c.id} value={c.id}>{c.label||t('camera')}</option>)}</select></label>
        <button type="button" className={styles.danger} disabled={disabled} onClick={()=>run(()=>{const next=deleteShot(value,shot.id);setShotID('');return next;})}><Trash2 size={16}/>{t('removeShot')}</button>
      </>:marker?<>
        <hr/><h2>{marker.label||t(camera?'camera':'light')}</h2>
        <WorkspaceField key={marker.id+'label'} label={t('label')} value={marker.label} maxLength={100} disabled={disabled} onCommit={label=>mutateMarker({label})}/>
        <div className={styles.propertyRow}>{(['x','z'] as const).map(axis=><WorkspaceField key={marker.id+axis} label={t(axis==='x'?(unscaled?'positionXDrawing':'positionX'):(unscaled?'positionZDrawing':'positionZ'))} type="number" value={marker.center[axis]} min={-10000} max={10000} disabled={disabled} onCommit={number=>mutateMarker({center:{...marker.center,[axis]:Number(number)}})}/>)}</div>
        <WorkspaceField key={marker.id+'rotation'} label={t('rotation')} type="number" value={marker.rotation} min={-36000} max={36000} disabled={disabled} onCommit={rotation=>mutateMarker({rotation:Number(rotation)})}/>
        {camera&&<WorkspaceField key={marker.id+'fov'} label={scanner('planFieldOfView')} type="number" value={workspaceCameraFieldOfView(camera)} min={1} max={179} disabled={disabled} onCommit={fieldOfView=>mutateMarker({fieldOfView:Number(fieldOfView)})}/>}
        {light?.lamp&&<>
          <WorkspaceField key={marker.id+'dimmer'} label={t('dimmer')} type="number" value={Number(light.lamp.dimmer)*100} min={0} max={100} disabled={disabled} onCommit={dimmer=>mutateMarker({dimmer:Number(dimmer)/100})}/>
          <WorkspaceField key={marker.id+'height'} label={t('height')} type="number" value={light.heightMetres} min={0} max={1000} disabled={disabled} onCommit={height=>mutateMarker({heightMetres:Number(height)})}/>
          <WorkspaceField key={marker.id+'kelvin'} label={t('kelvin')} type="number" value={Number(light.lamp.kelvin)} min={1000} max={25000} disabled={disabled} onCommit={kelvin=>mutateMarker({kelvin:Number(kelvin)})}/>
          <WorkspaceField key={marker.id+'beam'} label={t('beam')} type="number" value={Number(light.lamp.beamDegrees)} min={1} max={179} disabled={disabled} onCommit={beam=>mutateMarker({beamDegrees:Number(beam)})}/>
        </>}
        <WorkspaceField key={marker.id+'note'} label={t('notes')} type="textarea" value={marker.note} maxLength={500} disabled={disabled} onCommit={note=>mutateMarker({note})}/>
        <button type="button" className={styles.danger} disabled={disabled} onClick={()=>run(()=>{const next=camera?deleteCamera(value,setup.id,marker.id):deleteLight(value,setup.id,marker.id);setSelection(null);return next;})}><Trash2 size={16}/>{t('removeObject')}</button>
      </>:<p className={styles.hint}>{t('selectShot')}</p>}
      <hr/><h2>{t('inThisPlan')}</h2>
      <div className={styles.objectList}>{[...(setup?.cameras??[]),...lights.map(l=>l.object)].map(o=><button type="button" key={o.id} aria-pressed={selection?.id===o.id} onClick={()=>select({kind:'object',id:o.id})}>{o.label||t('object')}</button>)}</div>
      {setup&&<button type="button" className={styles.danger} disabled={disabled||setups.length<2||shots.some(s=>s.setupID===setup.id)} onClick={()=>run(()=>{const next=deleteSetup(value,setup.id);setSetupID((next.document.setups as WorkspaceSetup[])[0].id);setSelection(null);return next;})}><Trash2 size={16}/>{t('removeSetup')}</button>}
    </aside>
  </div>;
}
