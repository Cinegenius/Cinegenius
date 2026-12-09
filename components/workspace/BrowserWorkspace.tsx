"use client";

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {Clapperboard,FileUp,Folder,FolderPlus,Layers3,LockKeyhole,Plus,RefreshCw,Trash2,Users} from 'lucide-react';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {createWorkspaceBrowserClient} from '@/lib/workspace-browser-client';
import type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFolder,WorkspaceBrowserFile,WorkspaceBrowserListing,WorkspaceBrowserOpen,WorkspaceBrowserTool} from '@/lib/workspace-browser-types';
import {createWorkspaceFloor,decodeWorkspaceDocument,WORKSPACE_DOCUMENT_LIMIT,WorkspaceEditError,type WorkspaceEnvelope,type WorkspaceFormat,type WorkspaceSource} from '@/lib/browser-workspace-document';
import WorkspaceEditor from './WorkspaceEditor';
import WorkspaceDeletion,{type WorkspaceDeleteTarget} from './WorkspaceDeletion';
import WorkspaceShotmakerEditor from './WorkspaceShotmakerEditor';
import {createWorkspaceShotmaker,addSetup,deleteSetup} from '@/lib/browser-workspace-shotmaker';
import styles from './Workspace.module.css';

type Team={id:string;name:string};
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
  const t=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles'),{userId,sessionId:activeSession}=useAuth(),{leave}=useFormNavigation();
  const alive=useRef(true),owner=useRef({userId,sessionId:activeSession}),epoch=useRef(0),clientRef=useRef<WorkspaceBrowserClient|null>(null);
  useLayoutEffect(()=>{owner.current={userId,sessionId:activeSession};},[userId,activeSession]);
  const assertCurrent=useCallback(()=>{if(!alive.current||owner.current.userId!==accountId||owner.current.sessionId!==sessionId)throw Object.assign(new Error('accountChanged'),{status:403});},[accountId,sessionId]);
  const [client,setClient]=useState<WorkspaceBrowserClient|null>(null),[ready,setReady]=useState(false),[covered,setCovered]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [tab,setTab]=useState<'mine'|'team'|'tools'>('mine'),[teams,setTeams]=useState<Team[]>([]),[teamId,setTeamId]=useState(''),[projects,setProjects]=useState<WorkspaceBrowserProject[]>([]),[project,setProject]=useState<WorkspaceBrowserProject|null>(null),[listing,setListing]=useState<WorkspaceBrowserListing|null>(null),[folder,setFolder]=useState<WorkspaceBrowserFolder|null>(null),[opened,setOpened]=useState<Opened|null>(null),[projectTitle,setProjectTitle]=useState(''),[creating,setCreating]=useState(false);
  const openedRef=useRef(opened),upload=useRef<HTMLInputElement>(null),writing=useRef(false);
  const [refreshIndex,setRefreshIndex]=useState(0);
  const [deleteTarget,setDeleteTarget]=useState<WorkspaceDeleteTarget|null>(null);
  const [accessAttempt,setAccessAttempt]=useState(0),[pendingImport,setPendingImport]=useState<File|null>(null),[notice,setNotice]=useState('');
  function invalidateReads(){epoch.current++;}
  useLayoutEffect(()=>{openedRef.current=opened;},[opened]);
  const report=useCallback((cause:unknown)=>{
    const status=(cause as {status?:number})?.status;
    const key=cause instanceof WorkspaceEditError&&cause.reason==='unsupported'?'unsupported':cause instanceof WorkspaceEditError&&cause.reason==='limit'?'tooLarge':status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed';setError(key);
    if([401,403,404].includes(status??0)){clientRef.current?.dispose();setClient(null);setReady(false);setOpened(null);setListing(null);setProjects([]);setProject(null);setFolder(null);setPendingImport(null);}
  },[]);

  useEffect(()=>{
    alive.current=true;const controller=new AbortController(),api=createWorkspaceBrowserClient({accountId,assertCurrent,signal:controller.signal});clientRef.current=api;
    const start=async()=>{
      try {
        await api.access();assertCurrent();
        setClient(api);setReady(true);setCovered(false);setLoading(false);
      } catch(cause){if(!controller.signal.aborted&&alive.current){report(cause);setLoading(false);}}
    };void start();
    const visibility=()=>{
      if(document.visibilityState==='hidden'){setCovered(true);return;}
      setCovered(true);void api.access().then(async()=>{assertCurrent();const selected=openedRef.current;if(selected?.receipt)await api.assertReceiptCurrent(selected.receipt.receipt);else if(selected)await api.listFiles(selected.project,{folderId:selected.folder.id});assertCurrent();setCovered(false);}).catch(cause=>{if(alive.current){if((cause as {status?:number})?.status===409)setCovered(false);report(cause);}});
    };
    document.addEventListener('visibilitychange',visibility);
    return()=>{alive.current=false;invalidateReads();controller.abort();api.dispose();document.removeEventListener('visibilitychange',visibility);};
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
          const available=value.teams.filter((team:{id?:unknown;name?:unknown;status?:unknown})=>typeof team.id==='string'&&typeof team.name==='string'&&team.status==='active');
          if(request!==epoch.current)return;setTeams(available);
          if(!teamId||!available.some((team:Team)=>team.id===teamId)){setTeamId(available[0]?.id??'');return;}
        }
        const result=await client.listProjects(tab,tab==='team'?teamId:undefined);assertCurrent();
        if(request!==epoch.current)return;setProjects(result);
      }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
      finally{if(request===epoch.current&&alive.current)setLoading(false);}
    };queueMicrotask(()=>{if(request!==epoch.current)return;setLoading(true);setError('');setProjects([]);setProject(null);setListing(null);setFolder(null);setOpened(null);void load();});
    return()=>{invalidateReads();};
  },[client,ready,tab,teamId,accountId,assertCurrent,report,refreshIndex]);

  const navigate=(action:()=>void)=>{if(!writing.current)leave(()=>{setPendingImport(null);setDeleteTarget(null);setNotice('');action();},{withinSurface:true});};
  async function loadProject(selected:WorkspaceBrowserProject,selectedFolder?:WorkspaceBrowserFolder) {
    if(!client)return;const request=++epoch.current;setLoading(true);setError('');setOpened(null);
    try{const result=await client.listFiles(selected,selectedFolder?{folderId:selectedFolder.id}:undefined);assertCurrent();if(request!==epoch.current)return;setProject(result.project);setListing(result);setFolder(selectedFolder??null);}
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
      setOpened({key:crypto.randomUUID(),source,initial:source.envelope,file:result.file,receipt:result,project,folder:destination});
    }catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function makeProject() {
    if(!client||writing.current||creating||!projectTitle.trim()||tab==='tools'||tab==='team'&&!teamId)return;writing.current=true;const request=++epoch.current;setCreating(true);setLoading(true);setError('');
    try{const result=await client.createProject({scope:tab,teamId:tab==='team'?teamId:undefined,title:projectTitle.trim()});assertCurrent();if(request!==epoch.current)return;setProjects(old=>[...old,result]);setProjectTitle('');await loadProject(result);}
    catch(cause){if(alive.current)report(cause);}finally{writing.current=false;if(alive.current){setCreating(false);setLoading(false);}}
  }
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
      setOpened({key:crypto.randomUUID(),source:null,initial,file:null,receipt:null,project,folder:target});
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
      setOpened({key:crypto.randomUUID(),source,initial:source.envelope,file:result.file,receipt:result,project,folder:target});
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
  const files=listing?.files??[],visibleFolders=useMemo(()=>listing?.folders.filter(item=>item.parentId===(folder?.id??null)&&(item.tool==='plans'||item.tool==='shotmaker'))??[],[listing,folder]);
  if(userId!==accountId||activeSession!==sessionId)return null;
  return <section className={styles.workspace} aria-label={t('workspace')}>
    <header className={styles.topbar}><div className={styles.brand}><Layers3 size={24}/><span>{t('brand')}</span></div><nav className={styles.tabs} aria-label={t('workspace')}>
      {(['mine','team','tools'] as const).map(name=><button key={name} type="button" aria-pressed={tab===name} disabled={!ready||loading} onClick={()=>navigate(()=>{setTab(name);setOpened(null);})}>{t(name)}</button>)}
    </nav><span className={styles.privateLabel}>{tab==='team'?<Users size={15}/>:<LockKeyhole size={15}/>} {t(tab==='team'?'teamOnly':'privateOnly')}</span></header>
    {error&&<div className={styles.error} role="alert">{t(error)} <button type="button" disabled={loading} onClick={()=>navigate(()=>{if(!ready){setLoading(true);setError('');setAccessAttempt(n=>n+1);}else if(project)void loadProject(project);else setRefreshIndex(n=>n+1);})}>{t('refresh')}</button></div>}
    {pendingImport&&<div className={styles.error} role="alert">{ft('uploadNotConfirmed')} <button type="button" disabled={loading} onClick={()=>void importFile(pendingImport,true)}>{ft('retryUpload')}</button></div>}
    {notice&&<p role="status" className={styles.status}>{t(notice)}</p>}
    {client&&ready&&<WorkspaceDeletion accountId={accountId} client={client} target={deleteTarget} assertCurrent={assertCurrent} onClose={()=>setDeleteTarget(null)} onAccepted={selected=>{setOpened(null);if(selected.file)void loadProject(selected.project);else{setProject(null);setListing(null);setRefreshIndex(n=>n+1);}}}/>}
    {covered&&<div className={styles.empty} role="status">{t('checkingAccess')}</div>}
    {!ready?<div className={styles.empty} role="status">{loading?t('loading'):t('notEnabled')}</div>:<div className={styles.layout} hidden={covered} inert={covered} style={covered?{display:'none'}:undefined}>
      <aside className={styles.sidebar} aria-label={t('projects')}>
        <h2>{t('projects')}</h2>
        {tab==='team'&&<><label>{t('selectTeam')}<select aria-label={t('selectTeam')} value={teamId} disabled={loading} onChange={event=>navigate(()=>setTeamId(event.target.value))}><option value="">{t('selectTeam')}</option>{teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label><Link href="/work/teams">{t('manageTeams')}</Link></>}
        {tab!=='tools'&&<><form onSubmit={event=>{event.preventDefault();navigate(()=>void makeProject());}}><label><span>{t('projectName')}</span><input value={projectTitle} onChange={event=>setProjectTitle(event.target.value)} maxLength={160} disabled={creating||loading} placeholder={t('projectName')}/></label><button type="submit" disabled={loading||creating||!projectTitle.trim()||tab==='team'&&!teamId}><FolderPlus size={17}/>{t('newProject')}</button></form>
          <div className={styles.sectionLabel}>{t('projects')}</div>{projects.map(item=><button type="button" key={item.id} aria-current={item.id===project?.id} disabled={loading} onClick={()=>navigate(()=>void loadProject(item))}><Folder size={17}/>{item.title}</button>)}</>}
        {project&&tab!=='tools'&&<><div className={styles.sectionLabel}>{t('files')}</div>{folder&&<button type="button" onClick={()=>navigate(()=>void loadProject(project))}>{t('allFiles')}</button>}{visibleFolders.map(item=><button type="button" key={item.id} disabled={loading} onClick={()=>navigate(()=>void loadProject(project,item))}><Folder size={16}/>{item.usesToolLabel?t(item.tool==='plans'?'floorplans':item.tool==='shotmaker'?'shotmaker':'files'):item.name}</button>)}{files.map(file=><button type="button" className={styles.file} key={file.id} aria-current={file.id===opened?.file?.id} disabled={loading} onClick={()=>navigate(()=>void openFile(file))}><Clapperboard size={16}/><span>{file.title}<small>{t('version',{number:file.revision})}</small></span></button>)}{listing?.nextCursor&&<button type="button" disabled={loading} onClick={()=>void moreFiles()}>{t('moreFiles')}</button>}</>}
      </aside>
      <div className={styles.main}>
        {project&&tab!=='tools'&&<div className={styles.toolstrip}>{project.scope==='mine'&&<button type="button" className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project}))}><Trash2 size={17}/>{t('deleteProject')}</button>}{opened?.file?.canDelete&&<button type="button" className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project,file:opened.file!}))}><Trash2 size={17}/>{ft('deletePermanently')}</button>}</div>}
        {project&&opened&&tab!=='tools'&&<div className={styles.toolstrip}><button type="button" disabled={loading||!project.canEdit} onClick={()=>navigate(()=>void createDocument('plans'))}><Plus size={17}/>{t('newPlan')}</button><button type="button" disabled={loading||!project.canEdit} onClick={()=>navigate(()=>void createDocument('shotmaker'))}><Clapperboard size={17}/>{t('newShotmaker')}</button><button type="button" disabled={loading||!project.canEdit} onClick={()=>navigate(()=>upload.current?.click())}><FileUp size={17}/>{t('import')}</button></div>}
        {loading&&<p className={styles.status} role="status">{t('loading')}</p>}
        {tab==='tools'?<div className={styles.empty}><Layers3 size={38}/><h1>{t('tools')}</h1><p>{t('toolsHint')}</p><div><button type="button" onClick={()=>navigate(()=>setTab('mine'))}>{t('floorplans')}</button><button type="button" onClick={()=>navigate(()=>setTab('mine'))}>{t('shotmaker')}</button></div></div>:opened?<WorkspaceEditor key={opened.key} initial={opened.initial} source={opened.source} saved={!!opened.file} revision={opened.file?.revision} canEdit={opened.file?.canEdit??opened.project.canEdit} documentReplacement={loading} assertCurrent={assertCurrent} onSave={save} ShotmakerEditor={WorkspaceShotmakerEditor} onReload={opened.file?()=>navigate(()=>void openFile(opened.file!,true)):undefined}/>:<div className={styles.empty}><Folder size={38}/><h1>{project?project.title:t('welcome')}</h1><p>{project?t('projectHint'):t(tab==='team'?'teamHint':'welcomeHint')}</p>{project&&<div><button type="button" className={styles.primary} disabled={loading||!project.canEdit} onClick={()=>navigate(()=>void createDocument('plans'))}><Plus size={18}/>{t('newPlan')}</button><button type="button" disabled={loading||!project.canEdit} onClick={()=>navigate(()=>void createDocument('shotmaker'))}><Clapperboard size={18}/>{t('newShotmaker')}</button><button type="button" disabled={loading||!project.canEdit} onClick={()=>navigate(()=>upload.current?.click())}><FileUp size={18}/>{t('import')}</button><button type="button" onClick={()=>void loadProject(project)} aria-label={t('refresh')}><RefreshCw size={17}/></button></div>}</div>}
        <input ref={upload} className={styles.import} type="file" accept=".cgplan,.cgshot" aria-label={t('import')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void importFile(file);}}/>
      </div>
    </div>}
  </section>;
}
