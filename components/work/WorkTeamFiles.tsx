'use client';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {useAuth} from '@clerk/nextjs';
import {useRouter,useSearchParams} from 'next/navigation';
import {useLocale,useTranslations} from 'next-intl';
import {ArrowLeft,Camera,Clapperboard,Download,FileText,Folder,FolderPlus,Map,MoreHorizontal,RefreshCw,Search,Upload,X} from 'lucide-react';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useFormDraft} from '@/lib/use-form-draft';
import FormDraftStatus from '@/components/FormDraftStatus';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import {TEAM_FILE_ACCEPT,teamFileName,teamFileType,teamFileUUID,type TeamFile} from '@/lib/work-team-files';
import {createTeamFilesClient,hashTeamFile,teamFileCanEdit,teamFolderDescendants,teamFolderTrail,teamUploadMatches,teamUploadCompletionMatches,transferTeamFile,validTeamFileOperation,validTeamUploadRecovery,validTeamPurgeRecovery,TeamFilesClientError,TEAM_FOLDER_TOOLS,teamFolderToolKey,type TeamPurgeKind,type TeamPurgePreview,type TeamPurgeRecovery,type TeamFolder,type TeamFileListing,type TeamFileOperation,type TeamUploadCommitted,type TeamUploadRecovery} from '@/lib/work-team-files-client';
import {nativeWorkTeamContainer,nativeWorkTeamLease,postNativeWorkTeamDocument} from '@/lib/native-work-team-container';

import WorkTeamWorkingDocuments from './WorkTeamWorkingDocuments';
import {WORKING_CLIENT_TOOLS,type WorkingClientTool,type WorkingTeamListing,type WorkingTeamFile} from '@/lib/work-team-working-client';
import {postNativeWorkTeamWorkingDocument} from '@/lib/native-work-team-container';

import {teamDocumentFormat} from '@/lib/work-team-document-types';

type Editor={kind:'create_folder'|'rename_folder'|'move_folder'|'rename_file'|'move_file';id:string|null;parentId:string|null};
type Draft={editing:Editor|null;name:string;destination:string;pendingAction:TeamFileOperation|null;upload:TeamUploadRecovery|null;purge:TeamPurgeRecovery|null};
type Phase='idle'|'hashing'|'reserving'|'uploading'|'confirming'|'unknown'|'stopped'|'done';
const emptyDraft:Draft={editing:null,name:'',destination:'',pendingAction:null,upload:null,purge:null};
const control='inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm disabled:opacity-40';
const field='mt-1 min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-secondary px-3 text-base';
function validEditor(value:unknown):value is Editor {if(!value||typeof value!=='object')return false;const v=value as Editor;return ['create_folder','rename_folder','move_folder','rename_file','move_file'].includes(v.kind)&&(v.id===null||teamFileUUID(v.id))&&(v.parentId===null||teamFileUUID(v.parentId));}
/** Shared online team files only. Local Meins/projects are never scanned or uploaded. */
export default function WorkTeamFiles({accountId,teamId,onAccessLost,compact=false,documents=false,memberNames}:{accountId:string;teamId:string;onAccessLost:()=>void;compact?:boolean;documents?:boolean;memberNames?:Readonly<Record<string,string>>}) {
 const workingT=useTranslations('WorkTeamWorking'),t=useTranslations('WorkTeamFiles'),wt=useTranslations('WorkTeams'),locale=useLocale(),router=useRouter(),params=useSearchParams();
 const {userId,sessionId,isLoaded}=useAuth(),{leave,register,notify}=useFormNavigation();
 const native=nativeWorkTeamContainer(),lease=native?nativeWorkTeamLease(native):null;
 // Each committed account/session/team gets its own controller. Layout cleanup
 // invalidates old requests before the next scope can paint, including StrictMode.
 const client=useMemo(()=>createTeamFilesClient(accountId,teamId,()=>!!sessionId&&userId===accountId&&(!native||nativeWorkTeamContainer()===native&&nativeWorkTeamLease(native)===lease&&native.accountId===accountId&&(!native.teamId||native.teamId===teamId)),process.env.NEXT_PUBLIC_SUPABASE_URL??'',documents),[accountId,teamId,userId,sessionId,native,lease,documents]);
 useLayoutEffect(()=>{client.activate();return()=>client.close();},[client]);
 const rawFolder=params.get('folder'),folderId=rawFolder&&teamFileUUID(rawFolder)?rawFolder:null;
 const validRoute=(!rawFolder||!!folderId)&&!params.has('trash');
 const [loaded,setLoaded]=useState<{client:typeof client;folderId:string|null;search:string;value:TeamFileListing}|null>(null),[loading,setLoading]=useState(false),[loadingMore,setLoadingMore]=useState(false),[error,setError]=useState('');
 const [value,setValue]=useState<Draft>(emptyDraft),[posting,setPosting]=useState(false),[phase,setPhase]=useState<Phase>('idle'),[progress,setProgress]=useState(0),[notice,setNotice]=useState(''),[downloading,setDownloading]=useState<string|null>(null),[replacement,setReplacement]=useState<TeamFile|null>(null),[activity,setActivity]=useState<typeof client|null>(null);
 const working=activity===client;
 const [deleteTarget,setDeleteTarget]=useState<{kind:TeamPurgeKind;id:string;client:typeof client;route:string;source:string}|null>(null),[deletePreview,setDeletePreview]=useState<TeamPurgePreview|null>(null),[purgeMissing,setPurgeMissing]=useState(false);
 const [searchState,setSearchState]=useState<{client:typeof client;folderId:string|null;value:string}|null>(null);
 const search=documents&&searchState?.client===client&&searchState.folderId===folderId?searchState.value:'';
 const listing=loaded?.client===client&&loaded.folderId===folderId&&(loaded.search??'')===search?loaded.value:null;
 const [workingFolders,setWorkingFolders]=useState<{client:typeof client;value:WorkingTeamListing}|null>(null);
 const receiveWorkingListing=useCallback((value:WorkingTeamListing|null)=>setWorkingFolders(old=>value?{client,value}:old?.client===client?null:old),[client]);
 const deletionRequest=useRef<AbortController|null>(null),deleteEpoch=useRef(0),cancelDelete=useRef<HTMLButtonElement>(null);
 const deletionVisible=deleteTarget?.client===client&&deleteTarget.route===params.toString();
 useEffect(()=>{if(deletionVisible&&deletePreview)cancelDelete.current?.focus({preventScroll:true});},[deletionVisible,deletePreview]);

 const sequence=useRef(0),alive=useRef(true),active=useRef(false),transfer=useRef<AbortController|null>(null),selectedFile=useRef<File|null>(null),input=useRef<HTMLInputElement>(null),protection=useRef(Symbol('team-file-transfer'));
 // A folder or invalid legacy route must hide prior rows immediately. Invalidate
 // pending reads at commit before the next route can accept their responses.
 useLayoutEffect(()=>{sequence.current++;deleteEpoch.current++;deletionRequest.current?.abort();},[client,folderId,validRoute,search]);
 useEffect(()=>{alive.current=true;const ownSequence=sequence;return()=>{alive.current=false;ownSequence.current++;transfer.current?.abort();deletionRequest.current?.abort();};},[client]);
 const current=()=>{try{client.assertCurrent();return alive.current;}catch{return false;}};
 const message=useCallback((cause:unknown)=>{const e=cause instanceof TeamFilesClientError?cause:null;if(e?.status&&[401,403,404].includes(e.status))return t('permissionLost');if(e?.status===410||e?.code==='expired')return t('expired');if(e?.status===413)return t('limitReached');if(e?.code==='tooLarge')return t('tooLarge');if(e?.code==='invalid')return wt('invalid');if(e?.status===429)return wt('busy');if(e?.code==='uploadNotConfirmed')return t('uploadNotConfirmed');if(e?.code==='unsupported')return t('unsupported');if(e?.code==='changed'||e?.status===409)return t('changed');if(e?.code==='downloadError')return t('downloadError');return t('unavailable');},[t,wt]);
 const failed=useCallback((cause:unknown)=>{setError(message(cause));if(cause instanceof TeamFilesClientError&&[401,403,404].includes(cause.status)){setLoaded(null);onAccessLost();}},[message,onAccessLost]);
 const draft=useFormDraft({formKey:'workspace-team-files:'+teamId,value,enabled:isLoaded&&userId===accountId&&!!sessionId,restore:saved=>{
  const editing=saved.editing===null||validEditor(saved.editing)?saved.editing:null;
  const upload=saved.upload===null||validTeamUploadRecovery(saved.upload,teamId)?saved.upload:null;
  const pending=validTeamFileOperation(saved.pendingAction,teamId)?saved.pendingAction:null;
  if(saved.pendingAction&&!pending)setError(t('changed'));
  const purge=validTeamPurgeRecovery(saved.purge,accountId,teamId)?saved.purge:null;
  setValue({editing,name:typeof saved.name==='string'&&saved.name.length<=160?saved.name:'',destination:saved.destination===''||saved.destination==='root'||teamFileUUID(saved.destination)?saved.destination:'',pendingAction:pending,upload,purge});
  if(upload)setPhase('unknown');
 }});
 useEffect(()=>register(protection.current,{unsafe:()=>active.current,discard:async()=>{transfer.current?.abort();}}),[register,client]);
 useEffect(()=>{notify();},[phase,posting,working,notify]);
 const load=useCallback(async(more=false)=>{
  if(!validRoute)return;const seq=++sequence.current;if(more)setLoadingMore(true);else setLoading(true);
  try{const next=await client.list(folderId,more?listing?.nextCursor??null:null,search);if(!alive.current||seq!==sequence.current)return;
   if(folderId&&!next.folders.some(f=>f.id===folderId&&f.live))throw new TeamFilesClientError('changed');
   if(more&&(!listing||listing.filesRevision!==next.filesRevision||listing.teamRevision!==next.teamRevision))throw new TeamFilesClientError('changed');
   setLoaded({client,folderId,search,value:more&&listing?{...next,files:[...listing.files,...next.files.filter(f=>!listing.files.some(old=>old.id===f.id))]}:next});setError('');
  }catch(cause){if(alive.current&&seq===sequence.current)failed(cause);}finally{if(alive.current&&seq===sequence.current){setLoading(false);setLoadingMore(false);}}
 },[client,folderId,validRoute,search,listing,failed]);
 const loadRef=useRef(load);useLayoutEffect(()=>{loadRef.current=load;});
 useEffect(()=>{const timer=setTimeout(()=>{if(alive.current)void loadRef.current();},search?180:0);return()=>clearTimeout(timer);},[client,folderId,validRoute,search]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!active.current)void loadRef.current();};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};},[client]);
 function patch(update:Partial<Draft>){draft.resume();setValue(previous=>({...previous,...update}));}
 async function persist(update:Partial<Draft>){if(!current())throw new TeamFilesClientError('permissionLost',403);draft.resume();flushSync(()=>setValue(previous=>({...previous,...update})));if(!await draft.flush())throw new TeamFilesClientError('unavailable');client.assertCurrent();}
 function navigate(nextFolder:string|null){leave(()=>{const q=new URLSearchParams(params.toString());q.set('view','files');q.delete('channel');q.delete('trash');if(nextFolder)q.set('folder',nextFolder);else q.delete('folder');router.push('/work/teams?'+q);},{withinSurface:true});}
 // Additional tool IDs come only from the validated opt-in listing, joined to
 // the exact legacy folder snapshot. Never infer a type from a user's name.
 const workingListing=documents&&native?.workingDocuments==='v1'&&workingFolders?.client===client&&workingFolders.value.accountId===accountId&&workingFolders.value.teamId===teamId&&workingFolders.value.filesRevision===listing?.filesRevision&&workingFolders.value.teamRevision===listing?.teamRevision?workingFolders.value:null;
 const workingFolder=(folder:TeamFolder)=>workingListing?.folders.find(f=>f.id===folder.id&&f.revision===folder.revision&&f.name===folder.name&&f.parentId===folder.parentId&&f.live===folder.live);
 const folderTool=(folder:TeamFolder):WorkingClientTool|null=>workingFolder(folder)?.tool??teamFolderToolKey(folder);
 const folderName=(folder:TeamFolder)=>{
  const working=workingFolder(folder),key=working?.tool;
  if(documents&&key&&working.usesToolLabel)return key==='productionTemplates'||key==='analysis'?workingT('toolFolders.'+key):key==='screenplays'||key==='schedules'?t('foldersMap.'+key):t('toolFolders.'+key);
  return documents&&teamFolderToolKey(folder)&&(folder.usesToolLabel||folder.usesSystemLabel)?t('toolFolders.'+teamFolderToolKey(folder)):folder.systemKey&&folder.usesSystemLabel?t('foldersMap.'+folder.systemKey):folder.name;
 };
 const selected=listing?.folders.find(f=>f.id===folderId),isAdmin=listing?.role==='admin';
 const displayedFolders=listing?.folders.filter(f=>f.live&&f.parentId===folderId&&(!search||folderName(f).toLocaleLowerCase(locale).includes(search.toLocaleLowerCase(locale))))??[];
 const toolFolders=documents&&!folderId&&!search?(workingListing?WORKING_CLIENT_TOOLS:TEAM_FOLDER_TOOLS).flatMap(key=>displayedFolders.filter(f=>folderTool(f)===key)):[];
 const ownFolders=displayedFolders.filter(f=>!toolFolders.includes(f)&&(!documents||folderId||search||!f.systemKey));
 const otherFolders=documents&&!folderId&&!search?displayedFolders.filter(f=>!toolFolders.includes(f)&&!!f.systemKey):[];
 const trail=folderId&&listing?teamFolderTrail(listing.folders,folderId):[];
 const editor=value.editing;
 const editorFolder=editor?.id?listing?.folders.find(f=>f.id===editor.id):null,editorFile=editor?.id?listing?.files.find(f=>f.id===editor.id):null;
 const forbidden=editor?.kind==='move_folder'&&listing&&editor.id?teamFolderDescendants(listing.folders,editor.id):new Set<string>();
 const destinations=listing?.folders.filter(f=>f.live&&!forbidden.has(f.id))??[];
 const busy=working||posting||!draft.loaded||!!value.purge;
 function openEditor(next:Editor){if(value.pendingAction||value.upload||value.purge){setError(t('changed'));return;}leave(()=>{patch({editing:next,name:'',destination:'',pendingAction:null});setError('');},{withinSurface:true});}
 async function mutate(operation:TeamFileOperation){
  if(active.current||!draft.loaded||!listing||value.upload||value.purge)return;if(value.pendingAction&&JSON.stringify(value.pendingAction)!==JSON.stringify(operation)){setError(t('changed'));return;}active.current=true;setActivity(client);setPosting(true);setError('');
  try{await persist({pendingAction:operation});await client.mutate(operation);if(!current())return;await persist({pendingAction:null,editing:null,name:'',destination:''});await loadRef.current();}
  catch(cause){if(current()){failed(cause);if(cause instanceof TeamFilesClientError&&cause.status>0&&cause.status<500){patch({pendingAction:null});void loadRef.current();}}}
  finally{active.current=false;setActivity(previous=>previous===client?null:previous);if(current())setPosting(false);notify();}
 }
 function command(action:string,p:Record<string,unknown>){if(!listing)return;void mutate({action,p:{teamId,teamRevision:listing.teamRevision,key:crypto.randomUUID(),...p}});}
 function submitEditor(){if(!editor||!listing)return;if(value.pendingAction){void mutate(value.pendingAction);return;}const base={name:value.name.trim()};
  if(editor.kind==='create_folder'){if(!teamFileName(base.name)){setError(wt('invalid'));return;}command(editor.kind,{...base,parentId:editor.parentId});}
  else if(editor.kind.endsWith('_folder')){if(!isAdmin||!editorFolder){setError(t('changed'));return;}if(editor.kind==='rename_folder'&&!teamFileName(base.name)||editor.kind==='move_folder'&&!value.destination){setError(wt('invalid'));return;}command(editor.kind,{folderId:editorFolder.id,revision:editorFolder.revision,...(editor.kind==='rename_folder'?base:{parentId:value.destination==='root'?null:value.destination})});}
  else{if(!editorFile||!teamFileCanEdit(listing.role,accountId,editorFile)){setError(t('changed'));return;}if(editor.kind==='rename_file'&&!teamFileName(base.name)||editor.kind==='move_file'&&!teamFileUUID(value.destination)){setError(wt('invalid'));return;}command(editor.kind,{fileId:editorFile.id,revision:editorFile.revision,...(editor.kind==='rename_file'?base:{folderId:value.destination})});}
 }
 async function completeUpload(result:TeamUploadCommitted,recovery:TeamUploadRecovery){if((recovery.fileId&&result.file.id!==recovery.fileId)||(recovery.uploadId&&result.uploadId!==recovery.uploadId))throw new TeamFilesClientError('changed');client.assertCurrent();await persist({upload:null});selectedFile.current=null;setReplacement(null);setPhase('done');setNotice(teamUploadCompletionMatches(result,recovery)?t('uploadComplete',{name:recovery.intent.name}):t('changed'));await loadRef.current();}
 async function confirm(recovery:TeamUploadRecovery,signal:AbortSignal){if(!recovery.uploadId)throw new TeamFilesClientError('changed');setPhase('confirming');const result=await client.commit(recovery.uploadId,recovery.commitKey,signal);if(result.state!=='committed')throw new TeamFilesClientError('uploadNotConfirmed',409);await completeUpload(result,recovery);}
 async function checkUpload(retry=false){
  const recovery=value.upload;if(!recovery||active.current||!draft.loaded)return;active.current=true;setActivity(client);const controller=new AbortController();transfer.current=controller;setError('');setNotice('');
  try{client.assertCurrent();setPhase('confirming');
   if(!recovery.uploadId){const ticket=await client.reserve(recovery.intent,controller.signal);if(ticket.state==='committed'){await completeUpload(ticket,recovery);return;}if(!teamUploadMatches(ticket,recovery))throw new TeamFilesClientError('changed');const next={...recovery,uploadId:ticket.uploadId,fileId:ticket.fileId,commitUntil:ticket.commitUntil};await persist({upload:next});setPhase('unknown');return;}
   const status=await client.inspect(recovery.uploadId,controller.signal);if(status.state==='committed'){await completeUpload(status,recovery);return;}if(!teamUploadMatches(status,recovery))throw new TeamFilesClientError('changed');
   try{await confirm(recovery,controller.signal);return;}catch(cause){if(!(cause instanceof TeamFilesClientError)||cause.code!=='uploadNotConfirmed')throw cause;if(!retry){setError(t('uploadNotConfirmed'));setPhase('unknown');return;}}
   // Only this explicit retry may resend the SAME immutable reservation after
   // inspect+commit established that publication is still unconfirmed.
   const file=selectedFile.current;if(!file){setError(t('retrySelection'));setPhase('unknown');input.current?.click();return;}
   if(file.name!==recovery.intent.name||file.size!==recovery.intent.size||await hashTeamFile(file)!==recovery.intent.sha256)throw new TeamFilesClientError('changed');
   const ticket=await client.ticket(recovery.uploadId,controller.signal);if(ticket.state==='committed'){await completeUpload(ticket,recovery);return;}if(!teamUploadMatches(ticket,recovery))throw new TeamFilesClientError('changed');setPhase('uploading');setProgress(0);await transferTeamFile(ticket,file,current,controller.signal,setProgress);await confirm(recovery,controller.signal);
  }catch(cause){if(current()){failed(cause);setPhase(controller.signal.aborted?'stopped':'unknown');}}
  finally{active.current=false;setActivity(previous=>previous===client?null:previous);if(transfer.current===controller)transfer.current=null;notify();}
 }
 async function choose(file:File){
  if(active.current||!draft.loaded||!listing)return;
  if(value.pendingAction||value.purge){setError(t('changed'));return;}
  if(value.upload){selectedFile.current=file;setNotice(t('retrySelection'));return;}
  const target=replacement?listing.folders.find(f=>f.id===replacement.folderId):selected;
  if(!target?.live){setError(t('selectFolder'));return;}
  if(replacement&&!teamFileCanEdit(listing.role,accountId,replacement)){setError(t('permissionLost'));return;}
  active.current=true;setActivity(client);const controller=new AbortController();transfer.current=controller;setError('');setNotice('');setPhase('hashing');selectedFile.current=file;
  try{const sha256=await hashTeamFile(file);client.assertCurrent();if(controller.signal.aborted)throw new TeamFilesClientError('uploadUnknown');if(replacement&&file.name!==replacement.name)throw new TeamFilesClientError('changed');
   let recovery:TeamUploadRecovery={intent:{teamId,teamRevision:listing.teamRevision,key:crypto.randomUUID(),folderId:target.id,folderRevision:target.revision,fileId:replacement?.id??null,fileRevision:replacement?.revision??0,name:file.name,mime:teamFileType(file.name)!,size:file.size,sha256},uploadId:null,fileId:replacement?.id??null,commitKey:crypto.randomUUID(),commitUntil:null};
   await persist({upload:recovery});setPhase('reserving');const ticket=await client.reserve(recovery.intent,controller.signal);if(ticket.state==='committed'){await completeUpload(ticket,recovery);return;}if(!teamUploadMatches(ticket,recovery))throw new TeamFilesClientError('changed');recovery={...recovery,uploadId:ticket.uploadId,fileId:ticket.fileId,commitUntil:ticket.commitUntil};await persist({upload:recovery});setPhase('uploading');setProgress(0);await transferTeamFile(ticket,file,current,controller.signal,setProgress);await confirm(recovery,controller.signal);
  }catch(cause){if(current()){failed(cause);setPhase(controller.signal.aborted?'stopped':'unknown');}}
  finally{active.current=false;setActivity(previous=>previous===client?null:previous);if(transfer.current===controller)transfer.current=null;notify();}
 }
 async function download(file:TeamFile){if(downloading)return;setDownloading(file.id);setError('');try{const blob=await client.download(file);if(!current())return;const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(cause){if(current())failed(cause);}finally{if(current())setDownloading(null);}}
 async function openDelete(kind:TeamPurgeKind,id:string,recovery=false){
  if(active.current||posting||!draft.loaded||value.upload||value.pendingAction||value.purge&&!recovery)return;
  leave(()=>{const target={kind,id,client,route:params.toString(),source:window.location.href};const epoch=++deleteEpoch.current;deletionRequest.current?.abort();const controller=new AbortController();deletionRequest.current=controller;setDeleteTarget(target);setDeletePreview(null);setError('');
   void client.previewPurge(kind,id,controller.signal).then(preview=>{if(current()&&epoch===deleteEpoch.current&&target.source===window.location.href&&document.visibilityState==='visible')setDeletePreview(preview);}).catch(cause=>{if(current()&&epoch===deleteEpoch.current)failed(cause);});
  },{withinSurface:true});
 }
 function closeDeletion(){if(active.current)return;deleteEpoch.current++;deletionRequest.current?.abort();setDeleteTarget(null);setDeletePreview(null);}
 async function confirmDeletion(){
  const preview=deletePreview,target=deleteTarget;if(!preview||!target||!deletionVisible||active.current||!draft.loaded||value.upload||value.pendingAction)return;
  const scoped=()=>current()&&target.source===window.location.href&&target.route===params.toString()&&target.client===client&&document.visibilityState==='visible';
  if(!scoped())return;active.current=true;setActivity(client);setPosting(true);setError('');
  const previous=value.purge?.payload;
  const payload={accountId,teamId,action:preview.kind==='file'?'purge_file' as const:'purge_folder' as const,id:preview.id,teamRevision:preview.teamRevision,filesRevision:preview.filesRevision,revision:preview.revision,digest:preview.digest,key:previous?.digest===preview.digest&&previous.id===preview.id?previous.key:crypto.randomUUID(),confirmed:true as const};
  try{await persist({purge:{payload,purgeId:null}});if(!scoped())return;
   const accepted=await client.confirmPurge(payload);if(!scoped())return;
   // Every POST202 is acceptance only, including a replay carrying completed.
   await persist({purge:{payload,purgeId:accepted.id}});if(!scoped())return;setDeleteTarget(null);setDeletePreview(null);setPurgeMissing(false);setNotice(t('deletePending'));await loadRef.current();
  }catch(cause){if(scoped()){setDeletePreview(null);setDeleteTarget(null);failed(cause);if(cause instanceof TeamFilesClientError&&cause.status===409){await persist({purge:null});setNotice(t('deleteChanged'));await loadRef.current();}}}
  finally{active.current=false;setActivity(previous=>previous===client?null:previous);if(current())setPosting(false);notify();}
 }
 async function checkDeletion(){
  const recovery=value.purge;if(!recovery||active.current||!draft.loaded)return;active.current=true;setActivity(client);setError('');const source=window.location.href;
  const scoped=()=>current()&&window.location.href===source&&document.visibilityState==='visible';
  try{const status=await client.purgeStatus(recovery.purgeId?{id:recovery.purgeId}:{key:recovery.payload.key});if(!scoped())return;setPurgeMissing(false);
   if(status.state==='completed'){await persist({purge:null});if(!scoped())return;setNotice(t('deleteComplete'));await loadRef.current();}
   else{await persist({purge:{...recovery,purgeId:status.id}});if(scoped())setNotice(t(status.state==='review'?'deleteReview':'deletePending'));}
  }catch(cause){if(scoped()){if(cause instanceof TeamFilesClientError&&cause.status===404){setPurgeMissing(true);setError(t('deleteUnconfirmed'));}else failed(cause);}}
  finally{active.current=false;setActivity(previous=>previous===client?null:previous);notify();}
 }
 function openDocument(file:TeamFile){
  if(!documents||!native||!lease||busy||!listing?.files.some(row=>row.id===file.id&&row.versionId===file.versionId&&row.revision===file.revision))return;
  leave(()=>{try{client.assertCurrent();if(!postNativeWorkTeamDocument(native,lease,teamId,file))throw new TeamFilesClientError('changed');}catch(cause){failed(cause);}},{withinSurface:true});
 }
 function openWorkingDocument(file:WorkingTeamFile){
  if(!documents||!native||native.workingDocuments!=='v1'||!lease||busy)return;
  leave(()=>{try{client.assertCurrent();if(!postNativeWorkTeamWorkingDocument(native,lease,teamId,file))throw new TeamFilesClientError('changed');}catch(cause){failed(cause);}},{withinSurface:true});
 }
 function stopUpload(){transfer.current?.abort();setPhase('stopped');}
 function abandonUpload(){leave(()=>{patch({upload:null});selectedFile.current=null;setReplacement(null);setPhase('idle');setNotice('');setError('');},{withinSurface:true});}
 if(!isLoaded||userId!==accountId||!sessionId||!teamFileUUID(teamId)||!validRoute)return <p role="alert">{t('permissionLost')}</p>;
 return <section className={"min-w-0 "+(compact?"space-y-3":"space-y-4")} aria-label={compact?t('title'):undefined} aria-labelledby={compact?undefined:"team-files-title"} data-team-files="v1">
  {!documents&&<header className="flex min-w-0 flex-wrap items-center gap-2">{!compact&&<h2 id="team-files-title" className="min-w-0 flex-1 break-words text-lg font-semibold">{t('title')}</h2>}<button type="button" className={control} disabled={busy||loading} aria-label={wt('retry')} onClick={()=>void loadRef.current()}><RefreshCw size={18}/></button></header>}
  {documents&&<label className="relative block min-w-0"><Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"/><input type="search" maxLength={160} className="min-h-11 w-full min-w-0 rounded-full border border-border bg-bg-secondary py-3 pl-11 pr-4 text-base" aria-label={t('search')} placeholder={t('search')} value={search} onChange={event=>setSearchState({client,folderId,value:event.target.value})}/></label>}
  {!documents&&<p className="text-xs text-text-muted">{t('uploadHint')}<br/>{t('quotaHint')}</p>}
  {loading&&<p role="status">{wt('loading')}</p>}{error&&<div role="alert" className="rounded-xl border border-border bg-bg-primary p-3 text-sm"><p>{error}</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" className={control} disabled={busy} onClick={()=>void loadRef.current()}>{wt('retry')}</button>{folderId&&<button type="button" className={control} disabled={busy} onClick={()=>navigate(null)}>{t('folderRoot')}</button>}</div></div>}
  {(!documents||value.editing||value.upload||value.pendingAction||draft.status==='error')&&<FormDraftStatus draft={draft}/>}
  {value.purge&&<section className="space-y-2 rounded-xl border border-border bg-bg-primary p-3" aria-label={t('deleteTitle')}><p role="status" className="text-sm">{t('deletePending')}</p><div className="flex flex-wrap gap-2"><button type="button" className={control} disabled={working||posting} onClick={()=>void checkDeletion()}>{t('checkStatus')}</button>{purgeMissing&&<button type="button" className={control} disabled={working||posting} onClick={()=>void openDelete(value.purge!.payload.action==='purge_file'?'file':'folder',value.purge!.payload.id,true)}>{t('deleteRecheck')}</button>}</div></section>}
  {deletionVisible&&<MessagingDialog className="team-delete-dialog" open compact title={t('deleteTitle')} busy={working||posting} onClose={closeDeletion} footer={<><button ref={cancelDelete} autoFocus type="button" className={control} disabled={working||posting} onClick={closeDeletion}>{wt('cancel')}</button><button type="button" className={control+' border-red-400 text-red-400'} disabled={!deletePreview||working||posting||!draft.loaded} onClick={()=>void confirmDeletion()}>{t('deletePermanently')}</button></>}><p className="text-sm font-medium">{t('deleteWarning')}</p>{deletePreview?<p className="break-words text-sm text-text-muted">{t(deletePreview.kind==='folder'?'deleteFolderScope':'deleteFileScope',{name:deletePreview.name,files:deletePreview.files,folders:deletePreview.folders,versions:deletePreview.versions})}</p>:<p role="status" className="text-sm text-text-muted">{wt('loading')}</p>}</MessagingDialog>}

  {value.upload&&<section className="space-y-3 rounded-2xl border border-border bg-bg-primary p-4" aria-label={t('upload')}>
   <p className="break-words text-sm" role="status">{t(phase==='uploading'?'uploadProgress':phase==='hashing'||phase==='reserving'?'preparingUpload':phase==='confirming'?'confirmingUpload':phase==='stopped'?'uploadStopped':'uploadUnknown',{name:value.upload.intent.name,progress})}</p>
   {phase==='uploading'&&<progress className="w-full" max={100} value={progress} aria-label={t('uploadProgress',{name:value.upload.intent.name,progress})}/>}
   <div className="flex flex-wrap gap-2">{working?<button type="button" className={control} onClick={stopUpload}><X size={18}/>{t('cancelUpload')}</button>:<><button type="button" className={control} onClick={()=>void checkUpload()}>{t('checkStatus')}</button><button type="button" className={control} onClick={()=>void checkUpload(true)}>{t('retryUpload')}</button><button type="button" className={control} onClick={abandonUpload}>{wt('cancel')}</button></>}</div>
  </section>}
  {notice&&(!value.purge||notice!==t('deletePending'))&&<p role="status" className="break-words text-sm text-gold">{notice}</p>}
  <input ref={input} type="file" accept={TEAM_FILE_ACCEPT} className="sr-only" aria-label={t('upload')} disabled={working||!draft.loaded||!!value.purge} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void choose(file);}}/>
  {listing&&<>
   {(!documents||folderId)&&<nav aria-label={t('folders')} className="flex min-w-0 flex-wrap items-center gap-2"><button type="button" className={control} onClick={()=>navigate(null)}>{t('folderRoot')}</button>{trail.map(f=><button key={f.id} type="button" className={control+' max-w-full break-words'} aria-current={f.id===folderId?'page':undefined} onClick={()=>navigate(f.id)}>{folderName(f)}</button>)}</nav>}
   <div className="flex flex-wrap items-center gap-2">{documents&&<h2 className="min-w-0 flex-1 text-lg font-semibold">{selected?folderName(selected):t('folders')}</h2>}{folderId&&<button type="button" className={control} disabled={busy} onClick={()=>navigate(selected?.parentId??null)}><ArrowLeft size={18}/>{t('backFolder')}</button>}<button type="button" className={documents?"flex size-11 items-center justify-center text-gold disabled:opacity-40":control} disabled={busy||!!value.upload||!!value.pendingAction} aria-label={t('newFolder')} onClick={()=>openEditor({kind:'create_folder',id:null,parentId:folderId})}><FolderPlus size={20}/>{!documents&&t('newFolder')}</button>{documents&&<button type="button" className="flex size-11 items-center justify-center text-text-muted disabled:opacity-40" disabled={busy||loading} aria-label={wt('retry')} onClick={()=>void loadRef.current()}><RefreshCw size={18} aria-hidden="true"/></button>}{(!documents||folderId)&&<button type="button" className={control} disabled={busy||!!value.upload||!!value.pendingAction||!selected?.live} onClick={()=>{setReplacement(null);input.current?.click();}}><Upload size={18}/>{t('upload')}</button>}</div>
   {documents&&selected&&isAdmin&&folderTool(selected)&&<details className="rounded-xl border border-border bg-bg-primary px-3"><summary className="min-h-11 cursor-pointer py-3 text-sm">{t('actions',{name:folderName(selected)})}</summary><div className="flex flex-wrap gap-2 pb-3"><button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'rename_folder',id:selected.id,parentId:null})}>{t('rename')}</button><button type="button" className={control} disabled={busy||!!value.upload} onClick={()=>void openDelete('folder',selected.id)}>{t('deletePermanently')}</button></div></details>}
   {editor&&<form onSubmit={e=>{e.preventDefault();submitEditor();}} className="space-y-3 rounded-2xl border border-border bg-bg-primary p-4"><h3 className="break-words font-semibold">{t(editor.kind==='create_folder'?'newFolder':editor.kind.startsWith('rename')?'rename':'move')}</h3><fieldset disabled={busy||!!value.pendingAction} className="min-w-0 space-y-3">
    {editor.kind.startsWith('move')?<label className="block text-sm">{t('chooseDestination')}<select className={field} value={value.destination} onChange={e=>patch({destination:e.target.value})}><option value="">{t('chooseDestination')}</option>{editor.kind==='move_folder'&&<option value="root">{t('moveRoot')}</option>}{destinations.map(f=><option key={f.id} value={f.id}>{teamFolderTrail(listing.folders,f.id).map(folderName).join(' / ')}</option>)}</select></label>:<label className="block text-sm">{t(editor.kind.endsWith('file')?'fileName':'folderName')}<input className={field} maxLength={160} required value={value.name} placeholder={editorFile?.name??(editorFolder?folderName(editorFolder):'')} onChange={e=>patch({name:e.target.value})}/></label>}
   </fieldset><div className="flex flex-wrap gap-2"><button type="submit" className={control} disabled={busy||!draft.loaded||!!value.upload}>{value.pendingAction?wt('retry'):wt('save')}</button><button type="button" className={control} disabled={busy} onClick={()=>leave(()=>patch({editing:null,name:'',destination:'',pendingAction:null}),{withinSurface:true})}>{wt('cancel')}</button></div></form>}
   {value.pendingAction&&!editor&&<button type="button" className={control} disabled={busy} onClick={()=>void mutate(value.pendingAction!)}>{wt('retry')}</button>}
   {toolFolders.length>0&&<ul className="grid min-w-0 grid-cols-2 gap-3" aria-label={t('folders')} data-team-tool-folders="v1">{toolFolders.map(f=>{const key=folderTool(f),Icon=key==='plans'?Map:key==='shotmaker'?Clapperboard:key==='continuity'?Camera:FileText;return <li key={f.id} className="min-w-0 rounded-2xl border border-border bg-bg-primary"><button type="button" className="flex min-h-32 w-full min-w-0 flex-col items-start gap-3 p-4 text-left disabled:opacity-40" disabled={busy} onClick={()=>navigate(f.id)}><span className="flex w-full items-center justify-between gap-2"><Folder size={38} fill="currentColor" className="text-gold" aria-hidden="true"/><Icon size={23} className="text-text-muted" aria-hidden="true"/></span><span className="w-full min-w-0 break-words text-base font-semibold [overflow-wrap:anywhere]">{folderName(f)}</span></button></li>;})}</ul>}
   {ownFolders.length>0&&<section className="space-y-2">{documents&&!folderId&&!search&&<h3 className="px-1 text-sm font-semibold">{t('ownFolders')}</h3>}<ul className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-bg-primary" aria-label={t(documents&&!folderId&&!search?'ownFolders':'folders')}>{ownFolders.map(f=><li key={f.id} className={"relative min-w-0 "+(compact?"px-3 py-1.5":"p-3")}><button type="button" className="flex min-h-11 w-full min-w-0 items-center gap-3 pr-14 text-left disabled:opacity-50" disabled={busy} onClick={()=>navigate(f.id)}><Folder size={22} className="shrink-0 text-gold"/><span className="min-w-0 break-words text-sm">{folderName(f)}<span className="block text-xs text-text-muted">{t(f.systemKey?'systemFolder':'ownFolder')}</span></span></button>{isAdmin&&<details className="min-w-0"><summary className={control+' absolute right-3 top-2 cursor-pointer list-none'} aria-label={t('actions',{name:folderName(f)})}><MoreHorizontal size={20}/></summary><div className="col-span-full mt-2 flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-bg-secondary p-2"><button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'rename_folder',id:f.id,parentId:f.parentId})}>{t('rename')}</button>{!f.systemKey&&!folderTool(f)&&<button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'move_folder',id:f.id,parentId:f.parentId})}>{t('move')}</button>}<button type="button" className={control} disabled={busy||!!value.upload} onClick={()=>void openDelete('folder',f.id)}>{t('deletePermanently')}</button></div></details>}</li>)}</ul></section>}
   {otherFolders.length>0&&<details className="rounded-2xl border border-border bg-bg-primary"><summary className="min-h-11 cursor-pointer px-3 py-3 text-sm text-text-muted">{t('otherFolders')}</summary><ul className="divide-y divide-border" aria-label={t('otherFolders')}>{otherFolders.map(f=><li key={f.id} className={"relative min-w-0 "+(compact?"px-3 py-1.5":"p-3")}><button type="button" className="flex min-h-11 w-full min-w-0 items-center gap-3 pr-14 text-left disabled:opacity-50" disabled={busy} onClick={()=>navigate(f.id)}><Folder size={22} className="shrink-0 text-gold"/><span className="min-w-0 break-words text-sm">{folderName(f)}<span className="block text-xs text-text-muted">{t(f.systemKey?'systemFolder':'ownFolder')}</span></span></button>{isAdmin&&<details className="min-w-0"><summary className={control+' absolute right-3 top-2 cursor-pointer list-none'} aria-label={t('actions',{name:folderName(f)})}><MoreHorizontal size={20}/></summary><div className="col-span-full mt-2 flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-bg-secondary p-2"><button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'rename_folder',id:f.id,parentId:f.parentId})}>{t('rename')}</button>{!f.systemKey&&!folderTool(f)&&<button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'move_folder',id:f.id,parentId:f.parentId})}>{t('move')}</button>}<button type="button" className={control} disabled={busy||!!value.upload} onClick={()=>void openDelete('folder',f.id)}>{t('deletePermanently')}</button></div></details>}</li>)}</ul></details>}

   {documents&&native?.workingDocuments==='v1'&&<WorkTeamWorkingDocuments accountId={accountId} teamId={teamId} folderId={folderId} search={search} revision={listing.filesRevision} scope={client} disabled={busy} assertCurrent={()=>client.assertCurrent()} onOpen={openWorkingDocument} onDelete={id=>void openDelete('file',id)} onListing={receiveWorkingListing}/>}
   <ul className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-bg-primary" aria-label={t('files')}>{listing.files.map(file=><li key={file.id} className={"relative min-w-0 "+(compact?"px-3 py-2":"p-3")}><div className="grid min-w-0 grid-cols-[22px_minmax(0,1fr)_44px] items-start gap-2 pr-13">{teamDocumentFormat(file.name,file.mime)?.kind==='floorplan'?<Map size={22} aria-hidden="true" className="mt-2 shrink-0 team-document-plan-icon"/>:teamDocumentFormat(file.name,file.mime)?.kind==='shotmaker'?<Clapperboard size={22} aria-hidden="true" className="mt-2 shrink-0 team-document-shot-icon"/>:<FileText size={22} aria-hidden="true" className="mt-2 shrink-0 text-text-muted"/>}<div className="min-w-0 flex-1">{teamDocumentFormat(file.name,file.mime)?<button type="button" className="block min-h-11 w-full break-words text-left text-sm font-medium disabled:opacity-40" disabled={busy} onClick={()=>openDocument(file)}>{file.name}</button>:<strong className="block break-words text-sm font-medium">{file.name}</strong>}{documents&&<span className="block break-words text-xs text-text-muted">{workingT('creator',{name:memberNames?.[file.uploadedBy]??workingT('member')})}</span>}{teamDocumentFormat(file.name,file.mime)&&<span className="block text-xs text-text-muted">{t(teamDocumentFormat(file.name,file.mime)?.kind==='floorplan'?'floorplan':'shotmaker')} · {t('editableRevision',{version:file.revision})}</span>}{!folderId&&<span className="block break-words text-xs text-text-muted">{teamFolderTrail(listing.folders,file.folderId).map(folderName).join(' / ')}</span>}<span className="block text-xs text-text-muted">{new Intl.NumberFormat(locale,{style:'unit',unit:'byte',notation:'compact',unitDisplay:'narrow',maximumFractionDigits:1}).format(file.size)} · {new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(file.updatedAt))}</span></div>{teamDocumentFormat(file.name,file.mime)?<button type="button" className={control} disabled={busy} aria-label={t('openDocument',{name:file.name})} onClick={()=>openDocument(file)}><ArrowLeft size={18} className="rotate-180"/></button>:native?.files==='v1'?<a className={control} href={'/api/work/team-files/'+file.id+'?'+new URLSearchParams({team:teamId,account:accountId})} download={file.name} aria-label={t('download')+' '+file.name} onClick={event=>{try{client.assertCurrent();}catch(cause){event.preventDefault();failed(cause);}}}><Download size={18}/></a>:<button type="button" className={control} disabled={!!downloading} aria-label={t('download')+' '+file.name} onClick={()=>void download(file)}><Download size={18}/></button>}</div>{teamFileCanEdit(listing.role,accountId,file)&&<details className="min-w-0"><summary className={control+' absolute right-3 top-2 cursor-pointer list-none'} aria-label={t('actions',{name:file.name})}><MoreHorizontal size={20}/></summary><div className="col-span-full mt-2 flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-bg-secondary p-2">{!teamDocumentFormat(file.name,file.mime)&&<button type="button" className={control} disabled={busy||!!value.upload||!!value.pendingAction} onClick={()=>{setReplacement(file);input.current?.click();}}>{t('replace')}</button>}<button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'rename_file',id:file.id,parentId:file.folderId})}>{t('rename')}</button><button type="button" className={control} disabled={busy} onClick={()=>openEditor({kind:'move_file',id:file.id,parentId:file.folderId})}>{t('move')}</button><button type="button" className={control} disabled={busy||!!value.upload} onClick={()=>void openDelete('file',file.id)}>{t('deletePermanently')}</button></div></details>}</li>)}</ul>
   {!loading&&!listing.files.length&&!displayedFolders.length&&<p className="text-sm text-text-muted">{search?t('emptySearch'):t('emptyFiles')}</p>}
   {listing.nextCursor&&<button type="button" className={control} disabled={busy||loadingMore} onClick={()=>void loadRef.current(true)}>{loadingMore?wt('loading'):t('loadMore')}</button>}
  </>}
  {documents&&<details className="px-1 text-xs text-text-muted"><summary className="min-h-11 cursor-pointer py-3">{t('upload')}</summary><p>{t('uploadHint')}<br/>{t('quotaHint')}</p></details>}
 </section>;
}
