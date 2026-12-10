"use client";
import {useTranslations} from 'next-intl';
import type {WorkspacePlanningClient,WorkspacePlanningDetail,WorkspacePlanningDetailInput} from '@/lib/workspace-planning-types';
import type {WorkspaceProjectMember} from '@/lib/workspace-project-types';
import {usePlanningEditor} from './usePlanningEditor';
import styles from './Workspace.module.css';
import ui from './WorkspacePlanning.module.css';
export const emptyReferenceDetails:WorkspacePlanningDetailInput={status:null,department:null,functionName:null,deployment:null,quantity:null,estimatedCost:null,responsibleUserId:null};
export function WorkspaceReferenceDetails({project,referenceId,legacyRole,details,client,canEdit,removed=false,members,assertCurrent,onSaved}:{project:{id:string};referenceId:string;legacyRole:string;details?:WorkspacePlanningDetail;client:WorkspacePlanningClient;canEdit:boolean;removed?:boolean;members:WorkspaceProjectMember[];assertCurrent:()=>void;onSaved:(record:WorkspacePlanningDetail)=>void}){
  const t=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace');
  const editor=usePlanningEditor({initial:details?{status:details.status,department:details.department,functionName:details.functionName??(legacyRole||null),deployment:details.deployment,quantity:details.quantity,estimatedCost:details.estimatedCost,responsibleUserId:details.responsibleUserId}:{...emptyReferenceDetails,functionName:legacyRole||null},revision:details?.revision??0,canEdit,removed,assertCurrent,
    write:async(value,revision)=>{const fresh=await client.saveDetail(project,{id:referenceId,revision},{...value,department:value.department?.trim()||null,functionName:value.functionName?.trim()||null});return{value,revision:fresh.revision};},onSaved:result=>onSaved({...result.value,id:referenceId,revision:result.revision})});
  const {value,setValue,busy,error}=editor;const patch=(input:Partial<WorkspacePlanningDetailInput>)=>setValue({...value,...input});
  return <form className={ui.form} onSubmit={event=>{event.preventDefault();void editor.save();}}><h3>{t('projectDetails')}</h3><p className={styles.hint}>{t('planningOnly')}</p><fieldset disabled={!canEdit||busy}><div className={ui.fields}>
    <label>{t('selection')}<select aria-label={t('selection')} value={value.status??''} onChange={e=>patch({status:e.target.value as WorkspacePlanningDetailInput['status']||null})}><option value=''>{t('unspecified')}</option>{['shortlisted','selected','rejected'].map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label>
    <label>{t('department')}<input maxLength={120} value={value.department??''} onChange={e=>patch({department:e.target.value||null})}/></label>
    <label>{t('functionName')}<input maxLength={120} value={value.functionName??''} onChange={e=>patch({functionName:e.target.value||null})}/></label>
    <label>{t('responsible')}<select aria-label={t('responsible')} value={value.responsibleUserId??''} onChange={e=>patch({responsibleUserId:e.target.value||null})}><option value=''>{t('unassigned')}</option>{members.filter(m=>m.status==='active').map(m=><option key={m.userId} value={m.userId}>{m.profile?.name??b('sourceUnavailable')}</option>)}</select></label>
    <label>{t('from')}<input type='date' value={value.deployment?.startDate??''} onChange={e=>patch({deployment:e.target.value?{startDate:e.target.value,endDate:value.deployment?.endDate||e.target.value}:null})}/></label>
    <label>{t('through')}<input type='date' min={value.deployment?.startDate} value={value.deployment?.endDate??''} onChange={e=>patch({deployment:e.target.value?{startDate:value.deployment?.startDate||e.target.value,endDate:e.target.value}:null})}/></label>
    <label>{t('quantity')}<input type='number' min='1' max='1000000' step='1' value={value.quantity??''} onChange={e=>patch({quantity:e.target.value?Number(e.target.value):null})}/></label>
    <label>{t('estimatedCost')}<input inputMode='decimal' pattern='[0-9]+([.][0-9]{1,6})?' value={value.estimatedCost?.amount??''} onChange={e=>patch({estimatedCost:e.target.value?{amount:e.target.value,currency:value.estimatedCost?.currency??''}:null})}/></label>
    <label>{t('currency')}<input required={!!value.estimatedCost} maxLength={3} pattern='[A-Z]{3}' placeholder='EUR' value={value.estimatedCost?.currency??''} disabled={!value.estimatedCost} onChange={e=>patch({estimatedCost:value.estimatedCost?{...value.estimatedCost,currency:e.target.value.toUpperCase()}:null})}/></label>
  </div></fieldset>{error&&<p role='alert'>{error==='conflict'?t('conflict'):error==='invalidInput'?t('invalidInput'):b(error)}</p>}{canEdit&&<button type='submit' disabled={busy} className={styles.primary}>{b('save')}</button>}</form>;
}
