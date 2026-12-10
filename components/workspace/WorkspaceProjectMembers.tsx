"use client";

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {Plus,Users,Trash2} from 'lucide-react';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import MediaImage from '@/components/MediaImage';
import type {WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import type {WorkspaceProjectClient,WorkspaceProjectMembers as Members,WorkspaceProjectMember,WorkspaceProjectMemberAction,WorkspaceProjectRole} from '@/lib/workspace-project-types';
import {WorkspaceSourcePicker} from './WorkspaceProjectSources';
import styles from './Workspace.module.css';

const roles:WorkspaceProjectRole[]=['viewer','editor','manager'];
export default function WorkspaceProjectMembers({project,accountId,client,assertCurrent,onLeave,registerResumeCheck}:{project:WorkspaceBrowserProject;accountId:string;client:WorkspaceProjectClient;assertCurrent:()=>void;onLeave:()=>void;registerResumeCheck:(check:()=>Promise<void>)=>()=>void}){
  const t=useTranslations('BrowserWorkspace');
  const [value,setValue]=useState<Members|null>(null),[busy,setBusy]=useState(true),[error,setErrorKey]=useState(''),[refresh,setRefresh]=useState(0),[inviting,setInviting]=useState(false),[role,setRole]=useState<WorkspaceProjectRole>('viewer'),[remove,setRemove]=useState<WorkspaceProjectMember|null>(null);
  const projectRef=useRef(project);
  const pending=useRef(false),epoch=useRef(0),check=useRef(assertCurrent);useLayoutEffect(()=>{check.current=assertCurrent;projectRef.current=project;},[assertCurrent,project]);
  useEffect(()=>{const state=epoch,request=++state.current;pending.current=true;void client.members(projectRef.current).then(result=>{check.current();if(request!==state.current)return;setValue(result);setErrorKey('');}).catch(cause=>{if(request===state.current){setValue(null);setErrorKey(cause?.status===409?'conflict':'permissionLost');}}).finally(()=>{if(request===state.current){pending.current=false;setBusy(false);}});return()=>{state.current++;};},[client,project.id,refresh]);
  useEffect(()=>registerResumeCheck(async()=>{const request=++epoch.current;pending.current=true;setBusy(true);try{const result=await client.members(projectRef.current);check.current();if(request!==epoch.current)throw new Error('Member selection changed');setValue(result);setErrorKey('');}finally{if(request===epoch.current){pending.current=false;setBusy(false);}}}),[client,project.id,registerResumeCheck]);
  const reload=()=>{setValue(null);setBusy(true);setRefresh(n=>n+1);};
  async function change(action:WorkspaceProjectMemberAction){
    if(pending.current||!value)return;pending.current=true;setBusy(true);setErrorKey('');const request=epoch.current;
    try{await client.changeMembership(value.project,action);assertCurrent();if(request!==epoch.current)return;if(action.action==='leave'){onLeave();return;}setRemove(null);setInviting(false);reload();}
    catch(cause){if(request===epoch.current){const status=(cause as {status?:number}).status;setErrorKey(status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'saveFailed');if([401,403,404].includes(status??0))setValue(null);throw cause;}}
    finally{if(request===epoch.current){pending.current=false;setBusy(false);}}
  }
  const canManage=value?.project.capabilities?.canManage===true,canInvite=value?.project.capabilities?.canInvite===true;
  const self=value?.members.find(member=>member.userId===accountId),lastManager=self?.role==='manager'&&value?.members.filter(member=>member.status==='active'&&member.role==='manager').length===1;
  return <div className={styles.dashboard}>
    <header className={styles.dashboardHeading}><div><span className={styles.eyebrow}>{project.title}</span><h1>{t('projectMembers')}</h1><p>{t('projectMembersHint')}</p></div>{canInvite&&<button type="button" className={styles.primary} disabled={busy} onClick={()=>setInviting(true)}><Plus size={18}/>{t('inviteProjectMember')}</button>}</header>
    <p className={styles.hint}>{t('workspacePilotInviteHint')}</p>
    {error&&<div role="alert" className={styles.error}>{t(error)}<button type="button" disabled={busy} onClick={reload}>{t('refresh')}</button></div>}
    {busy&&<p role="status">{t('loading')}</p>}
    <div className={styles.referenceList}>{value?.members.map(member=><MemberRow key={`${member.userId}:${member.role}:${member.status}`} member={member} own={member.userId===accountId} busy={busy} editable={canManage} lastManager={member.userId===accountId&&!!lastManager} changeRole={next=>change({action:'set_role',userId:member.userId,role:next})} onRemove={()=>setRemove(member)}/>)}</div>
    {self&&<div className={styles.projectUtilities}><button type="button" disabled={busy||lastManager} onClick={()=>setRemove(self)}>{t('leaveProject')}</button>{lastManager&&<p className={styles.hint}>{t('lastProjectManager')}</p>}</div>}
    {inviting&&value&&<WorkspaceSourcePicker project={value.project} client={client} kind="crew" inviteOnly assertCurrent={assertCurrent} onClose={()=>{if(!busy)setInviting(false);}} onChoose={source=>change({action:'invite',userId:source.sourceId,role})}><label className={styles.referenceForm}>{t('projectRole')}<select value={role} onChange={event=>setRole(event.target.value as WorkspaceProjectRole)} disabled={busy}>{roles.map(item=><option key={item} value={item}>{t('projectRole_'+item)}</option>)}</select></label><p className={styles.hint}>{t('projectRoleHint_'+role)}</p></WorkspaceSourcePicker>}
    {remove&&<MessagingDialog open compact title={t(remove.userId===accountId?'leaveProject':'removeProjectMember')} busy={busy} onClose={()=>{if(!busy)setRemove(null);}} footer={<><button disabled={busy} onClick={()=>setRemove(null)}>{t('cancelAction')}</button><button disabled={busy} className={styles.danger} onClick={()=>void change(remove.userId===accountId?{action:'leave'}:{action:'remove',userId:remove.userId}).catch(()=>{})}>{t(remove.userId===accountId?'leaveProject':'removeProjectMember')}</button></>}><p>{t('removeProjectMemberHint')}</p></MessagingDialog>}
  </div>;
}
function MemberRow({member,own,busy,editable,lastManager,changeRole,onRemove}:{member:WorkspaceProjectMember;own:boolean;busy:boolean;editable:boolean;lastManager:boolean;changeRole:(role:WorkspaceProjectRole)=>Promise<void>;onRemove:()=>void}){
  const t=useTranslations('BrowserWorkspace'),[role,setRole]=useState(member.role);
  return <article className={styles.memberRow}><div className={styles.memberIdentity}>{member.profile?.image?<MediaImage src={member.profile.image} alt="" width={48} height={48}/>:<Users size={24}/>}<div>{member.profile?<Link className={styles.quietLink} href={member.profile.href}>{member.profile.name}</Link>:<strong>{t('privateProjectMember')}</strong>}<p className={styles.hint}>{t(own?'projectMemberYou':member.status==='invited'?'projectMemberInvited':'projectMemberActive')}</p></div></div>{editable?<form className={styles.memberActions} onSubmit={event=>{event.preventDefault();if(!lastManager||role==='manager')void changeRole(role).catch(()=>{});}}><label><span className="sr-only">{t('projectRole')}</span><select disabled={busy||lastManager} value={role} onChange={event=>setRole(event.target.value as WorkspaceProjectRole)}>{roles.map(item=><option key={item} value={item}>{t('projectRole_'+item)}</option>)}</select></label><button disabled={busy||lastManager||role===member.role}>{t('save')}</button>{!own&&<button type="button" disabled={busy} aria-label={t('removeProjectMember')} onClick={onRemove}><Trash2 size={18}/></button>}</form>:<span>{t('projectRole_'+member.role)}</span>}</article>;
}
