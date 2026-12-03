'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Trash2} from 'lucide-react';
import {flushSync} from 'react-dom';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {useFormDraft} from '@/lib/use-form-draft';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import FormDraftStatus from '@/components/FormDraftStatus';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import {validTeamFilePurgeConfirmation,validTeamFilePurgeEnvelope,validTeamFilePurgePreview,type TeamFilePurgeConfirmation,type TeamFilePurgePreview} from '@/lib/work-team-file-purge';
import {nativeWorkTeamContainer,nativeWorkTeamLease} from '@/lib/native-work-team-container';
type Recovery={payload:TeamFilePurgeConfirmation;id:string|null};
const control='min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm disabled:opacity-40';
export default function WorkTeamDelete({accountId,team,onAccepted,enabled,showAction=true,settingsStyle=false}:{accountId:string;team:{id:string;role:string}|null;onAccepted:(id:string)=>void;enabled:boolean;showAction?:boolean;settingsStyle?:boolean}) {
 const t=useTranslations('WorkTeams'),f=useTranslations('WorkTeamFiles');const {userId,sessionId,isLoaded}=useAuth();const {leave}=useFormNavigation();
 const [value,setValue]=useState<{recovery:Recovery|null}>({recovery:null}),[preview,setPreview]=useState<{value:TeamFilePurgePreview;source:string;scope:string;lease:string|null;container:ReturnType<typeof nativeWorkTeamContainer>}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[missing,setMissing]=useState(false);
 const owner=useRef(''),active=useRef(false),requests=useRef(new Set<AbortController>()),checked=useRef('');
 const native=nativeWorkTeamContainer(),lease=native?nativeWorkTeamLease(native):null,scope=accountId+':'+sessionId;
 useLayoutEffect(()=>{owner.current=isLoaded&&userId===accountId&&sessionId?scope:'';const pending=requests.current;return()=>{owner.current='';for(const c of pending)c.abort();};},[scope,isLoaded,userId,accountId,sessionId]);
 const current=()=>owner.current===scope&&!!sessionId&&(!native||nativeWorkTeamContainer()===native&&nativeWorkTeamLease(native)===lease&&native.accountId===accountId);
 const draft=useFormDraft({formKey:'workspace-team-delete',value,enabled:isLoaded&&userId===accountId&&!!sessionId,restore:saved=>{
  const r=saved.recovery;
  setValue({recovery:r&&validTeamFilePurgeConfirmation(r.payload,accountId)&&r.payload.action==='purge_team'&&(r.id===null||typeof r.id==='string'&&/^[a-f0-9-]{36}$/.test(r.id))?r:null});
 }});
 async function persist(recovery:Recovery|null){if(!current())throw Error();draft.resume();flushSync(()=>setValue({recovery}));if(!await draft.flush()||!current())throw Error();}
 async function request(teamId:string,body?:Record<string,unknown>,selector?:{id:string}|{key:string}){
  if(!current())throw Error();const source=location.href,c=new AbortController();requests.current.add(c);const timer=setTimeout(()=>c.abort(),20000);
  try{const r=await fetch('/api/work/team-files/purges'+(selector?'?'+new URLSearchParams({team:teamId,...selector}):''),{cache:'no-store',credentials:'same-origin',redirect:'error',signal:c.signal,headers:{'X-Team-Account':accountId,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const data=await r.json();if(!current()||source!==location.href)throw Error();if(!r.ok)throw Object.assign(Error(),{status:r.status});return {data,status:r.status};}finally{clearTimeout(timer);requests.current.delete(c);}
 }
 async function open(){
  if(!showAction||!enabled||team?.role!=='admin'||active.current||!draft.loaded||!current())return;
  const id=team.id;active.current=true;setBusy(true);setError('');
  try{const r=await request(id,{accountId,teamId:id,action:'preview',kind:'team',id});if(!validTeamFilePurgePreview(r.data,accountId,id)||r.data.preview.kind!=='team'||r.data.preview.id!==id)throw Error();if(current()&&document.visibilityState==='visible')setPreview({value:r.data.preview,source:location.href,scope,lease,container:native});}
  catch{if(current())setError(f('deleteChanged'));}finally{active.current=false;if(current())setBusy(false);}
 }
 async function confirm(){
  if(!preview||active.current||!current()||preview.source!==location.href||preview.scope!==scope||preview.lease!==lease||preview.container!==native||document.visibilityState!=='visible'||!showAction||!enabled||team?.id!==preview.value.id||team.role!=='admin')return;
  active.current=true;setBusy(true);setError('');const p=preview.value;
  const payload:TeamFilePurgeConfirmation={accountId,teamId:p.id,action:'purge_team',id:p.id,teamRevision:p.teamRevision,filesRevision:p.filesRevision,revision:p.revision,digest:p.digest,key:crypto.randomUUID(),confirmed:true};
  try{await persist({payload,id:null});if(!current()||preview.source!==location.href||preview.scope!==scope||preview.lease!==lease||preview.container!==native||document.visibilityState!=='visible')return;
   const r=await request(p.id,payload);if(r.status!==202||!validTeamFilePurgeEnvelope(r.data,accountId,p.id))throw Error();
   await persist({payload,id:r.data.purge.id});if(!current())return;setPreview(null);setMissing(false);setNotice(f('deletePending'));onAccepted(p.id);
  }catch{if(current()){setPreview(null);setError(f('deleteUnconfirmed'));}}finally{active.current=false;if(current())setBusy(false);}
 }
 async function check(){
  const recovery=value.recovery;if(!recovery||active.current||!draft.loaded||!current())return;
  active.current=true;setBusy(true);setError('');
  try{const r=await request(recovery.payload.teamId,undefined,recovery.id?{id:recovery.id}:{key:recovery.payload.key});if(!validTeamFilePurgeEnvelope(r.data,accountId,recovery.payload.teamId)||recovery.id&&r.data.purge.id!==recovery.id)throw Error();
   setMissing(false);onAccepted(recovery.payload.teamId);
   if(r.data.purge.state==='completed'){await persist(null);if(current())setNotice(t('deleteTeamComplete'));}
   else{await persist({...recovery,id:r.data.purge.id});if(current())setNotice(f(r.data.purge.state==='review'?'deleteReview':'deletePending'));}
  }catch(cause){if(current()){setMissing((cause as {status?:number}).status===404);setError(f('deleteUnconfirmed'));}}finally{active.current=false;if(current())setBusy(false);}
 }
 useEffect(()=>{const key=value.recovery?.payload.key;if(draft.loaded&&key&&checked.current!==key){checked.current=key;void check();}}); // Read-only recovery; never repeat a deletion automatically.
 useEffect(()=>{const close=()=>{if(document.visibilityState!=='visible')setPreview(null);};document.addEventListener('visibilitychange',close);return()=>document.removeEventListener('visibilitychange',close);},[]);
 const close=()=>{if(!active.current)leave(()=>setPreview(null),{withinSurface:true});};
 if(!isLoaded||userId!==accountId||!sessionId||native&&native.accountId!==accountId||!enabled&&!value.recovery&&!notice)return null;
 return <section className="space-y-3" aria-label={t('deleteTeam')}>
  {showAction&&enabled&&team?.role==='admin'&&(!value.recovery||missing)&&(settingsStyle?<button type="button" className="flex min-h-14 w-full items-start gap-3 rounded-2xl border border-red-400/40 bg-bg-primary p-4 text-left disabled:opacity-40" disabled={busy||!draft.loaded} onClick={()=>leave(()=>void open(),{withinSurface:true})}><Trash2 size={22} className="mt-1 shrink-0 text-red-400" aria-hidden="true"/><span className="min-w-0"><strong className="block break-words text-base text-red-400">{t('deleteTeam')}</strong><span className="mt-1 block text-xs text-text-muted">{t('deleteTeamWarning')}</span></span></button>:<details><summary className="min-h-11 cursor-pointer px-2 py-3 text-xs text-text-muted">{t('deleteTeam')}</summary><button type="button" className={control+' text-red-400'} disabled={busy||!draft.loaded} onClick={()=>leave(()=>void open(),{withinSurface:true})}>{t('deleteTeam')}</button></details>)}
  {value.recovery&&<div className="space-y-2 rounded-xl border border-border bg-bg-primary p-3"><p role="status" className="text-sm">{notice||f('deletePending')}</p><button type="button" className={control} disabled={busy||!draft.loaded} onClick={()=>void check()}>{f('checkStatus')}</button></div>}
  {notice&&!value.recovery&&<p role="status" className="text-sm text-gold">{notice}</p>}
  {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
  {draft.status==='error'&&<FormDraftStatus draft={draft}/>}
  {showAction&&preview&&preview.scope===scope&&preview.lease===lease&&preview.container===native&&preview.value.id===team?.id&&team.role==='admin'&&<MessagingDialog className="team-delete-dialog" open compact title={t('deleteTeam')} busy={busy} onClose={close} footer={<><button type="button" className={control} disabled={busy} onClick={close}>{t('cancel')}</button><button type="button" className={control+' text-red-400'} disabled={busy||!draft.loaded} onClick={()=>void confirm()}>{f('deletePermanently')}</button></>}><p className="break-words font-semibold">{preview.value.name}</p><p className="text-sm">{t('deleteTeamWarning')}</p><p className="text-sm text-text-muted">{t('deleteTeamScope',{files:preview.value.files,folders:preview.value.folders,versions:preview.value.versions})}</p></MessagingDialog>}
 </section>;
}
