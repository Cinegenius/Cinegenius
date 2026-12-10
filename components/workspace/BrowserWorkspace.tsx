"use client";

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {useSearchParams} from 'next/navigation';
import CreateTeamDialog from '@/components/work/CreateTeamDialog';
import type {TeamWrite} from '@/lib/work-team-create';
import {createWorkspaceBrowserLibraryClient} from '@/lib/workspace-browser-library-client';
import {WORKSPACE_BROWSER_TEMPLATES} from '@/lib/workspace-browser-library-types';
import Link from 'next/link';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryListing,WorkspaceLibraryFolder,WorkspaceLibraryFile,WorkspaceMoodboardOpen,WorkspaceBrowserTemplate} from '@/lib/workspace-browser-library-types';
import {createWorkspaceMoodboard,encodeWorkspaceMoodboard,type WorkspaceMoodboard} from '@/lib/browser-workspace-moodboard';
import WorkspaceMoodboardEditor from './WorkspaceMoodboardEditor';
import {WorkspaceProjectDashboard,WorkspaceTeamDashboard,WorkspaceToolCards,WorkspaceContents,WorkspaceFolderForm,folderLabelKeys,type WorkspaceTeam} from './WorkspaceDashboard';
import {Clapperboard,FileUp,Folder,Layers3,LockKeyhole,Plus,RefreshCw,Trash2,Users,ArrowLeft,ImagePlus,MoreHorizontal} from 'lucide-react';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {createWorkspaceBrowserClient} from '@/lib/workspace-browser-client';
import type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFolder,WorkspaceBrowserFile,WorkspaceBrowserListing,WorkspaceBrowserOpen,WorkspaceBrowserTool} from '@/lib/workspace-browser-types';
import {createWorkspaceFloor,decodeWorkspaceDocument,WORKSPACE_DOCUMENT_LIMIT,WorkspaceEditError,type WorkspaceEnvelope,type WorkspaceFormat,type WorkspaceSource} from '@/lib/browser-workspace-document';
import WorkspaceEditor from './WorkspaceEditor';
import WorkspaceDeletion,{type WorkspaceDeleteTarget} from './WorkspaceDeletion';
import WorkspaceShotmakerEditor from './WorkspaceShotmakerEditor';
import {createWorkspaceShotmaker,addSetup,deleteSetup} from '@/lib/browser-workspace-shotmaker';
import styles from './Workspace.module.css';

type Team=WorkspaceTeam;
type BoardOpened={key:string;document:WorkspaceMoodboard;open:WorkspaceMoodboardOpen|null;project:WorkspaceBrowserProject;folder:WorkspaceLibraryFolder;reloadFile?:WorkspaceLibraryFile};
type Opened={key:string;source:WorkspaceSource|null;initial:WorkspaceEnvelope;file:WorkspaceBrowserFile|null;receipt:WorkspaceBrowserOpen|null;project:WorkspaceBrowserProject;folder:WorkspaceBrowserFolder};
export default function BrowserWorkspace({accountId,formats}: {accountId:string;formats:WorkspaceFormat[]}) {
  const {userId,sessionId,isLoaded}=useAuth(),t=useTranslations('BrowserWorkspace');
  // A changed session receives a completely new client, operation sequence,
  // editor and private memory scope. No previous account content can render.
  if(!isLoaded)return <section className={styles.workspace}><p role="status">{t('loading')}</p></section>;
  if(userId!==accountId||!sessionId)return <section className={styles.workspace}><p role="alert">{t('permissionLost')}</p></section>;
  return <WorkspaceSession key={`${accountId}:${sessionId}`} accountId={accountId} sessionId={sessionId} formats={formats}/>;
}

function WorkspaceSession({accountId,sessionId,formats}: {accountId:string;sessionId:string;formats:WorkspaceFormat[]}) {
  const params=useSearchParams(),t=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles'),wt=useTranslations('WorkTeams'),{userId,sessionId:activeSession}=useAuth(),{leave}=useFormNavigation();
  const alive=useRef(true),owner=useRef({userId,sessionId:activeSession}),epoch=useRef(0),clientRef=useRef<WorkspaceBrowserClient|null>(null),libraryRef=useRef<WorkspaceBrowserLibraryClient|null>(null);
  useLayoutEffect(()=>{owner.current={userId,sessionId:activeSession};},[userId,activeSession]);
  const assertCurrent=useCallback(()=>{if(!alive.current||owner.current.userId!==accountId||owner.current.sessionId!==sessionId)throw Object.assign(new Error('accountChanged'),{status:403});},[accountId,sessionId]);
  const [client,setClient]=useState<WorkspaceBrowserClient|null>(null),[ready,setReady]=useState(false),[covered,setCovered]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [tab,setTab]=useState<'mine'|'team'|'tools'>(params.get('view')==='team'?'team':'mine'),[teams,setTeams]=useState<Team[]>([]),[teamId,setTeamId]=useState(''),[projects,setProjects]=useState<WorkspaceBrowserProject[]>([]),[project,setProject]=useState<WorkspaceBrowserProject|null>(null),[listing,setListing]=useState<WorkspaceBrowserListing|null>(null),[folder,setFolder]=useState<WorkspaceBrowserFolder|null>(null),[opened,setOpened]=useState<Opened|null>(null),[creating,setCreating]=useState(false);
  const [libraryListing,setLibraryListing]=useState<WorkspaceLibraryListing|null>(null),[board,setBoard]=useState<BoardOpened|null>(null),[createTeam,setCreateTeam]=useState(false),[template,setTemplate]=useState<WorkspaceBrowserTemplate>('film');
  const boardRef=useRef(board);useLayoutEffect(()=>{boardRef.current=board;},[board]);
  const createTrigger=useRef<HTMLButtonElement>(null);
  const openedRef=useRef(opened),upload=useRef<HTMLInputElement>(null),writing=useRef(false);
  const [refreshIndex,setRefreshIndex]=useState(0);
  const [pendingFile,setPendingFile]=useState<File|null>(null);const fileUpload=useRef<HTMLInputElement>(null);
  const [deleteTarget,setDeleteTarget]=useState<WorkspaceDeleteTarget|null>(null);
  const [accessAttempt,setAccessAttempt]=useState(0),[pendingImport,setPendingImport]=useState<File|null>(null),[notice,setNotice]=useState('');
  function invalidateReads(){epoch.current++;}
  useLayoutEffect(()=>{openedRef.current=opened;},[opened]);
  const report=useCallback((cause:unknown)=>{
    const status=(cause as {status?:number})?.status;
    const key=cause instanceof WorkspaceEditError&&cause.reason==='unsupported'?'unsupported':cause instanceof WorkspaceEditError&&cause.reason==='limit'?'tooLarge':status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed';setError(key);
    if([401,403,404].includes(status??0)){clientRef.current?.dispose();setClient(null);setReady(false);setOpened(null);setBoard(null);setLibraryListing(null);libraryRef.current?.dispose();setListing(null);setProjects([]);setProject(null);setFolder(null);setPendingImport(null);}
  },[]);

  useEffect(()=>{
    alive.current=true;const controller=new AbortController(),api=createWorkspaceBrowserClient({accountId,assertCurrent,signal:controller.signal});clientRef.current=api;const library=createWorkspaceBrowserLibraryClient({accountId,assertCurrent,signal:controller.signal});libraryRef.current=library;
    const start=async()=>{
      try {
        await api.access();assertCurrent();
        setClient(api);setReady(true);setCovered(false);setLoading(false);
      } catch(cause){if(!controller.signal.aborted&&alive.current){report(cause);setLoading(false);}}
    };void start();
    const visibility=()=>{
      if(document.visibilityState==='hidden'){setCovered(true);return;}
      setCovered(true);void api.access().then(async()=>{assertCurrent();const selected=openedRef.current;if(selected?.receipt)await api.assertReceiptCurrent(selected.receipt.receipt);else if(selected)await api.listFiles(selected.project,{folderId:selected.folder.id});const selectedBoard=boardRef.current;if(selectedBoard?.open)await library.assertReceiptCurrent(selectedBoard.open.receipt);else if(selectedBoard)await library.list(selectedBoard.project,{folderId:selectedBoard.folder.id});assertCurrent();setCovered(false);}).catch(cause=>{if(alive.current){if((cause as {status?:number})?.status===409)setCovered(false);report(cause);}});
    };
    document.addEventListener('visibilitychange',visibility);
    return()=>{alive.current=false;invalidateReads();controller.abort();api.dispose();library.dispose();document.removeEventListener('visibilitychange',visibility);};
  },[accountId,assertCurrent,report,accessAttempt]);

  useEffect(()=>{
    if(!client||!ready||tab==='tools')return;
    const request=++epoch.current;
    const load=async()=>{
      try {
        if(tab==='team'){
          const response=await fetch('/api/work/teams',{cache:'no-store',credentials:'same-origin',redirect:'error',headers:{'X-Team-Account':accountId}});assertCurrent();
          if(!response.ok)throw Object.assign(new Error('teams'),{status:response.status});const value=await response.json();assertCurrent();
          if(value.accountId!==accountId||!Array.isArray(value.teams))throw new WorkspaceEditError('invalid');
          const available=value.teams.filter((team:{id?:unknown;name?:unknown;status?:unknown})=>typeof team.id==='string'&&typeof team.name==='string'&&(team.status==='active'||team.status==='invited'));
          if(request!==epoch.current)return;setTeams(available);
          if(!teamId||!available.some((team:Team)=>team.id===teamId&&team.status==='active')){if(teamId)setTeamId('');return;}
        }
        const result=await client.listProjects(tab,tab==='team'?teamId:undefined);assertCurrent();
        if(request!==epoch.current)return;setProjects(result);
      }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
      finally{if(request===epoch.current&&alive.current)setLoading(false);}
    };queueMicrotask(()=>{if(request!==epoch.current)return;setLoading(true);setError('');setProjects([]);setProject(null);setListing(null);setFolder(null);setOpened(null);setBoard(null);setLibraryListing(null);void load();});
    return()=>{invalidateReads();};
  },[client,ready,tab,teamId,accountId,assertCurrent,report,refreshIndex]);

  const navigate=(action:()=>void)=>{if(!writing.current)leave(()=>{setPendingImport(null);setPendingFile(null);setDeleteTarget(null);setNotice('');action();},{withinSurface:true});};
  async function loadProject(selected:WorkspaceBrowserProject,selectedFolder?:WorkspaceBrowserFolder) {
    if(!client||!libraryRef.current)return;const request=++epoch.current;setLoading(true);setError('');setOpened(null);setBoard(null);
    try{const [result,library]=await Promise.all([client.listFiles(selected,selectedFolder?{folderId:selectedFolder.id}:undefined),libraryRef.current.list(selected,selectedFolder?{folderId:selectedFolder.id}:undefined)]);assertCurrent();if(request!==epoch.current)return;setProject(result.project);setListing(result);setLibraryListing(library);setFolder(selectedFolder??null);}
    catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function openFile(file:WorkspaceBrowserFile,latest=false) {
    if(!client||!project||!listing)return;const request=++epoch.current;setLoading(true);setError('');
    try {
      if(latest){
        let cursor:string|undefined;const seen=new Set<string>();let found:WorkspaceBrowserFile|undefined;
        do{const page=await client.listFiles(project,{folderId:file.folderId,cursor});assertCurrent();if(request!==epoch.current)return;found=page.files.find(item=>item.id===file.id);cursor=page.nextCursor??undefined;if(cursor){if(seen.has(cursor))throw new WorkspaceEditError('invalid');seen.add(cursor);}}while(!found&&cursor);
        if(!found)throw Object.assign(new Error('missing'),{status:404});file=found;
      }
      const result=await client.open(project,file);assertCurrent();if(request!==epoch.current)return;
      const source=decodeWorkspaceDocument(result.bytes,formats),destination=listing.folders.find(item=>item.id===file.folderId)??folder;
      if(!destination)throw new WorkspaceEditError('invalid');
      setBoard(null);setOpened({key:crypto.randomUUID(),source,initial:source.envelope,file:result.file,receipt:result,project,folder:destination});
    }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function makeProject(title:string,selectedTemplate:WorkspaceBrowserTemplate|''):Promise<boolean> {
    if(!client||writing.current||creating||!title||tab==='tools'||tab==='team'&&!teamId)return false;
    writing.current=true;setCreating(true);setError('');
    try {
      const result=await client.createProject({scope:tab,teamId:tab==='team'?teamId:undefined,title});assertCurrent();
      setProjects(old=>[...old.filter(p=>p.id!==result.id),result]);
      if(selectedTemplate&&libraryRef.current){try{await libraryRef.current.applyTemplate(result,selectedTemplate,templateLabels(selectedTemplate));assertCurrent();}catch(cause){report(cause);}}
      return true;
    }catch(cause){if(alive.current)report(cause);return false;}
    finally{writing.current=false;if(alive.current)setCreating(false);}
  }
  function templateLabels(selected:WorkspaceBrowserTemplate){return Object.fromEntries(WORKSPACE_BROWSER_TEMPLATES[selected].map(key=>[key,t(folderLabelKeys[key])]));}
  function folderLabel(item:WorkspaceLibraryFolder){return item.usesToolLabel&&item.tool?ft('toolFolders.'+item.tool):item.usesSystemLabel&&item.systemKey?ft('foldersMap.'+item.systemKey):item.name;}
  async function destination(tool:WorkspaceBrowserTool):Promise<WorkspaceBrowserFolder> {
    if(!client||!project||!listing||!project.canEdit)throw new WorkspaceEditError('invalid');
    const existing=listing.folders.find(item=>item.tool===tool&&item.parentId===null);if(existing)return existing;
    const result=await client.createFolder(project,{parentId:null,name:t(tool==='plans'?'floorplans':'shotmaker'),tool});assertCurrent();
    setListing({...listing,folders:[...listing.folders,result]});return result;
  }
  async function createDocument(tool:WorkspaceBrowserTool) {
    if(!client||!project||writing.current)return;writing.current=true;const request=++epoch.current;setLoading(true);setError('');
    try{const target=await destination(tool);assertCurrent();if(request!==epoch.current)return;
      let initial=tool==='plans'?createWorkspaceFloor(t('newPlan'),t('newRoom')):createWorkspaceShotmaker(t('newShotmaker'),t('newSetup'));
      // Read after the navigation guard has saved/discarded: the handler's old
      // render must never provide an earlier pre-save floor snapshot.
      const previous=openedRef.current;
      if(tool==='shotmaker'&&previous?.file&&previous.source?.envelope.format==='cinegenius.floorplan'){
        const confirmed=await client.open(previous.project,previous.file);assertCurrent();
        if(request!==epoch.current||openedRef.current?.key!==previous.key)return;
        const base=decodeWorkspaceDocument(confirmed.bytes,formats).envelope;
        if(base.format!=='cinegenius.floorplan')throw new WorkspaceEditError('invalid');
        const emptyID=String((initial.document.setups as {id:string}[])[0].id);
        initial=deleteSetup(addSetup(initial,t('newSetup'),base.document as import('@/lib/browser-workspace-document').WorkspaceFloor),emptyID);
      }
      setBoard(null);setOpened({key:crypto.randomUUID(),source:null,initial,file:null,receipt:null,project,folder:target});
    }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{writing.current=false;if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function importFile(file:File,resume=false) {
    if(!client||!project||writing.current)return;writing.current=true;const request=++epoch.current;setLoading(true);setError('');setNotice('');setPendingImport(null);
    try {
      if(file.size>WORKSPACE_DOCUMENT_LIMIT)throw new WorkspaceEditError('limit');
      const tool:WorkspaceBrowserTool=file.name.toLowerCase().endsWith('.cgplan')?'plans':file.name.toLowerCase().endsWith('.cgshot')?'shotmaker':(()=>{throw new WorkspaceEditError('unsupported');})();
      const bytes=new Uint8Array(await file.arrayBuffer());assertCurrent();if(request!==epoch.current)return;
      const decoded=decodeWorkspaceDocument(bytes,formats);if((tool==='plans')!==(decoded.envelope.format==='cinegenius.floorplan'))throw new WorkspaceEditError('invalid');
      const target=await destination(tool);assertCurrent();if(request!==epoch.current)return;
      // The protected signed-storage path supports original files up to 25 MiB.
      // Its atomic commit validates the complete bytes, manifest and permission.
      const result=await client.create(project,target,bytes,{resume});assertCurrent();if(request!==epoch.current)return;
      const source=decodeWorkspaceDocument(result.bytes,formats);
      setBoard(null);setOpened({key:crypto.randomUUID(),source,initial:source.envelope,file:result.file,receipt:result,project,folder:target});
      setNotice(result.reused?'existingOpened':'');
      setListing(old=>old?{...old,files:[...old.files.filter(f=>f.id!==result.file.id),result.file]}:old);
    }catch(cause){if(request===epoch.current&&alive.current){if((cause as {code?:string})?.code==='resumeRequired')setPendingImport(file);else report(cause);}}
    finally{writing.current=false;if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function moreFiles() {
    if(!client||!project||!listing?.nextCursor||loading)return;const request=++epoch.current;setLoading(true);
    try{const next=await client.listFiles(project,{folderId:folder?.id,cursor:listing.nextCursor});assertCurrent();if(request!==epoch.current)return;
      setListing(old=>old?{...next,files:[...old.files,...next.files.filter(f=>!old.files.some(previous=>previous.id===f.id))]}:next);
    }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function save(bytes:Uint8Array,envelope:WorkspaceEnvelope,resume=false) {
    assertCurrent();const selected=openedRef.current,api=clientRef.current;if(!selected||!api||writing.current)throw new WorkspaceEditError('invalid');
    writing.current=true;setLoading(true);
    try {
      const result=selected.receipt?await api.save(selected.receipt.receipt,bytes,{resume}):await api.create(selected.project,selected.folder,bytes,{resume});assertCurrent();
      if(openedRef.current?.key!==selected.key)throw new WorkspaceEditError('invalid');
      if(result.bytes.length!==bytes.length||result.bytes.some((byte,index)=>byte!==bytes[index])){
        // A lost create acknowledgement may resolve to a file edited elsewhere.
        // Keep this draft's old/null receipt: a retry must never acquire write
        // authority over that unseen version. Metadata only enables Load latest.
        const conflict={...selected,file:result.file};openedRef.current=conflict;setOpened(conflict);
        throw Object.assign(new Error('changed'),{status:409});
      }
      const updated={...selected,file:result.file,receipt:result,source:{bytes:Uint8Array.from(result.bytes),envelope}};openedRef.current=updated;setOpened(updated);
      setListing(old=>old?{...old,files:[...old.files.filter(f=>f.id!==result.file.id),result.file]}:old);
    }catch(cause){if(alive.current&&[401,403,404].includes((cause as {status?:number})?.status??0))report(cause);throw cause;}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function teamApi(account:string,operation?:TeamWrite,selected?:string){
    assertCurrent();if(account!==accountId)throw new WorkspaceEditError('invalid');
    const response=await fetch('/api/work/teams'+(selected?'?team='+encodeURIComponent(selected):''),{method:operation?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'X-Team-Account':accountId,...(operation?{'Content-Type':'application/json'}:{})},...(operation?{body:JSON.stringify({accountId,...operation})}:{})});
    const result=await response.json();assertCurrent();if(!response.ok)throw Object.assign(new Error(wt('unavailable')),{status:response.status});return result;
  }
  async function boardFolder():Promise<WorkspaceLibraryFolder>{
    if(!project||!libraryRef.current)throw new WorkspaceEditError('invalid');
    // Add the existing template's canonical board folder idempotently. A
    // supplied current ordinary folder is an explicit destination as well.
    if(folder){const current=libraryListing?.folders.find(f=>f.id===folder.id);if(current&&!current.tool)return current;}
    const found=libraryListing?.folders.find(f=>f.templateKey==='moodboards'||f.systemKey==='moodboards'||!f.tool&&f.name===t('moodboards'));if(found)return found;
    const destination=await libraryRef.current.createFolder(project,{parentId:null,name:t('moodboards')});assertCurrent();setLibraryListing(old=>old?{...old,folders:[...old.folders.filter(f=>f.id!==destination.id),destination]}:old);return destination;
  }
  async function createBoard(){
    if(!project||!project.canEdit||writing.current)return;writing.current=true;setLoading(true);setError('');
    try{const destination=await boardFolder();assertCurrent();setOpened(null);setBoard({key:crypto.randomUUID(),document:createWorkspaceMoodboard(t('newMoodboard')),open:null,project,folder:destination});}
    catch(cause){if(alive.current)report(cause);}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function openLibrary(file:WorkspaceLibraryFile,latest=false){
    const library=libraryRef.current;if(!project||!library)return;const request=++epoch.current;setLoading(true);setError('');
    try{
      if(file.kind!=='moodboard'){
        const download=await library.downloadFile(project,file);assertCurrent();if(request!==epoch.current)return;
        const url=URL.createObjectURL(new Blob([new Uint8Array(download.bytes)],{type:download.mime}));const link=document.createElement('a');link.href=url;link.download=download.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
      }
      if(latest){let cursor:string|undefined;let fresh:WorkspaceLibraryFile|undefined;const seen=new Set<string>();do{const page=await library.list(project,{folderId:file.folderId,cursor});assertCurrent();if(request!==epoch.current)return;fresh=page.files.find(f=>f.id===file.id);cursor=page.nextCursor??undefined;if(cursor){if(seen.has(cursor))throw new WorkspaceEditError('invalid');seen.add(cursor);}}while(!fresh&&cursor);if(!fresh)throw Object.assign(new Error('missing'),{status:404});file=fresh;}
      const result=await library.openMoodboard(project,file);assertCurrent();if(request!==epoch.current)return;
      const destination=libraryListing?.folders.find(f=>f.id===file.folderId);if(!destination)throw new WorkspaceEditError('invalid');
      setOpened(null);setBoard({key:crypto.randomUUID(),document:result.document,open:result,project,folder:destination});
    }catch(cause){if(request===epoch.current&&alive.current)report(cause);}finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function saveBoard(document:WorkspaceMoodboard,resume=false){
    assertCurrent();const selected=boardRef.current,library=libraryRef.current;if(!selected||!library||writing.current)throw new WorkspaceEditError('invalid');if(selected.reloadFile)throw Object.assign(new Error('changed'),{status:409});writing.current=true;setLoading(true);
    try{
      const result=selected.open?await library.saveMoodboard(selected.open.receipt,document,{resume}):await library.createMoodboard(selected.project,selected.folder,document,{resume});assertCurrent();
      if(boardRef.current?.key!==selected.key)throw new WorkspaceEditError('invalid');
      const sent=encodeWorkspaceMoodboard(document),confirmed=encodeWorkspaceMoodboard(result.document);
      if(sent.length!==confirmed.length||sent.some((byte,index)=>byte!==confirmed[index])){const stale={...selected,reloadFile:result.file};boardRef.current=stale;setBoard(stale);throw Object.assign(new Error('changed'),{status:409});}
      const updated={...selected,document:result.document,open:result};boardRef.current=updated;setBoard(updated);
      setLibraryListing(old=>old?{...old,files:[...old.files.filter(file=>file.id!==result.file.id),result.file]}:old);return result.document;
    }catch(cause){if(alive.current&&[401,403,404].includes((cause as {status?:number})?.status??0))report(cause);throw cause;}
    finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function addFolder(name:string):Promise<boolean>{
    if(!project||!libraryRef.current||!name.trim()||writing.current)return false;writing.current=true;setLoading(true);setError('');
    try{await libraryRef.current.createFolder(project,{parentId:folder?.id??null,name:name.trim()});assertCurrent();await loadProject(project,folder??undefined);setNotice('folderCreated');return true;}
    catch(cause){if(alive.current)report(cause);return false;}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function applyTemplate(){
    if(!project||!libraryRef.current||writing.current)return;writing.current=true;setLoading(true);setError('');
    try{await libraryRef.current.applyTemplate(project,template,templateLabels(template));assertCurrent();await loadProject(project,folder??undefined);setNotice('templateApplied');}
    catch(cause){if(alive.current)report(cause);}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function uploadRegular(file:File,resume=false){
    if(!project||!folder||!libraryRef.current||writing.current)return;
    const destination=libraryListing?.folders.find(f=>f.id===folder.id);if(!destination)return;
    writing.current=true;setLoading(true);setError('');setPendingFile(null);
    try{await libraryRef.current.uploadFile(project,destination,file,{resume});assertCurrent();await loadProject(project,folder);}
    catch(cause){if(alive.current){if((cause as {code?:string}).code==='resumeRequired')setPendingFile(file);else report(cause);}}
    finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function moreLibrary(){
    if(!project||!libraryRef.current||!libraryListing?.nextCursor||loading)return;setLoading(true);const request=++epoch.current;
    try{const next=await libraryRef.current.list(project,{folderId:folder?.id,cursor:libraryListing.nextCursor});assertCurrent();if(request!==epoch.current)return;setLibraryListing(old=>old?{...next,files:[...old.files,...next.files.filter(file=>!old.files.some(previous=>previous.id===file.id))]}:next);}
    catch(cause){if(request===epoch.current&&alive.current)report(cause);}finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  const files=listing?.files??[],visibleFolders=useMemo(()=>libraryListing?.folders.filter(item=>item.parentId===(folder?.id??null))??[],[libraryListing,folder]);
  const goHome=()=>navigate(()=>{invalidateReads();setProject(null);setListing(null);setLibraryListing(null);setFolder(null);setOpened(null);setBoard(null);});
  const tool=(name:'plans'|'shotmaker'|'moodboard')=>navigate(()=>void(name==='moodboard'?createBoard():createDocument(name)));
  if(userId!==accountId||activeSession!==sessionId)return null;
  return <section className={styles.workspace} aria-label={t('workspace')}>
    <header className={styles.topbar}><div className={styles.brand}><Layers3 size={24}/><span>{t('brand')}</span></div><nav className={styles.tabs} aria-label={t('workspace')}>
      {(['mine','team','tools'] as const).map(name=><button key={name} type="button" aria-pressed={tab===name} disabled={!ready||loading} onClick={()=>navigate(()=>{setTab(name);setTeamId('');setProject(null);setOpened(null);setBoard(null);})}>{t(name)}</button>)}
    </nav><span className={styles.privateLabel}>{tab==='team'?<Users size={15}/>:<LockKeyhole size={15}/>} {t(tab==='team'?'teamOnly':'privateOnly')}</span></header>
    {error&&<div className={styles.error} role="alert">{t(error)} <button type="button" disabled={loading} onClick={()=>navigate(()=>{if(!ready){setLoading(true);setError('');setAccessAttempt(n=>n+1);}else if(project)void loadProject(project,folder??undefined);else setRefreshIndex(n=>n+1);})}>{t('refresh')}</button></div>}
    {pendingImport&&<div className={styles.error} role="alert">{ft('uploadNotConfirmed')} <button type="button" disabled={loading} onClick={()=>{if(pendingImport){const file=pendingImport;navigate(()=>void importFile(file,true));}}}>{ft('retryUpload')}</button></div>}
    {pendingFile&&<div className={styles.error} role="alert">{ft('uploadNotConfirmed')}<button disabled={loading} onClick={()=>{if(pendingFile){const file=pendingFile;navigate(()=>void uploadRegular(file,true));}}}>{ft('retryUpload')}</button></div>}
    {notice&&<p role="status" className={styles.status}>{t(notice)}</p>}
    {client&&ready&&<WorkspaceDeletion accountId={accountId} client={client} library={libraryRef.current??undefined} target={deleteTarget} assertCurrent={assertCurrent} onClose={()=>setDeleteTarget(null)} onAccepted={selected=>{setOpened(null);setBoard(null);if(selected.file)void loadProject(selected.project);else{setProject(null);setListing(null);setLibraryListing(null);setRefreshIndex(n=>n+1);}}}/>}
    {createTeam&&<CreateTeamDialog accountId={accountId} api={teamApi} onClose={()=>leave(()=>{setCreateTeam(false);createTrigger.current?.focus();})} onCreated={id=>{setCreateTeam(false);setTeamId(id);setRefreshIndex(n=>n+1);}}/>}
    {covered&&<div className={styles.empty} role="status">{t('checkingAccess')}</div>}
    {!ready?<div className={styles.empty} role="status">{loading?t('loading'):t('notEnabled')}</div>:<div className={project&&tab!=='tools'?styles.layout:styles.homeLayout} hidden={covered} inert={covered} style={covered?{display:'none'}:undefined}>
      {project&&tab!=='tools'&&<aside className={styles.sidebar} aria-label={t('projects')}>
        <button type="button" onClick={goHome} disabled={loading}><ArrowLeft size={17}/>{t('backToProjects')}</button><h2>{project.title}</h2>
        <button type="button" disabled={loading} aria-current={!opened&&!board&&!folder} onClick={()=>navigate(()=>void loadProject(project))}><Layers3 size={18}/>{t('projectOverview')}</button>
        <div className={styles.sectionLabel}>{t('projectFolders')}</div>{folder&&<button type="button" disabled={loading} onClick={()=>navigate(()=>void loadProject(project))}>{t('folderRoot')}</button>}
        {visibleFolders.map(item=><button type="button" key={item.id} disabled={loading} onClick={()=>navigate(()=>void loadProject(project,item))}><Folder size={16}/>{folderLabel(item)}</button>)}
        <div className={styles.sectionLabel}>{t('files')}</div>{files.map(file=><button type="button" className={styles.file} key={file.id} aria-current={file.id===opened?.file?.id} disabled={loading} onClick={()=>navigate(()=>void openFile(file))}><Clapperboard size={16}/><span>{file.title}<small>{t('version',{number:file.revision})}</small></span></button>)}
        {libraryListing?.files.map(file=><button type="button" className={styles.file} key={file.id} aria-current={file.id===board?.open?.file.id} disabled={loading} onClick={()=>navigate(()=>void openLibrary(file))}><ImagePlus size={16}/><span>{file.title}<small>{t('version',{number:file.revision})}</small></span></button>)}
        {(listing?.nextCursor||libraryListing?.nextCursor)&&<button type="button" disabled={loading} onClick={()=>void(listing?.nextCursor?moreFiles():moreLibrary())}>{t('moreFiles')}</button>}
      </aside>}
      <div className={styles.main}>
        {loading&&<p className={styles.status} role="status">{t('loading')}</p>}
        {tab==='tools'?<div className={styles.dashboard}><h1>{t('tools')}</h1><p className={styles.hint}>{t('chooseProject')}</p><WorkspaceToolCards disabled={loading} onOpen={()=>navigate(()=>{setTab('mine');setProject(null);})}/></div>
        :!project?tab==='team'&&!teamId?<WorkspaceTeamDashboard teams={teams} busy={loading} onOpen={id=>navigate(()=>setTeamId(id))} onCreate={()=>navigate(()=>setCreateTeam(true))}/>:<WorkspaceProjectDashboard projects={projects} scope={tab} team={teams.find(team=>team.id===teamId)} busy={loading||creating} onOpen={selected=>navigate(()=>void loadProject(selected))} onCreate={makeProject} onBack={()=>navigate(()=>setTeamId(''))}/>
        :<>
          <div className={styles.projectBar}><button type="button" className={styles.breadcrumb} disabled={loading} onClick={()=>navigate(()=>void loadProject(project))}><Folder size={17}/>{project.title}</button>{folder&&<span>{folder.name}</span>}<details className={styles.projectActions}><summary aria-label={ft('actions',{name:project.title})}><MoreHorizontal size={20}/></summary><div>
            <button disabled={loading} onClick={()=>navigate(()=>void loadProject(project,folder??undefined))}><RefreshCw size={16}/>{t('refresh')}</button>
            {project.canEdit&&<button disabled={loading} onClick={()=>navigate(()=>upload.current?.click())}><FileUp size={16}/>{t('import')}</button>}
            {(opened?.file?.canDelete||board?.open?.file.canDelete)&&<button className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project,file:board?.open?.file??opened!.file!}))}><Trash2 size={16}/>{ft('deletePermanently')}</button>}
            {project.scope==='mine'&&<button className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project}))}><Trash2 size={16}/>{t('deleteProject')}</button>}
          </div></details></div>
          {board&&libraryRef.current?<WorkspaceMoodboardEditor key={board.key} initial={board.document} saved={!!board.open} revision={board.open?.file.revision} canEdit={board.open?.file.canEdit??project.canEdit} documentReplacement={loading} assertCurrent={assertCurrent} onSave={saveBoard} onReload={board.reloadFile||board.open?()=>navigate(()=>void openLibrary(board.reloadFile??board.open!.file,true)):undefined} imageSource={id=>libraryRef.current!.imageSource(board.project,id)} onUpload={(file,resume)=>libraryRef.current!.uploadImage(board.project,board.folder,file,{resume})}/>
          :opened?<><div className={styles.toolstrip}><button disabled={loading||!project.canEdit} onClick={()=>tool('plans')}><Plus size={17}/>{t('newPlan')}</button><button disabled={loading||!project.canEdit} onClick={()=>tool('shotmaker')}><Clapperboard size={17}/>{t('newShotmaker')}</button><button disabled={loading||!project.canEdit} onClick={()=>tool('moodboard')}><ImagePlus size={17}/>{t('newMoodboard')}</button></div><WorkspaceEditor key={opened.key} initial={opened.initial} source={opened.source} saved={!!opened.file} revision={opened.file?.revision} canEdit={opened.file?.canEdit??opened.project.canEdit} documentReplacement={loading} assertCurrent={assertCurrent} onSave={save} ShotmakerEditor={WorkspaceShotmakerEditor} onReload={opened.file?()=>navigate(()=>void openFile(opened.file!,true)):undefined}/></>
          :<div className={styles.dashboard}><header className={styles.dashboardHeading}><div><span className={styles.eyebrow}>{t('projectOverview')}</span><h1>{folder?folder.name:project.title}</h1></div><button disabled={loading||!project.canEdit} className={styles.primary} onClick={()=>tool('moodboard')}><ImagePlus size={18}/>{t('newMoodboard')}</button></header>
            {!folder&&<WorkspaceToolCards disabled={loading||!project.canEdit} onOpen={tool}/>}
            {project.canEdit&&folder&&!folder.tool&&<div className={styles.toolstrip}><button type="button" disabled={loading} onClick={()=>fileUpload.current?.click()}><FileUp size={18}/>{ft('upload')}</button><span className={styles.hint}>{ft('uploadHint')}</span></div>}{project.canEdit&&<div className={styles.projectUtilities}><WorkspaceFolderForm key={`${project.id}:${folder?.id??'root'}`} projectId={project.id} parentId={folder?.id??null} busy={loading} onCreate={addFolder}/><details className={styles.createPanel}><summary><Layers3 size={18}/>{t('projectTemplate')}</summary><p className={styles.hint}>{t('templateHelp')}</p><label>{t('projectTemplate')}<select aria-label={t('projectTemplate')} value={template} onChange={event=>setTemplate(event.target.value as WorkspaceBrowserTemplate)} disabled={loading}>{(['film','commercial','education'] as const).map(id=><option key={id} value={id}>{t(`template${id[0].toUpperCase()+id.slice(1)}`)}</option>)}</select></label><button disabled={loading} onClick={()=>void applyTemplate()}>{t('applyTemplate')}</button></details></div>}
            {folder?.tool&&!['plans','shotmaker'].includes(folder.tool)&&<p className={styles.hint}>{t('nativeFolderHint')}{project.scope==='team'&&project.teamId&&<> <Link className={styles.quietLink} href={`/work/teams?team=${encodeURIComponent(project.teamId)}&view=files`}>{t('manageTeams')}</Link></>}</p>}
            <WorkspaceContents onDelete={file=>navigate(()=>setDeleteTarget({project,file}))} showEmpty={!!folder&&(!folder.tool||['plans','shotmaker'].includes(folder.tool))} folders={visibleFolders} nativeFiles={files} libraryFiles={libraryListing?.files??[]} busy={loading} onFolder={selected=>navigate(()=>void loadProject(project,selected))} onNative={file=>navigate(()=>void openFile(file))} onLibrary={file=>navigate(()=>void openLibrary(file))} folderName={folderLabel}/>
            {(listing?.nextCursor||libraryListing?.nextCursor)&&<button disabled={loading} onClick={()=>void(listing?.nextCursor?moreFiles():moreLibrary())}>{t('moreFiles')}</button>}
          </div>}
        </>}
        <input ref={fileUpload} className={styles.import} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.docx,.xlsx" aria-label={ft('upload')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void uploadRegular(file);}}/>
        <input ref={upload} className={styles.import} type="file" accept=".cgplan,.cgshot" aria-label={t('import')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void importFile(file);}}/>
      </div>
    </div>}
  </section>;
}
