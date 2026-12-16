'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Search,UserRound,UserPlus} from 'lucide-react';
import WorkspaceDocumentDialog from './WorkspaceMoodboardDialog';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {announceFormNavigation} from '@/lib/form-navigation-events';
import MediaImage from '@/components/MediaImage';
import type {ToolDocument,ToolDocumentAccount,ToolDocumentMembers,ToolDocumentClient,ToolDocumentMemberAction} from '@/lib/workspace-tool-document-client';
import styles from './ToolsWorkspace.module.css';
type Props={document:ToolDocument;accountId:string;client:ToolDocumentClient;assertCurrent:()=>void;onClose:()=>void;onUpdate:(document:ToolDocument|null)=>void;onAccessLost:(cause:unknown)=>void;registerResumeCheck:(check:()=>Promise<void>)=>()=>void};
export default function WorkspaceDocumentMembers({document:initial,accountId,client,assertCurrent,onClose,onUpdate,onAccessLost,registerResumeCheck}:Props){
 const {leave}=useFormNavigation(),t=useTranslations('WorkTools'),[value,setValue]=useState<ToolDocumentMembers|null>(null),[query,setQuery]=useState(''),[accounts,setAccounts]=useState<ToolDocumentAccount[]>([]),[cursor,setCursor]=useState<string|null>(null),[role,setRole]=useState<'editor'|'viewer'>('editor'),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[searchLoading,setSearchLoading]=useState(false),[error,setErrorKey]=useState('');
 const epoch=useRef(0),searchEpoch=useRef(0),alive=useRef(true),pending=useRef(false),intent=useRef<{payload:string;key:string}|null>(null);
 const current=useRef({assertCurrent,onUpdate});useLayoutEffect(()=>{current.current={assertCurrent,onUpdate};});
 const report=useCallback((cause:unknown)=>{const status=(cause as {status?:number})?.status;setErrorKey(status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed');if([401,403,404].includes(status??0)){setValue(null);setAccounts([]);setCursor(null);onAccessLost(cause);} },[onAccessLost]);
 const reload=useCallback(async()=>{const request=++epoch.current;const next=await client.members(initial.id);current.current.assertCurrent();if(!alive.current||request!==epoch.current)return;setValue(next);current.current.onUpdate(next.document);},[client,initial.id]);
 useEffect(()=>{alive.current=true;const memberEpoch=epoch,accountEpoch=searchEpoch;void reload().catch(report).finally(()=>{if(alive.current)setLoading(false);});return()=>{alive.current=false;memberEpoch.current++;accountEpoch.current++;};},[reload,report]);
 useEffect(()=>registerResumeCheck(async()=>{await reload();}),[registerResumeCheck,reload]);
 useEffect(()=>{const request=++searchEpoch.current;if(query.trim().length<2)return;const timer=setTimeout(()=>{setSearchLoading(true);void client.accounts(query.trim()).then(page=>{assertCurrent();if(alive.current&&request===searchEpoch.current){setAccounts(page.accounts);setCursor(page.nextCursor);}}).catch(cause=>{if(alive.current&&request===searchEpoch.current)report(cause);}).finally(()=>{if(alive.current&&request===searchEpoch.current)setSearchLoading(false);});},250);return()=>{clearTimeout(timer);};},[query,client,assertCurrent,report]);
 async function change(action:ToolDocumentMemberAction){if(pending.current||!value)return;const payload=JSON.stringify([value.document.id,value.document.revision,action]);if(intent.current?.payload!==payload)intent.current={payload,key:crypto.randomUUID()};pending.current=true;setBusy(true);setErrorKey('');try{assertCurrent();const next=await client.changeMembers(value.document,action,intent.current.key);assertCurrent();if(!alive.current)return;intent.current=null;onUpdate(next);if(!next){onClose();return;}await reload();setAccounts([]);setCursor(null);setQuery('');}catch(cause){if(alive.current)report(cause);}finally{pending.current=false;if(alive.current)setBusy(false);}}
 function requestLeave(){const restore=announceFormNavigation();try{const accepted=leave(()=>{restore?.();void change({action:'leave'});},{withinSurface:true,onStay:()=>restore?.()});if(!accepted)restore?.();}catch(cause){restore?.();report(cause);}}
 async function more(){if(pending.current||!cursor)return;const request=searchEpoch.current;pending.current=true;setSearchLoading(true);try{const page=await client.accounts(query.trim(),cursor);assertCurrent();if(!alive.current||request!==searchEpoch.current)return;if(page.nextCursor===cursor)throw new Error('Repeated cursor');setAccounts(old=>[...old,...page.accounts.filter(a=>!old.some(b=>a.userId===b.userId))]);setCursor(page.nextCursor);}catch(cause){if(alive.current&&request===searchEpoch.current)report(cause);}finally{pending.current=false;if(alive.current&&request===searchEpoch.current)setSearchLoading(false);}}
 const doc=value?.document,canInvite=doc?.canInvite===true;
 return <WorkspaceDocumentDialog title={t('people')} busy={busy} onClose={onClose}>
  <p>{t('registeredOnly')}</p>
  {error&&<div role="alert" className={styles.error}>{t(error)}<button disabled={busy} onClick={()=>void reload().catch(report)}>{t('retry')}</button></div>}
  {value&&<ul className={styles.members}>{value.members.map(member=><li key={member.userId}>
   <div className={styles.person}>{member.profile?.image?<MediaImage src={member.profile.image} alt="" width={36} height={36} unoptimized/>:<UserRound size={28}/>}<div><strong>{member.profile?.name??t('unavailableMember')}</strong><small>{t(member.role)}{member.status==='invited'?' · '+t('invited'):''}</small></div></div>
   {canInvite&&member.role!=='owner'&&<div className={styles.memberActions}><label className={styles.visuallyHidden} htmlFor={'role-'+member.userId}>{t('role')}</label><select id={'role-'+member.userId} value={member.role} disabled={busy} onChange={e=>void change({action:'set_role',userId:member.userId,role:e.target.value as 'editor'|'viewer'})}><option value="editor">{t('editor')}</option><option value="viewer">{t('viewer')}</option></select><button disabled={busy} onClick={()=>void change({action:'remove',userId:member.userId})}>{t('remove')}</button></div>}
   {member.userId===accountId&&member.role!=='owner'&&<button disabled={busy} onClick={requestLeave}>{t('leave')}</button>}
  </li>)}</ul>}
  {canInvite&&<>
   <label className={styles.search}><Search size={18}/><span className={styles.visuallyHidden}>{t('searchPeople')}</span><input type="search" maxLength={80} value={query} disabled={busy} placeholder={t('searchPeople')} onChange={e=>{searchEpoch.current++;setAccounts([]);setCursor(null);setSearchLoading(e.target.value.trim().length>=2);setQuery(e.target.value);}}/></label>
   <label className={styles.role}>{t('role')}<select value={role} disabled={busy} onChange={e=>setRole(e.target.value as 'editor'|'viewer')}><option value="editor">{t('editor')}</option><option value="viewer">{t('viewer')}</option></select></label>
   {query.trim().length<2?<p className={styles.muted}>{t('searchHint')}</p>:!searchLoading&&!accounts.length?<p className={styles.muted}>{t('noPeople')}</p>:null}
   <ul className={styles.members}>{accounts.filter(a=>!value?.members.some(m=>m.userId===a.userId)).map(account=><li key={account.userId}><div className={styles.person}>{account.image?<MediaImage src={account.image} alt="" width={36} height={36} unoptimized/>:<UserRound size={28}/>}<strong>{account.name}</strong></div><button disabled={busy||searchLoading} onClick={()=>void change({action:'invite',userId:account.userId,role})}><UserPlus size={17}/>{t('invite')}</button></li>)}</ul>
   {cursor&&<button disabled={busy||searchLoading} onClick={()=>void more()}>{t('more')}</button>}
  </>}
  {(loading||searchLoading)&&<p role="status">{t('accessChecking')}</p>}
 </WorkspaceDocumentDialog>;
}
