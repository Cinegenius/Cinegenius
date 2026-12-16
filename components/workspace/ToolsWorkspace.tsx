'use client';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations,useLocale} from 'next-intl';
import {useRouter,useSearchParams} from 'next/navigation';
import {ArrowLeft,Clapperboard,ImagePlus,Layers3,Plus,RefreshCw,UserPlus,Camera,FileText} from 'lucide-react';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {createToolDocumentClient,type ToolDocumentClient,type ToolDocument,type ToolDocumentInvitation,type ToolEditorOpen,type ToolDocumentTool} from '@/lib/workspace-tool-document-client';
import {readToolDocumentRoute,toolDocumentHref} from '@/lib/workspace-tool-document-view';
import {useNativeWorkBrowserContainer} from '@/lib/use-native-work-browser-container';
import type {WorkspaceFormat} from '@/lib/browser-workspace-document';
import type {WorkPresentation} from '@/lib/native-work-presentation';
import WorkspaceEditor from './WorkspaceEditor';
import WorkspaceShotmakerEditor from './WorkspaceShotmakerEditor';
import WorkspaceMoodboardEditor from './WorkspaceMoodboardEditor';
import WorkspaceDocumentMembers from './WorkspaceDocumentMembers';
import styles from './ToolsWorkspace.module.css';
const toolIcons={moodboard:ImagePlus,plans:Layers3,shotmaker:Clapperboard,continuity:Camera};
type Props={accountId:string;formats:WorkspaceFormat[];presentation:WorkPresentation|null};
export default function ToolsWorkspace(props:Props){
 const{userId,sessionId,isLoaded}=useAuth(),t=useTranslations('WorkTools');
 if(!isLoaded)return <section className={styles.workspace}><p role="status">{t('accessChecking')}</p></section>;
 if(userId!==props.accountId||!sessionId)return <section className={styles.workspace}><p role="alert">{t('permissionLost')}</p></section>;
 return <ToolsSession key={props.accountId+':'+sessionId} {...props} sessionId={sessionId}/>;
}
function ToolsSession({accountId,sessionId,formats,presentation}:Props&{sessionId:string}){
 const locale=useLocale(),t=useTranslations('WorkTools'),bt=useTranslations('BrowserWorkspace'),router=useRouter(),params=useSearchParams(),{leave}=useFormNavigation(),{userId,sessionId:activeSession}=useAuth();
 const formatsKey=JSON.stringify(formats),stableFormats=useMemo(()=>JSON.parse(formatsKey) as WorkspaceFormat[],[formatsKey]);
 const lockedTool=presentation?.tool??null,query=params.toString(),route=useMemo(()=>readToolDocumentRoute(new URLSearchParams(query),lockedTool),[query,lockedTool]),tool=route.tool;
 const alive=useRef(true),owner=useRef({userId,sessionId:activeSession}),generation=useRef(0),writing=useRef(false),routeRef=useRef(query),openedRef=useRef<ToolEditorOpen|null>(null),clientRef=useRef<ToolDocumentClient|null>(null),resumeReaders=useRef(new Set<()=>Promise<void>>());
 useLayoutEffect(()=>{owner.current={userId,sessionId:activeSession};routeRef.current=query;},[userId,activeSession,query]);
 const assertCurrent=useCallback(()=>{if(!alive.current||owner.current.userId!==accountId||owner.current.sessionId!==sessionId)throw Object.assign(new Error('accountChanged'),{status:403});},[accountId,sessionId]);
 const[client,setClient]=useState<ToolDocumentClient|null>(null),[documents,setDocuments]=useState<ToolDocument[]>([]),[invitations,setInvitations]=useState<ToolDocumentInvitation[]>([]),[cursor,setCursor]=useState<string|null>(null),[opened,setOpened]=useState<ToolEditorOpen|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[covered,setCovered]=useState(false),[error,setErrorKey]=useState(''),[members,setMembers]=useState(false),[retry,setRetry]=useState(0);
 const createIntent=useRef<{tool:ToolDocumentTool;id:string;key:string;title:string}|null>(null),memberIntent=useRef<{payload:string;key:string}|null>(null);
 useLayoutEffect(()=>{openedRef.current=opened;},[opened]);
 const registerResumeCheck=useCallback((check:()=>Promise<void>)=>{resumeReaders.current.add(check);return()=>{resumeReaders.current.delete(check);};},[]);
 const report=useCallback((cause:unknown)=>{const status=(cause as {status?:number})?.status;setErrorKey(status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed');if([401,403,404].includes(status??0)){setCovered(true);setReady(false);setDocuments([]);setInvitations([]);setMembers(false);}},[]);
 const updateDocument=useCallback((fresh:ToolDocument|null)=>{if(!fresh){setOpened(null);openedRef.current=null;setMembers(false);router.replace(toolDocumentHref(tool),{scroll:false});setRetry(v=>v+1);return;}setDocuments(old=>old.map(d=>d.id===fresh.id?fresh:d));setOpened(old=>old?.document.id===fresh.id?{...old,document:fresh}:old);},[router,tool]);
 useEffect(()=>{alive.current=true;const controller=new AbortController(),api=createToolDocumentClient({accountId,assertCurrent,formats:stableFormats,signal:controller.signal});clientRef.current=api;const requestGeneration=generation;queueMicrotask(()=>{if(alive.current&&!controller.signal.aborted)setClient(api);});return()=>{alive.current=false;requestGeneration.current++;controller.abort();api.dispose();clientRef.current=null;};},[accountId,assertCurrent,stableFormats]);
 const refresh=useCallback(async(check:()=>void=assertCurrent)=>{
  const api=clientRef.current;if(!api||route.invalid)throw Object.assign(new Error('invalid'),{status:400});const at=routeRef.current,selected=openedRef.current,page=await api.list(tool??'moodboard');check();assertCurrent();if(routeRef.current!==at)throw new Error('selectionChanged');
  if(selected){let fresh:ToolDocument;try{fresh=await api.check(selected.handle);}catch(cause){if((cause as {status?:number})?.status!==409)throw cause;fresh=await api.read(selected.document.id);setErrorKey('conflict');}check();assertCurrent();if(routeRef.current!==at||openedRef.current?.handle!==selected.handle)throw new Error('selectionChanged');updateDocument(fresh);for(const reader of resumeReaders.current){await reader();check();assertCurrent();}}
  check();assertCurrent();setDocuments(page.documents);setInvitations(page.invitations);setCursor(page.nextCursor);setCovered(false);
 },[assertCurrent,route.invalid,tool,updateDocument]);
 const native=useNativeWorkBrowserContainer({accountId,sessionId,canCheck:ready&&!loading&&!busy&&!route.invalid,failed:!!error&&!ready,retry:()=>setRetry(v=>v+1),assertCurrent,check:refresh});
 useEffect(()=>{
  if(!client)return;const requestGeneration=generation,request=++requestGeneration.current,at=query;
  const run=async()=>{await Promise.resolve();if(request!==requestGeneration.current)return;setLoading(true);setErrorKey('');setReady(false);setMembers(false);if(route.invalid)throw Object.assign(new Error('invalid'),{status:400});const page=await client.list(tool??'moodboard');assertCurrent();if(request!==generation.current||routeRef.current!==at)return;let next:ToolEditorOpen|null=null;if(route.documentId){const metadata=await client.read(route.documentId);assertCurrent();if(metadata.tool!==tool)throw Object.assign(new Error('wrongTool'),{status:404});const previous=openedRef.current;if(previous?.document.id===metadata.id){await client.check(previous.handle).catch(cause=>{if((cause as {status?:number})?.status!==409)throw cause;setErrorKey('conflict');});next={...previous,document:metadata};}else next=await client.open(metadata,{room:t('room'),setup:t('setup')});assertCurrent();}
   if(request!==generation.current||routeRef.current!==at)return;setDocuments(page.documents);setInvitations(page.invitations);setCursor(page.nextCursor);setOpened(next);openedRef.current=next;setReady(true);setCovered(false);};
  void run().catch(cause=>{if(request===generation.current&&alive.current)report(cause);}).finally(()=>{if(request===generation.current&&alive.current)setLoading(false);});return()=>{requestGeneration.current++;};
 },[client,query,retry,route.invalid,route.documentId,tool,assertCurrent,report,t]);
 useEffect(()=>{const visibility=()=>{if(document.visibilityState==='hidden'){setCovered(true);return;}if(native.active)return;void refresh().then(()=>{assertCurrent();setCovered(false);setReady(true);}).catch(report);};document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility);},[native.active,refresh,assertCurrent,report]);
 function navigate(nextTool:ToolDocumentTool|null,id:string|null=null){if(writing.current)return;leave(()=>{setMembers(false);router.push(toolDocumentHref(nextTool,id),{scroll:false});},{withinSurface:true});}
 async function create(){if(!client||!tool||writing.current||tool==='continuity')return;leave(()=>{void(async()=>{if(writing.current)return;writing.current=true;setBusy(true);setErrorKey('');if(createIntent.current?.tool!==tool)createIntent.current={tool,id:crypto.randomUUID(),key:crypto.randomUUID(),title:t('newTitle',{tool:t(tool)})};const intent=createIntent.current;try{const doc=await client.create(tool,intent.title,intent.id,intent.key);assertCurrent();createIntent.current=null;router.push(toolDocumentHref(tool,doc.id),{scroll:false});}catch(cause){report(cause);}finally{writing.current=false;if(alive.current)setBusy(false);}})();},{withinSurface:true});}
 async function invitationAction(invitation:ToolDocumentInvitation,action:'accept'|'decline'){if(!client||writing.current)return;writing.current=true;setBusy(true);setErrorKey('');const payload=JSON.stringify([invitation.documentId,invitation.revision,action]);if(memberIntent.current?.payload!==payload)memberIntent.current={payload,key:crypto.randomUUID()};try{const doc=await client.changeMembers({id:invitation.documentId,tool:invitation.tool,title:invitation.title,revision:invitation.revision,role:invitation.role,state:'draft',file:null,canEdit:false,canInvite:false},{action},memberIntent.current.key);assertCurrent();memberIntent.current=null;if(action==='accept'&&doc)router.push(toolDocumentHref(doc.tool,doc.id),{scroll:false});else setRetry(v=>v+1);}catch(cause){report(cause);}finally{writing.current=false;if(alive.current)setBusy(false);}}
 async function more(){if(!client||!tool||!cursor||writing.current)return;writing.current=true;setBusy(true);try{const at=query,page=await client.list(tool,cursor);assertCurrent();if(routeRef.current!==at)return;if(page.nextCursor===cursor)throw new Error('Repeated cursor');setDocuments(old=>[...old,...page.documents.filter(d=>!old.some(v=>v.id===d.id))]);setInvitations(old=>[...old,...page.invitations.filter(d=>!old.some(v=>v.documentId===d.documentId))]);setCursor(page.nextCursor);}catch(cause){report(cause);}finally{writing.current=false;if(alive.current)setBusy(false);}}
 async function saveNative(bytes:Uint8Array,resume=false){const current=openedRef.current;if(!client||!current||writing.current)throw new Error('busy');writing.current=true;setBusy(true);try{const fresh=await client.saveNative(current.handle,bytes,resume);assertCurrent();if(openedRef.current?.handle!==current.handle)throw new Error('selectionChanged');updateDocument(fresh);}finally{writing.current=false;if(alive.current)setBusy(false);}}
 async function saveBoard(value:import('@/lib/browser-workspace-moodboard').WorkspaceMoodboard,resume=false){const current=openedRef.current;if(!client||!current||writing.current)throw new Error('busy');writing.current=true;setBusy(true);try{const fresh=await client.saveMoodboard(current.handle,value,resume);assertCurrent();if(openedRef.current?.handle!==current.handle)throw new Error('selectionChanged');updateDocument(fresh);return value;}finally{writing.current=false;if(alive.current)setBusy(false);}}
 const hidden=covered||native.covered,title=opened?.document.title??(tool?t(tool):t('title'));
 return <section className={styles.workspace} aria-label={t('title')}>
  {hidden&&<div className={styles.cover} role="status"><p>{error?t(error):t('accessChecking')}</p>{!native.active&&<button onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button>}</div>}
  <div inert={hidden||undefined} aria-hidden={hidden||undefined} style={hidden?{display:'none'}:undefined}>
   <header className={styles.header} data-document={opened?true:undefined}>
    <div className={styles.heading}>{opened?<button className={styles.back} disabled={busy} aria-label={t('back')} onClick={()=>navigate(tool)}><ArrowLeft size={21}/></button>:tool&&!lockedTool?<button className={styles.back} disabled={busy} aria-label={t('showTools')} onClick={()=>navigate(null)}><ArrowLeft size={21}/></button>:null}<h1>{title}</h1></div>
    <div className={styles.headerActions}>{opened?<button disabled={busy||opened.document.state!=='ready'} title={opened.document.state!=='ready'?t('saveToInvite'):undefined} onClick={()=>setMembers(true)}><UserPlus size={18}/>{t(opened.document.canInvite?'invite':'people')}</button>:tool&&tool!=='continuity'?<button className={styles.primary} disabled={busy||loading||!ready} onClick={()=>void create()}><Plus size={18}/>{t('newFile')}</button>:null}<button className={styles.back} disabled={busy||loading} aria-label={t('refresh')} onClick={()=>void refresh().catch(report)}><RefreshCw size={19}/></button></div>
   </header>
   {error&&<div className={styles.error} role="alert"><p>{t(error)}</p><button disabled={busy} onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></div>}
   {loading&&<p className={styles.status} role="status">{t('accessChecking')}</p>}
   {!tool&&!loading&&<><p className={styles.intro}>{t('intro')}</p><div className={styles.tools}>{(['moodboard','plans','shotmaker','continuity'] as const).map(item=>{const Icon=toolIcons[item];return <button key={item} onClick={()=>navigate(item)}><Icon size={28} strokeWidth={1.7}/><span>{t(item)}</span><ArrowLeft className={styles.forward} size={19}/></button>;})}</div></>}
   {tool&&!opened&&!loading&&<>
    {invitations.length>0&&<section className={styles.invitations} aria-label={t('pending')}><h2>{t('pending')}</h2>{invitations.map(invitation=><article key={invitation.documentId}><div><strong>{invitation.title}</strong><small>{t('invitationRole',{role:t(invitation.role)})}</small></div><div className={styles.headerActions}><button disabled={busy} onClick={()=>void invitationAction(invitation,'decline')}>{t('decline')}</button><button className={styles.primary} disabled={busy} onClick={()=>void invitationAction(invitation,'accept')}>{t('accept')}</button></div></article>)}</section>}
    {tool==='continuity'&&<p className={styles.intro}>{t('appEdit')}</p>}
    
    <ul className={styles.files}>{documents.map(doc=><li key={doc.id}><button disabled={busy} onClick={()=>navigate(tool,doc.id)}><FileText size={24}/><div><strong>{doc.title}</strong><small>{t(doc.role==='owner'?'own':'shared')+' · '}{doc.state==='draft'?t('draft'):t(doc.canEdit?'editor':'viewer')}{doc.file?' · '+new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(doc.file.modifiedAt)):''}</small></div><ArrowLeft className={styles.forward} size={19}/></button></li>)}</ul>
    {!documents.length&&!invitations.length&&!cursor&&<p className={styles.empty}>{t('empty')}</p>}{cursor&&<button className={styles.more} disabled={busy} onClick={()=>void more()}>{t('more')}</button>}
   </>}
   {opened&&client&&opened.document.id===route.documentId&&<div className={styles.editor}>
    {opened.content.kind==='native'&&<WorkspaceEditor key={opened.document.id} initial={opened.content.initial} source={opened.content.source} saved={opened.content.saved} revision={opened.document.file?.revision} canEdit={opened.document.canEdit} assertCurrent={assertCurrent} documentReplacement={busy||loading||hidden} onSave={(bytes,_value,resume)=>saveNative(bytes,resume)} onReload={()=>leave(()=>{setOpened(null);openedRef.current=null;setRetry(v=>v+1);},{withinSurface:true})} ShotmakerEditor={WorkspaceShotmakerEditor}/>}
    {opened.content.kind==='moodboard'&&<WorkspaceMoodboardEditor libraryLabels={{title:t('mediaLibrary'),hint:t('mediaLibraryHint'),imagesHint:t('mediaImagesHint')}} key={opened.document.id} initial={opened.content.value} saved={opened.content.saved} revision={opened.document.file?.revision} canEdit={opened.document.canEdit} assertCurrent={assertCurrent} documentReplacement={busy||loading||hidden} registerResumeCheck={registerResumeCheck} onSave={saveBoard} onReload={()=>leave(()=>{setOpened(null);openedRef.current=null;setRetry(v=>v+1);},{withinSurface:true})} onUpload={(file,resume)=>client.uploadMedia(opened.handle,file,false,resume)} onUploadMedia={(file,resume)=>client.uploadMedia(opened.handle,file,true,resume)} onListImages={options=>client.listMedia(opened.handle,options)} imageSource={id=>client.imageSource(opened.handle,id)} onReadMedia={id=>client.readMedia(opened.handle,id)} onExport={ids=>client.exportMoodboard(opened.handle,ids)}/>}
    {opened.content.kind==='continuity'&&<p className={styles.status}>{t('appEdit')}</p>}
   </div>}
   {members&&opened&&client&&<WorkspaceDocumentMembers document={opened.document} accountId={accountId} client={client} assertCurrent={assertCurrent} onClose={()=>setMembers(false)} onUpdate={updateDocument} onAccessLost={report} registerResumeCheck={registerResumeCheck}/>}
   {opened?.document.state==='draft'&&<p className={styles.status}>{t('saveToInvite')}</p>}
   <span className={styles.visuallyHidden}>{bt('workspacePrivateHint')}</span>
  </div>
 </section>;
}
