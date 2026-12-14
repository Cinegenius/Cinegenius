"use client";

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {useSearchParams,useRouter} from 'next/navigation';
import {readWorkspaceRoute,workspaceRouteHref,workspaceVisibleFolders,workspaceLogicalRootId,workspaceFolderParentId,workspaceFolderTrail,isWorkspaceCollection,type WorkspaceRoute} from '@/lib/workspace-browser-view';
import {loadWorkspaceIndex} from '@/lib/workspace-browser-index';
import {nativeWorkBrowserContainer,type WorkNativeDestination} from '@/lib/native-work-browser-container';
import {useNativeWorkBrowserContainer} from '@/lib/use-native-work-browser-container';
import {loadWorkspaceSelection} from '@/lib/workspace-browser-selection';
import {createWorkspaceProjectClient} from '@/lib/workspace-project-client';
import type {WorkspaceProjectClient,WorkspaceProjectInvitation} from '@/lib/workspace-project-types';
import {createWorkspacePlanningClient} from '@/lib/workspace-planning-client';
import type {WorkspacePlanningClient} from '@/lib/workspace-planning-types';
import WorkspacePlanning from './WorkspacePlanning';
import WorkspaceMyTasks from './WorkspaceMyTasks';
import WorkspaceProjectSources from './WorkspaceProjectSources';
import WorkspaceProjectMembers from './WorkspaceProjectMembers';
import WorkspaceProjectInvitations from './WorkspaceProjectInvitations';
import CreateTeamDialog from '@/components/work/CreateTeamDialog';
import type {TeamWrite} from '@/lib/work-team-create';
import {createWorkspaceBrowserLibraryClient} from '@/lib/workspace-browser-library-client';
import {WORKSPACE_BROWSER_TEMPLATES} from '@/lib/workspace-browser-library-types';
import Link from './WorkspaceLink';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryListing,WorkspaceLibraryFolder,WorkspaceLibraryFile,WorkspaceMoodboardOpen,WorkspaceBrowserTemplate} from '@/lib/workspace-browser-library-types';
import {teamFileName,teamFileType,TEAM_FILE_MAX_BYTES} from '@/lib/work-team-files';
import {createWorkspaceMoodboard,encodeWorkspaceMoodboard,type WorkspaceMoodboard} from '@/lib/browser-workspace-moodboard';
import {loadWorkspaceBoardExport} from '@/lib/workspace-moodboard-export';
import {loadWorkspaceBoardReferences} from '@/lib/workspace-moodboard-sources';
import WorkspaceMoodboardEditor from './WorkspaceMoodboardEditor';
import {WorkspaceProjectDashboard,WorkspaceTeamDashboard,WorkspaceContents,WorkspaceFolderForm,folderLabelKeys,type WorkspaceTeam} from './WorkspaceDashboard';
import {WorkspaceToolCards,WorkspaceProjectAdd} from './WorkspaceToolNavigation';
import {FileUp,Folder,Layers3,LockKeyhole,Plus,RefreshCw,Trash2,ArrowLeft,MoreHorizontal} from 'lucide-react';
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
  const params=useSearchParams(),router=useRouter(),t=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles'),wt=useTranslations('WorkTeams'),{userId,sessionId:activeSession}=useAuth(),{leave}=useFormNavigation();
  const routeKey=params.toString(),route=useMemo(()=>readWorkspaceRoute(new URLSearchParams(routeKey)),[routeKey]),tab=route.view,teamId=route.teamId??'';
  const skipRoute=useRef<string|null>(null),indexEpoch=useRef(0);
  const [planningClient,setPlanningClient]=useState<WorkspacePlanningClient|null>(null);
  const [indexReady,setIndexReady]=useState(false),[projectClient,setProjectClient]=useState<WorkspaceProjectClient|null>(null),[invitations,setInvitations]=useState<WorkspaceProjectInvitation[]>([]);
  const alive=useRef(true),owner=useRef({userId,sessionId:activeSession}),epoch=useRef(0),clientRef=useRef<WorkspaceBrowserClient|null>(null),libraryRef=useRef<WorkspaceBrowserLibraryClient|null>(null);
  useLayoutEffect(()=>{owner.current={userId,sessionId:activeSession};},[userId,activeSession]);
  const assertCurrent=useCallback(()=>{if(!alive.current||owner.current.userId!==accountId||owner.current.sessionId!==sessionId)throw Object.assign(new Error('accountChanged'),{status:403});},[accountId,sessionId]);
  const [client,setClient]=useState<WorkspaceBrowserClient|null>(null),[ready,setReady]=useState(false),[covered,setCovered]=useState(false),[error,setErrorKey]=useState(''),[loading,setLoading]=useState(true);
  const [teams,setTeams]=useState<Team[]>([]),[projects,setProjects]=useState<WorkspaceBrowserProject[]>([]),[project,setProject]=useState<WorkspaceBrowserProject|null>(null),[listing,setListing]=useState<WorkspaceBrowserListing|null>(null),[folder,setFolder]=useState<WorkspaceBrowserFolder|null>(null),[opened,setOpened]=useState<Opened|null>(null),[creating,setCreating]=useState(false);
  const [libraryListing,setLibraryListing]=useState<WorkspaceLibraryListing|null>(null),[board,setBoard]=useState<BoardOpened|null>(null),[createTeam,setCreateTeam]=useState(false),[template,setTemplate]=useState<WorkspaceBrowserTemplate>('film');
  const resumeEpoch=useRef(0),resumeCheck=useRef<{route:string;check:()=>Promise<void>}|null>(null);
  const [,setResumeReaderVersion]=useState(0),routeRef=useRef(routeKey);useLayoutEffect(()=>{routeRef.current=routeKey;},[routeKey]);
  const selectedRef=useRef({project,folder});useLayoutEffect(()=>{selectedRef.current={project,folder};},[project,folder]);
  const registerResumeCheck=useCallback((check:()=>Promise<void>)=>{const reader={route:routeKey,check};resumeCheck.current=reader;setResumeReaderVersion(n=>n+1);return()=>{if(resumeCheck.current===reader){resumeCheck.current=null;}};},[routeKey]);
  const boardRef=useRef(board);useLayoutEffect(()=>{boardRef.current=board;},[board]);
  const createTrigger=useRef<HTMLButtonElement>(null);
  const openedRef=useRef(opened),upload=useRef<HTMLInputElement>(null),writing=useRef(false);
  const [refreshIndex,setRefreshIndex]=useState(0);
  const [pendingFile,setPendingFile]=useState<File|null>(null);const fileUpload=useRef<HTMLInputElement>(null);
  const uploadAtRoot=useRef(false);
  const fileTargets=useRef(new WeakMap<File,WorkspaceLibraryFolder>());
  const [deleteTarget,setDeleteTarget]=useState<WorkspaceDeleteTarget|null>(null);
  const [accessAttempt,setAccessAttempt]=useState(0),[pendingImport,setPendingImport]=useState<File|null>(null),[notice,setNotice]=useState('');
  function invalidateReads(){epoch.current++;}
  useLayoutEffect(()=>{openedRef.current=opened;},[opened]);
  const report=useCallback((cause:unknown)=>{
    const status=(cause as {status?:number})?.status;
    const key=cause instanceof WorkspaceEditError&&cause.reason==='unsupported'?'unsupported':cause instanceof WorkspaceEditError&&cause.reason==='limit'?'tooLarge':status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed';setErrorKey(key);
    if([401,403,404].includes(status??0)){clientRef.current?.dispose();setClient(null);setReady(false);setOpened(null);setBoard(null);setLibraryListing(null);libraryRef.current?.dispose();setListing(null);setProjects([]);setProject(null);setFolder(null);setPendingImport(null);setIndexReady(false);setInvitations([]);}
  },[]);

  useEffect(()=>{
    alive.current=true;const resumeState=resumeEpoch;const controller=new AbortController(),api=createWorkspaceBrowserClient({accountId,assertCurrent,signal:controller.signal});clientRef.current=api;const library=createWorkspaceBrowserLibraryClient({accountId,assertCurrent,signal:controller.signal});libraryRef.current=library;const collaboration=createWorkspaceProjectClient({accountId,assertCurrent,signal:controller.signal});const planning=createWorkspacePlanningClient({accountId,assertCurrent,signal:controller.signal});
    const start=async()=>{
      try {
        await api.access();assertCurrent();
        setClient(api);setProjectClient(collaboration);setPlanningClient(planning);setReady(true);setCovered(false);setLoading(false);
      } catch(cause){if(!controller.signal.aborted&&alive.current){report(cause);setLoading(false);}}
    };void start();
    const visibility=()=>{
      // The dedicated native reader supplies monotonically bound cover/resume requests.
      if(nativeWorkBrowserContainer())return;
      const attempt=++resumeState.current;setCovered(true);
      if(document.visibilityState==='hidden')return;
      const selectedProject=selectedRef.current,selected=openedRef.current,selectedBoard=boardRef.current,check=resumeCheck.current?.check;
      const current=()=>{assertCurrent();if(attempt!==resumeState.current||document.visibilityState==='hidden'||selectedRef.current.project?.id!==selectedProject.project?.id)throw Object.assign(new Error('Resume replaced'),{staleResume:true});};
      void (async()=>{
        await api.access();current();
        if(!selectedProject.project){setRefreshIndex(n=>n+1);return;}
        // Account access alone cannot re-authorize a private project or its sources.
        const options=selectedProject.folder?{folderId:selectedProject.folder.id}:undefined;
        const [files,materials]=await Promise.all([api.listFiles(selectedProject.project,options),library.list(selectedProject.project,options)]);current();
        if(check)await check();current();
        setProject(files.project);setListing(files);setLibraryListing(materials);
        try{
          if(selected?.receipt)await api.assertReceiptCurrent(selected.receipt.receipt);
          if(selectedBoard?.open)await library.assertReceiptCurrent(selectedBoard.open.receipt);
        }catch(cause){if((cause as {status?:number})?.status!==409)throw cause;current();report(cause);}
        current();setCovered(false);
      })().catch(cause=>{if(alive.current&&attempt===resumeState.current&&!(cause as {staleResume?:boolean}).staleResume)report(cause);});
    };
    document.addEventListener('visibilitychange',visibility);
    return()=>{alive.current=false;resumeState.current++;invalidateReads();controller.abort();api.dispose();library.dispose();collaboration.dispose();planning.dispose();document.removeEventListener('visibilitychange',visibility);};
  },[accountId,assertCurrent,report,accessAttempt]);

  useEffect(()=>{
    if(!client||!projectClient||!ready)return;
    const state=indexEpoch,request=++state.current;queueMicrotask(()=>{if(request===state.current){setIndexReady(false);setLoading(true);}});
    void (async()=>{
      const result=await loadWorkspaceIndex(accountId,client,projectClient,assertCurrent);
      if(request!==state.current)return;
      setTeams(result.teams);setProjects(result.projects);setInvitations(result.invitations);setIndexReady(true);setErrorKey('');
    })().catch(cause=>{if(request===state.current&&alive.current){setProjects([]);setTeams([]);report(cause);setLoading(false);}});
    return()=>{state.current++;};
  },[client,projectClient,ready,accountId,assertCurrent,report,refreshIndex]);

  useEffect(()=>{
    if(!client||!indexReady||!libraryRef.current)return;
    const library=libraryRef.current;
    const href=workspaceRouteHref(route);
    if(skipRoute.current===href){skipRoute.current=null;return;}
    const state=epoch,request=++state.current;
    queueMicrotask(()=>{
    if(request!==state.current)return;
    setOpened(null);setBoard(null);setProject(null);setListing(null);setLibraryListing(null);setFolder(null);setErrorKey('');setLoading(true);
    if(route.invalid){setErrorKey('invalidSelection');setLoading(false);setCovered(false);return;}
    if(!route.projectId){setLoading(false);setCovered(false);return;}
    const selected=projects.find(item=>item.id.toLowerCase()===route.projectId);
    if(!selected){setErrorKey('permissionLost');setLoading(false);setCovered(false);return;}
    void loadWorkspaceSelection(client,library,selected,route,assertCurrent).then(result=>{
      assertCurrent();if(request!==state.current)return;
      setProject(result.project);setListing(result.listing);setLibraryListing(result.materials);setFolder(result.folder);setCovered(false);
      if(result.nativeOpened){const source=decodeWorkspaceDocument(result.nativeOpened.bytes,formats);setOpened({key:crypto.randomUUID(),source,initial:source.envelope,file:result.nativeOpened.file,receipt:result.nativeOpened,project:result.project,folder:result.destination!});}
      if(result.boardOpened)setBoard({key:crypto.randomUUID(),document:result.boardOpened.document,open:result.boardOpened,project:result.project,folder:result.destination!});
    }).catch(cause=>{if(request===state.current&&alive.current)report(cause);}).finally(()=>{if(request===state.current&&alive.current)setLoading(false);});
    });
    return()=>{state.current++;};
  },[client,indexReady,projects,route,assertCurrent,formats,report]);

  const needsResumeReader=!!board||!!project&&!opened&&(
    !isWorkspaceCollection(project)&&['crew','locations','equipment','tasks','calendar'].includes(route.section)||project.scope==='project'&&route.section==='members');
  const nativeReader=useNativeWorkBrowserContainer({accountId,sessionId,assertCurrent,
    retry:()=>{if(!ready){setErrorKey('');setLoading(true);setAccessAttempt(n=>n+1);}else if(!indexReady){setErrorKey('');setLoading(true);setRefreshIndex(n=>n+1);}},
    canCheck:ready&&indexReady&&!loading&&!writing.current&&!route.invalid&&(!route.projectId||project?.id.toLowerCase()===route.projectId)&&(!needsResumeReader||resumeCheck.current?.route===routeKey),
    failed:!loading&&['loadFailed','permissionLost','invalidSelection','notEnabled'].includes(error),
    check:async bindingCurrent=>{
      const api=clientRef.current,library=libraryRef.current,selected=selectedRef.current,openedBefore=openedRef.current,boardBefore=boardRef.current,reader=resumeCheck.current,selection=routeRef.current;
      const current=()=>{bindingCurrent();assertCurrent();if(routeRef.current!==selection||selectedRef.current.project?.id!==selected.project?.id||selectedRef.current.folder?.id!==selected.folder?.id||openedRef.current?.key!==openedBefore?.key||boardRef.current?.key!==boardBefore?.key)throw new Error('Work selection changed');};
      if(!api||!library||!projectClient)throw new Error('Work not loaded');
      await api.access();current();
      if(!selected.project){
        const result=await loadWorkspaceIndex(accountId,api,projectClient,current);current();
        setTeams(result.teams);setProjects(result.projects);setInvitations(result.invitations);setIndexReady(true);setErrorKey('');return;
      }
      const options=selected.folder?{folderId:selected.folder.id}:undefined;
      const [files,materials]=await Promise.all([api.listFiles(selected.project,options),library.list(selected.project,options)]);current();
      if(needsResumeReader){if(!reader||reader.route!==selection)throw new Error('Work section not loaded');await reader.check();current();}
      try{
        if(openedBefore?.receipt)await api.assertReceiptCurrent(openedBefore.receipt.receipt);
        if(boardBefore?.open)await library.assertReceiptCurrent(boardBefore.open.receipt);
      }catch(cause){current();if((cause as {status?:number}).status!==409)throw cause;setErrorKey('conflict');}
      current();setProject(files.project);setListing(files);setLibraryListing(materials);
    },
  });
  const contentCovered=covered||nativeReader.covered;

  const navigate=(action:()=>void)=>{if(!writing.current)leave(()=>{setPendingImport(null);setPendingFile(null);setDeleteTarget(null);setNotice('');action();},{withinSurface:true});};
  const selectRoute=(patch:Partial<WorkspaceRoute>,replace=false)=>navigate(()=>{const next={...route,...patch};if(replace)router.replace(workspaceRouteHref(next),{scroll:false});else router.push(workspaceRouteHref(next),{scroll:false});});
  const selectProject=(selected:WorkspaceBrowserProject)=>selectRoute({view:'projects',projectId:selected.id,folderId:null,fileId:null,fileKind:null,section:route.tool==='moodboard'?'moodboards':'overview'});
  const selectFolder=(selected:WorkspaceBrowserFolder|null)=>selectRoute({folderId:selected?.id===workspaceLogicalRootId(project,libraryListing?.folders??[])?null:selected?.id??null,fileId:null,fileKind:null,section:'overview',tool:null});
  const selectNative=(selected:WorkspaceBrowserFile)=>selectRoute({fileId:selected.id,fileKind:'native',folderId:selected.folderId,section:'material'});
  const selectLibrary=(selected:WorkspaceLibraryFile)=>selected.kind==='moodboard'?selectRoute({fileId:selected.id,fileKind:'library',folderId:selected.folderId,section:'moodboards'}):navigate(()=>void openLibrary(selected));
  function acknowledgeFile(id:string,destination:WorkspaceBrowserFolder,kind:'native'|'library'){setFolder(destination);const folderId=destination.id;const next={...route,view:'projects' as const,projectId:project?.id??null,folderId,fileId:id,fileKind:kind,section:kind==='library'?'moodboards' as const:'material' as const};const href=workspaceRouteHref(next);skipRoute.current=href;router.replace(href,{scroll:false});}
  async function loadProject(selected:WorkspaceBrowserProject,selectedFolder?:WorkspaceBrowserFolder) {
    if(!client||!libraryRef.current)return;const request=++epoch.current;setLoading(true);setErrorKey('');setOpened(null);setBoard(null);
    try{const [result,library]=await Promise.all([client.listFiles(selected,selectedFolder?{folderId:selectedFolder.id}:undefined),libraryRef.current.list(selected,selectedFolder?{folderId:selectedFolder.id}:undefined)]);assertCurrent();if(request!==epoch.current)return;setProject(result.project);setListing(result);setLibraryListing(library);setFolder(selectedFolder??null);setCovered(false);}
    catch(cause){if(request===epoch.current&&alive.current)report(cause);}
    finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  async function openFile(file:WorkspaceBrowserFile,latest=false) {
    if(!client||!project||!listing)return;const request=++epoch.current;setLoading(true);setErrorKey('');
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
    if(!client||writing.current||creating||!title||tab==='tools')return false;
    writing.current=true;setCreating(true);setErrorKey('');
    try {
      const result=await client.createProject({scope:teamId?'team':'project',teamId:teamId||undefined,title});assertCurrent();
      setProjects(old=>[...old.filter(p=>p.id!==result.id),result]);
      if(selectedTemplate&&libraryRef.current){try{await libraryRef.current.applyTemplate(result,selectedTemplate,templateLabels(selectedTemplate));assertCurrent();}catch(cause){report(cause);}}
      return true;
    }catch(cause){if(alive.current)report(cause);return false;}
    finally{writing.current=false;if(alive.current)setCreating(false);}
  }
  function templateLabels(selected:WorkspaceBrowserTemplate){return Object.fromEntries(WORKSPACE_BROWSER_TEMPLATES[selected].map(key=>[key,t(folderLabelKeys[key])]));}
  function folderLabel(item:WorkspaceBrowserFolder|WorkspaceLibraryFolder){return item.usesToolLabel&&item.tool?ft('toolFolders.'+item.tool):'usesSystemLabel' in item&&item.usesSystemLabel&&item.systemKey?ft('foldersMap.'+item.systemKey):item.name;}
  async function destination(tool:WorkspaceBrowserTool):Promise<WorkspaceBrowserFolder> {
    if(!client||!project||!listing||!project.canEdit)throw new WorkspaceEditError('invalid');
    const existing=listing.folders.find(item=>item.tool===tool&&item.parentId===null);if(existing)return existing;
    const result=await client.createFolder(project,{parentId:null,name:t(tool==='plans'?'floorplans':'shotmaker'),tool});assertCurrent();
    setListing({...listing,folders:[...listing.folders,result]});return result;
  }
  async function createDocument(tool:WorkspaceBrowserTool) {
    if(!client||!project||writing.current)return;writing.current=true;const request=++epoch.current;setLoading(true);setErrorKey('');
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
    if(!client||!project||writing.current)return;writing.current=true;const request=++epoch.current;setLoading(true);setErrorKey('');setNotice('');setPendingImport(null);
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
      acknowledgeFile(result.file.id,target,'native');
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
      if(!selected.file)acknowledgeFile(result.file.id,selected.folder,'native');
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
    if(folder){const current=libraryListing?.folders.find(f=>f.id===folder.id);if(current&&!current.tool&&current.id!==workspaceLogicalRootId(project,libraryListing?.folders??[]))return current;}
    const found=libraryListing?.folders.find(f=>f.templateKey==='moodboards'||f.systemKey==='moodboards'||!f.tool&&f.name===t('moodboards'));if(found)return found;
    const destination=await libraryRef.current.createFolder(project,{parentId:workspaceLogicalRootId(project,libraryListing?.folders??[]),name:t('moodboards')});assertCurrent();setLibraryListing(old=>old?{...old,folders:[...old.folders.filter(f=>f.id!==destination.id),destination]}:old);return destination;
  }
  async function createBoard(){
    if(!project||!project.canEdit||writing.current)return;writing.current=true;setLoading(true);setErrorKey('');
    try{const destination=await boardFolder();assertCurrent();setOpened(null);setBoard({key:crypto.randomUUID(),document:createWorkspaceMoodboard(t('newMoodboard')),open:null,project,folder:destination});}
    catch(cause){if(alive.current)report(cause);}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function openLibrary(file:WorkspaceLibraryFile,latest=false){
    const library=libraryRef.current;if(!project||!library)return;const request=++epoch.current;setLoading(true);setErrorKey('');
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
      setLibraryListing(old=>old?{...old,files:[...old.files.filter(file=>file.id!==result.file.id),result.file]}:old);if(!selected.open)acknowledgeFile(result.file.id,selected.folder,'library');return result.document;
    }catch(cause){if(alive.current&&[401,403,404].includes((cause as {status?:number})?.status??0))report(cause);throw cause;}
    finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function addFolder(name:string):Promise<boolean>{
    if(!project||!libraryRef.current||!name.trim()||writing.current)return false;writing.current=true;setLoading(true);setErrorKey('');
    try{await libraryRef.current.createFolder(project,{parentId:workspaceFolderParentId(project,libraryListing?.folders??[],folder?.id??null),name:name.trim()});assertCurrent();await loadProject(project,folder??undefined);setNotice('folderCreated');return true;}
    catch(cause){if(alive.current)report(cause);return false;}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function applyTemplate(){
    if(!project||!libraryRef.current||writing.current)return;writing.current=true;setLoading(true);setErrorKey('');
    try{await libraryRef.current.applyTemplate(project,template,templateLabels(template));assertCurrent();await loadProject(project,folder??undefined);setNotice('templateApplied');}
    catch(cause){if(alive.current)report(cause);}finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function uploadRegular(file:File,resume=false,atProjectRoot=false){
    if(!project||!project.canEdit||!libraryRef.current||!libraryListing||writing.current)return;
    const selectedFolder=atProjectRoot?null:folder;
    let target=fileTargets.current.get(file)??libraryListing.folders.find(item=>item.id===(selectedFolder?.id??workspaceLogicalRootId(project,libraryListing.folders)));
    if(target?.tool||!target&&selectedFolder)return;
    writing.current=true;setLoading(true);setErrorKey('');setPendingFile(null);
    try{
      if(!teamFileName(file.name)||!teamFileType(file.name)||file.size<1||file.size>TEAM_FILE_MAX_BYTES)throw new WorkspaceEditError('invalid');
      if(!target){
        // The existing library creates the project root on its first folder write.
        // Bootstrap only for an explicit upload, without adding a whole template.
        const fresh=await libraryRef.current.list(project);assertCurrent();
        target=fresh.folders.find(item=>item.id===workspaceLogicalRootId(project,fresh.folders));
        if(!target){target=await libraryRef.current.createFolder(project,{parentId:null,name:t('files')});assertCurrent();}
        setLibraryListing(await libraryRef.current.list(project));assertCurrent();
      }
      // An interrupted first upload must resume in the same physical folder.
      fileTargets.current.set(file,target);
      await libraryRef.current.uploadFile(project,target,file,{resume});assertCurrent();
      fileTargets.current.delete(file);await loadProject(project,target);assertCurrent();
      const next={...route,view:'projects' as const,projectId:project.id,folderId:target.id===workspaceLogicalRootId(project,libraryListing.folders)?null:target.id,fileId:null,fileKind:null,section:'overview' as const,tool:null};
      const href=workspaceRouteHref(next);skipRoute.current=href;router.replace(href,{scroll:false});
    }
    catch(cause){if(alive.current){const code=(cause as {code?:string}).code;if(target&&['resumeRequired','uploadNotConfirmed','unavailable'].includes(code??''))setPendingFile(file);else report(cause);}}
    finally{writing.current=false;if(alive.current)setLoading(false);}
  }
  async function moreLibrary(){
    if(!project||!libraryRef.current||!libraryListing?.nextCursor||loading)return;setLoading(true);const request=++epoch.current;
    try{const next=await libraryRef.current.list(project,{folderId:folder?.id,cursor:libraryListing.nextCursor});assertCurrent();if(request!==epoch.current)return;setLibraryListing(old=>old?{...next,files:[...old.files,...next.files.filter(file=>!old.files.some(previous=>previous.id===file.id))]}:next);}
    catch(cause){if(request===epoch.current&&alive.current)report(cause);}finally{if(request===epoch.current&&alive.current)setLoading(false);}
  }
  const files=(listing?.files??[]).filter(file=>route.section!=='moodboards'&&(!route.tool||route.tool===file.tool)),visibleFolders=useMemo(()=>workspaceVisibleFolders(project,libraryListing?.folders??[],folder?.id??null),[project,libraryListing,folder]);
  const logicalRootId=workspaceLogicalRootId(project,libraryListing?.folders??[]),visibleFolder=folder?.id===logicalRootId?null:folder,folderTrail=workspaceFolderTrail(project,libraryListing?.folders??[],folder?.id??null);
  const isBoardList=route.section==='moodboards'||route.tool==='moodboard';
  const activeTool=route.tool??(folder?.tool==='plans'||folder?.tool==='shotmaker'?folder.tool:null);
  const canUpload=!!libraryListing&&(!folder&&project?.scope==='project'||libraryListing.folders.some(item=>item.id===(folder?.id??logicalRootId)&&!item.tool));
  const isProjectFiles=!isBoardList&&!activeTool&&['overview','material'].includes(route.section);
  const goHome=()=>selectRoute({projectId:null,folderId:null,fileId:null,fileKind:null,section:'overview'});
  const tool=(name:'plans'|'shotmaker'|'moodboard')=>navigate(()=>void(name==='moodboard'?createBoard():createDocument(name)));
  const openNative=(destination:WorkNativeDestination)=>{if(!nativeReader.openNative(destination))setErrorKey('nativeToolUnavailable');};
  const uploadFromProject=()=>{uploadAtRoot.current=!canUpload;fileUpload.current?.click();};
  const folderActions=project?.canEdit&&isProjectFiles?<div className={styles.projectUtilities}><WorkspaceFolderForm key={`${project.id}:${folder?.id??'root'}`} projectId={project.id} parentId={workspaceFolderParentId(project,libraryListing?.folders??[],folder?.id??null)} busy={loading} onCreate={addFolder}/><details className={styles.createPanel}><summary><Layers3 size={18}/>{t('projectTemplate')}</summary><p className={styles.hint}>{t('templateHelp')}</p><label>{t('projectTemplate')}<select aria-label={t('projectTemplate')} value={template} onChange={event=>setTemplate(event.target.value as WorkspaceBrowserTemplate)} disabled={loading}>{(['film','commercial','education'] as const).map(id=><option key={id} value={id}>{t(`template${id[0].toUpperCase()+id.slice(1)}`)}</option>)}</select></label><button disabled={loading} onClick={()=>void applyTemplate()}>{t('applyTemplate')}</button></details></div>:null;
  const projectNavigation:Array<{label:string;sections:WorkspaceRoute['section'][]}>=[
    {label:t('navigationProject'),sections:['overview',...(project&&!isWorkspaceCollection(project)?['tasks','calendar'] as const:[]),...(project?.scope==='project'?['members'] as const:[])]},
    {label:t('navigationPlanning'),sections:['moodboards',...(project&&!isWorkspaceCollection(project)?['crew','locations','equipment'] as const:[])]},
  ];
  if(userId!==accountId||activeSession!==sessionId)return null;
  return <section className={styles.workspace} aria-label={t('workspace')}>
    <header className={styles.topbar}><div className={styles.brand}><Layers3 size={24}/><span>{t('brand')}</span></div><nav className={styles.tabs} aria-label={t('workspace')}>
      {(['projects','tools'] as const).map(name=><button key={name} type="button" aria-pressed={tab===name} disabled={!ready||loading} onClick={()=>selectRoute({view:name,teamId:null,projectId:null,folderId:null,fileId:null,fileKind:null,tool:null,section:'overview'})}>{t(name==='tools'?'projectTools':'projects')}</button>)}
    </nav><span className={styles.privateLabel}><LockKeyhole size={15}/> {t('workspacePrivateHint')}</span></header>
    {error&&<div className={styles.error} role="alert">{t(error)} <button type="button" disabled={loading} onClick={()=>navigate(()=>{if(!ready){setLoading(true);setErrorKey('');setAccessAttempt(n=>n+1);}else setRefreshIndex(n=>n+1);})}>{t('refresh')}</button></div>}
    {pendingImport&&<div className={styles.error} role="alert">{ft('uploadNotConfirmed')} <button type="button" disabled={loading} onClick={()=>{if(pendingImport){const file=pendingImport;navigate(()=>void importFile(file,true));}}}>{ft('retryUpload')}</button></div>}
    {pendingFile&&<div className={styles.error} role="alert">{ft('uploadNotConfirmed')}<button disabled={loading} onClick={()=>{if(pendingFile){const file=pendingFile;navigate(()=>void uploadRegular(file,true));}}}>{ft('retryUpload')}</button></div>}
    {notice&&<p role="status" className={styles.status}>{t(notice)}</p>}
    {client&&ready&&<WorkspaceDeletion accountId={accountId} client={client} library={libraryRef.current??undefined} target={deleteTarget} assertCurrent={assertCurrent} onClose={()=>setDeleteTarget(null)} onAccepted={selected=>{setOpened(null);setBoard(null);router.replace(workspaceRouteHref({...route,projectId:selected.file?selected.project.id:null,fileId:null,fileKind:null,folderId:null,section:'overview'}),{scroll:false});setRefreshIndex(n=>n+1);}}/>}
    {createTeam&&<CreateTeamDialog accountId={accountId} api={teamApi} onClose={()=>leave(()=>{setCreateTeam(false);createTrigger.current?.focus();})} onCreated={id=>{setCreateTeam(false);selectRoute({view:'projects',teamId:id});setRefreshIndex(n=>n+1);}}/>}
    {contentCovered&&<div className={styles.empty} role="status">{t('checkingAccess')}</div>}
    {!ready?<div className={styles.empty} role="status">{loading?t('loading'):t('notEnabled')}</div>:<div className={project&&tab!=='tools'?styles.layout:styles.homeLayout} hidden={contentCovered} inert={contentCovered} style={contentCovered?{display:'none'}:undefined}>
      {project&&tab!=='tools'&&<aside className={styles.sidebar} aria-label={t('projects')}>
        <button type="button" onClick={goHome} disabled={loading}><ArrowLeft size={17}/>{t('backToProjects')}</button>
        {projectNavigation.map(group=><nav key={group.label} className={styles.sidebarGroup} aria-label={group.label}><h2>{group.label}</h2>{group.sections.map(section=><button key={section} type="button" disabled={loading} aria-current={!opened&&!board&&(section==='overview'?['overview','material'].includes(route.section):route.section===section)} onClick={()=>selectRoute({section,folderId:null,fileId:null,fileKind:null,tool:null})}>{section==='overview'&&<Layers3 size={18}/>} {t(section==='overview'?'projectOverview':'projectSection_'+section)}</button>)}</nav>)}
      </aside>}
      <div className={styles.main}>
        {loading&&<p className={styles.status} role="status">{t('loading')}</p>}
        {tab==='tools'?<div className={styles.dashboard}><h1>{t('projectTools')}</h1><p className={styles.hint}>{t('toolsOverviewHint')}</p><WorkspaceToolCards nativeDestinations={nativeReader.tools?.destinations} onNative={openNative} disabled={loading} onOpen={intent=>selectRoute({view:'projects',projectId:null,tool:intent,teamId:null})}/></div>
        :!project&&(!indexReady||route.projectId)?null:!project?tab==='teams'?<WorkspaceTeamDashboard teams={teams} busy={loading} onOpen={id=>selectRoute({view:'projects',teamId:id})} onCreate={()=>navigate(()=>setCreateTeam(true))}/>:<><WorkspaceProjectInvitations invitations={invitations} client={projectClient} busy={loading} assertCurrent={assertCurrent} onChanged={()=>setRefreshIndex(n=>n+1)}/><WorkspaceProjectDashboard projects={projects} team={teams.find(team=>team.id===teamId)} busy={loading||creating} filter={route.filter} search={route.search} tool={route.tool} onFilter={filter=>selectRoute({filter},true)} onSearch={search=>selectRoute({search},true)} onOpen={selectProject} onCreate={makeProject} onBack={()=>selectRoute({teamId:null})} onDeviceFiles={nativeReader.tools?.destinations.includes('deviceFiles')?()=>openNative('deviceFiles'):undefined} onManageTeams={()=>selectRoute({view:'teams',teamId:null,projectId:null,folderId:null,fileId:null,fileKind:null,tool:null,section:'overview'})}/>{planningClient&&<WorkspaceMyTasks projects={projects} client={planningClient} accountId={accountId} assertCurrent={assertCurrent} onOpen={target=>selectRoute({view:'projects',projectId:target.id,teamId:null,section:'tasks',folderId:null,fileId:null,fileKind:null,tool:null})}/>}</>
        :<>
          <div className={styles.projectBar}><button type="button" className={styles.breadcrumb} disabled={loading} onClick={()=>selectRoute({section:'overview',folderId:null,fileId:null,fileKind:null,tool:null})}><Folder size={17}/>{project.title}</button>{folderTrail.map((item,index)=>index===folderTrail.length-1?<span key={item.id}>{folderLabel(item)}</span>:<button key={item.id} type='button' className={styles.breadcrumb} disabled={loading} onClick={()=>selectFolder(item)}>{folderLabel(item)}</button>)}{project.canEdit&&<WorkspaceProjectAdd key={project.id} projectTitle={project.title} disabled={loading} onCreate={tool} onUpload={uploadFromProject} nativeDestinations={nativeReader.tools?.destinations} onNative={openNative}/>}<details className={styles.projectActions}><summary aria-label={ft('actions',{name:project.title})}><MoreHorizontal size={20}/></summary><div>
            <button disabled={loading} onClick={()=>navigate(()=>setRefreshIndex(n=>n+1))}><RefreshCw size={16}/>{t('refresh')}</button>
            {project.canEdit&&<button disabled={loading} onClick={()=>navigate(()=>upload.current?.click())}><FileUp size={16}/>{t('import')}</button>}
            {(opened?.file?.canDelete||board?.open?.file.canDelete)&&<button className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project,file:board?.open?.file??opened!.file!}))}><Trash2 size={16}/>{ft('deletePermanently')}</button>}
            {(project.scope==='mine'||project.capabilities?.canDeleteProject)&&<button className={styles.danger} disabled={loading} onClick={()=>navigate(()=>setDeleteTarget({project}))}><Trash2 size={16}/>{t('deleteProject')}</button>}
          </div></details></div>
          {!opened&&!board&&client&&libraryRef.current&&projectClient&&planningClient&&!isWorkspaceCollection(project)&&['tasks','calendar'].includes(route.section)?<WorkspacePlanning key={`${project.id}:${route.section}:${refreshIndex}`} project={project} client={planningClient} sources={projectClient} accountId={accountId} native={client} library={libraryRef.current!} onDownload={openLibrary} section={route.section as 'tasks'|'calendar'} assertCurrent={assertCurrent} registerResumeCheck={registerResumeCheck}/>:!opened&&!board&&projectClient&&planningClient&&!isWorkspaceCollection(project)&&['crew','locations','equipment'].includes(route.section)?<WorkspaceProjectSources key={`${project.id}:${route.section}:${refreshIndex}`} project={project} client={projectClient} planning={planningClient} kind={route.section==='crew'?'crew':route.section==='locations'?'location':'marketplace'} assertCurrent={assertCurrent} registerResumeCheck={registerResumeCheck}/>:!opened&&!board&&projectClient&&route.section==='members'&&project.scope==='project'?<WorkspaceProjectMembers project={project} client={projectClient} accountId={accountId} assertCurrent={assertCurrent} registerResumeCheck={registerResumeCheck} onLeave={()=>{goHome();setRefreshIndex(n=>n+1);}}/>:board&&libraryRef.current?<WorkspaceMoodboardEditor key={board.key} registerResumeCheck={registerResumeCheck} initial={board.document} saved={!!board.open} revision={board.open?.file.revision} canEdit={project.canEdit&&(board.open?.file.canEdit??true)} documentReplacement={loading} assertCurrent={assertCurrent} onSave={saveBoard} onReload={board.reloadFile||board.open?()=>navigate(()=>void openLibrary(board.reloadFile??board.open!.file,true)):undefined} onListReferences={projectClient&&!isWorkspaceCollection(board.project)?()=>loadWorkspaceBoardReferences(projectClient,board.project,assertCurrent):undefined} imageSource={id=>libraryRef.current!.imageSource(board.project,id)} onUpload={(file,resume)=>libraryRef.current!.uploadImage(board.project,board.folder,file,{resume})} onListImages={options=>libraryRef.current!.list(board.project,options)} onUploadMedia={(file,resume)=>libraryRef.current!.uploadFile(board.project,board.folder,file,{resume})} onReadMedia={id=>libraryRef.current!.readMedia(board.project,id)} onExport={board.open&&!board.reloadFile?async ids=>{const snapshot=await loadWorkspaceBoardExport(libraryRef.current!,board.project,board.open!,assertCurrent,ids);if(projectClient&&snapshot.document.cards.some(c=>c.kind==='reference')){const refs=await loadWorkspaceBoardReferences(projectClient,board.project,assertCurrent);snapshot.references=new Map(refs.filter(r=>r.source).map(r=>[r.id.toLowerCase(),{title:r.source!.title,href:r.source!.href}]));}await libraryRef.current!.assertReceiptCurrent(board.open!.receipt);assertCurrent();return snapshot;}:undefined}/>
          :opened?<WorkspaceEditor key={opened.key} initial={opened.initial} source={opened.source} saved={!!opened.file} revision={opened.file?.revision} canEdit={project.canEdit&&(opened.file?.canEdit??true)} documentReplacement={loading} assertCurrent={assertCurrent} onSave={save} ShotmakerEditor={WorkspaceShotmakerEditor} onReload={opened.file?()=>navigate(()=>void openFile(opened.file!,true)):undefined}/>
          :<div className={styles.dashboard}><header className={styles.dashboardHeading}><div><h1>{isBoardList?t('moodboards'):visibleFolder?folderLabel(visibleFolder):activeTool?t(activeTool==='plans'?'floorplans':'shotmaker'):t('projectOverview')}</h1>{isProjectFiles&&<p>{t('projectFilesHint')}</p>}</div>{project.canEdit&&(isBoardList||activeTool?<button disabled={loading} className={styles.primary} onClick={()=>tool(isBoardList?'moodboard':activeTool!)}><Plus size={18}/>{t(isBoardList?'newMoodboard':activeTool==='plans'?'newPlan':'newShotmaker')}</button>:null)}</header>

            {folder?.tool&&!['plans','shotmaker'].includes(folder.tool)&&<p className={styles.hint}>{t('nativeFolderHint')}{project.scope==='team'&&project.teamId&&<> <Link className={styles.quietLink} href={`/work/teams?team=${encodeURIComponent(project.teamId)}&view=files`}>{t('manageTeams')}</Link></>}</p>}
            <WorkspaceContents folderActions={folderActions} collapseFolders={!visibleFolder} moodboards={isBoardList} onDelete={file=>navigate(()=>setDeleteTarget({project,file}))} showEmpty={isBoardList||!folder||!folder.tool||['plans','shotmaker'].includes(folder.tool)} folders={route.section==='moodboards'||route.tool?[]:visibleFolders} nativeFiles={isBoardList?[]:files} libraryFiles={route.tool==='plans'||route.tool==='shotmaker'?[]:(libraryListing?.files??[]).filter(file=>isBoardList?file.kind==='moodboard':file.kind!=='moodboard')} busy={loading} onFolder={selectFolder} onNative={selectNative} onLibrary={selectLibrary} folderName={folderLabel}/>
            {(listing?.nextCursor||libraryListing?.nextCursor)&&<button disabled={loading} onClick={()=>void(listing?.nextCursor?moreFiles():moreLibrary())}>{t('moreFiles')}</button>}
          </div>}
        </>}
        <input ref={fileUpload} className={styles.import} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.docx,.xlsx" aria-label={ft('upload')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)navigate(()=>void uploadRegular(file,false,uploadAtRoot.current));}}/>
        <input ref={upload} className={styles.import} type="file" accept=".cgplan,.cgshot" aria-label={t('import')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void importFile(file);}}/>
      </div>
    </div>}
  </section>;
}
