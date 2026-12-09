"use client";

import {useMemo} from 'react';
import {useFormatter,useTranslations} from 'next-intl';
import {Download} from 'lucide-react';
import {workspaceCSV,workspaceProductionOverview,workspaceShotRows,type WorkspacePackItem} from '@/lib/browser-workspace-overview';
import {workspaceDocumentName,type WorkspaceEnvelope} from '@/lib/browser-workspace-document';
import styles from './Workspace.module.css';

export default function WorkspaceOverview({value,view,assertCurrent,onError}:{value:WorkspaceEnvelope;view:'overview'|'materials';assertCurrent:()=>void;onError:(cause:unknown)=>void}) {
  const t=useTranslations('BrowserWorkspace'),nt=useTranslations('NativeRoomScanner'),f=useFormatter();
  const data=useMemo(()=>workspaceProductionOverview(value),[value]);
  const shotHeaders=['episode','scene','shotNumber','description','setup','camera','shotSize','movement','notes'];
  function describe(item:WorkspacePackItem){
    const c=item.configuration,parts:string[]=[];
    if(nt.has(item.kind))parts.push(nt(item.kind));
    const body=c.body&&typeof c.body==='object'?c.body as Record<string,unknown>:null;
    if(body)parts.push([body.manufacturer,body.model].filter(v=>typeof v==='string').join(' '));
    const lens=[c.manufacturer,c.series].filter(v=>typeof v==='string').join(' ');if(lens)parts.push(lens);
    if(typeof c.focalLengthMM==='number')parts.push(f.number(c.focalLengthMM)+' mm');
    if(typeof c.sourceWatts==='number')parts.push(t('equipmentSourcePower',{watts:f.number(c.sourceWatts)}));
    if(typeof c.gridDegrees==='number')parts.push(t('equipmentGrid',{degrees:f.number(c.gridDegrees)}));
    if(typeof c.modifier==='string'&&t.has('modifiers.'+c.modifier))parts.push(t('modifiers.'+c.modifier));
    return parts.filter(Boolean).join(' · ');
  }
  const setupNames=(item:WorkspacePackItem)=>item.perSetup.map(row=>`${data.setups.find(setup=>setup.id===row.setupID)?.title??'—'} (${f.number(row.count)})`).join(', ');
  function download(materials:boolean){
    try{
      assertCurrent();
      const rows=materials?[[t('materials'),t('description'),t('setups'),t('maximumPerSetup'),t('placements')],...data.packItems.map(item=>[item.label||t(item.category),describe(item),setupNames(item),item.maximumPerSetup,item.placedCount])]:[shotHeaders.map(key=>t(key)),...workspaceShotRows(value)];
      const url=URL.createObjectURL(new Blob([workspaceCSV(rows)],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download=workspaceDocumentName(value).replace(/[\\/\u0000-\u001f]/g,'_').slice(0,100)+(materials?'_equipment.csv':'_shots.csv');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(cause){onError(cause);}
  }
  return <section className={styles.overview} aria-label={t(view)}>
    <div className={styles.overviewHeading}><h2>{t(view)}</h2><button type="button" onClick={()=>download(view==='materials')}><Download size={18}/>{t(view==='materials'?'exportMaterials':'exportShots')}</button></div>
    {view==='materials'?<><p className={styles.hint}>{t('materialsHint')}</p>{!data.packItems.length?<p>{t('noEquipment')}</p>:<div className={styles.overviewTable}><table><thead><tr><th>{t('materials')}</th><th>{t('maximumPerSetup')}</th><th>{t('placements')}</th></tr></thead><tbody>{data.packItems.map((item,index)=><tr key={item.key}><th scope="row">{item.label||t(item.category)}<small>{t(item.category)} · {t('equipmentVariant',{number:index+1})}</small><small>{describe(item)}</small><small>{t('setups')}: {setupNames(item)}</small></th><td>{f.number(item.maximumPerSetup)}</td><td>{f.number(item.placedCount)}</td></tr>)}</tbody></table></div>}</>:<>
      <div className={styles.overviewStats}>{[[t('logicalShots'),data.logicalShotCount],[t('cameraViews'),data.cameraViewCount],[t('scenes'),data.scenes.length],[t('setups'),data.setups.length]].map(([label,count])=><div key={label}><strong>{f.number(Number(count))}</strong><span>{label}</span></div>)}</div>
      <h3>{t('scenes')}</h3>{!data.scenes.length?<p>{t('noShots')}</p>:<div className={styles.overviewTable}><table><thead><tr><th>{t('episode')}</th><th>{t('scene')}</th><th>{t('logicalShots')}</th><th>{t('cameraViews')}</th></tr></thead><tbody>{data.scenes.map((scene,index)=><tr key={index}><td>{scene.episode||'—'}</td><th scope="row">{scene.scene||t('noScene')}</th><td>{f.number(scene.logicalShotCount)}</td><td>{f.number(scene.cameraViewCount)}</td></tr>)}</tbody></table></div>}
      <h3>{t('setups')}</h3><p className={styles.hint}>{t('powerHint')}</p><div className={styles.setupCards}>{data.setups.map(setup=><article key={setup.id}><h4>{setup.title}</h4><p>{t('camera')}: {f.number(setup.cameraCount)} · {t('light')}: {f.number(setup.lightCount)}</p><p>{t('powerKnown',{watts:f.number(setup.enabledKnownInputWatts,{maximumFractionDigits:1})})}</p><p>{t('powerUnknown',{count:setup.enabledUnknownInputWattsCount})}</p></article>)}</div>
    </>}
  </section>;
}
