"use client";

import {useRef,useState,type ReactNode} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import Link from './WorkspaceLink';
import {ArrowRight,Clapperboard,File,Folder,FolderPlus,ImagePlus,Layers3,Plus,Trash2,Users} from 'lucide-react';
import {useFormDraft} from '@/lib/use-form-draft';
import FormDraftStatus from '@/components/FormDraftStatus';
import type {WorkspaceBrowserFile,WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import type {WorkspaceBrowserTemplate,WorkspaceLibraryFile,WorkspaceLibraryFolder} from '@/lib/workspace-browser-library-types';
import {workspaceProjectGroups,filterWorkspaceProjects,type WorkspaceProjectFilter,type WorkspaceToolIntent} from '@/lib/workspace-browser-view';
import styles from './Workspace.module.css';

export type WorkspaceTeam={id:string;name:string;status:'active'|'invited';role?:'admin'|'member'};
export const folderLabelKeys:Record<string,string>={brief:'folderBrief',moodboards:'folderMoodboards',references:'folderReferences',storyboards:'folderStoryboards',production:'folderProduction',delivery:'folderDelivery',research:'folderResearch',assignments:'folderAssignments'};

export function WorkspaceProjectForm({scope,teamId,busy,onCreate,expanded,onExpandedChange}:{expanded?:boolean;onExpandedChange?:(open:boolean)=>void;scope:'mine'|'team'|'project';teamId:string;busy:boolean;onCreate:(title:string,template:WorkspaceBrowserTemplate|'')=>Promise<boolean>}) {
  const t=useTranslations('BrowserWorkspace'),[value,setValue]=useState({title:'',template:''}),pending=useRef(false);
  const draft=useFormDraft({formKey:`browser-project-new:${scope}:${teamId||'personal'}`,value,busy,restore:saved=>setValue({title:typeof saved.title==='string'?saved.title:'',template:['film','commercial','education'].includes(saved.template)?saved.template:''})});
  async function submit(){if(pending.current||busy||!draft.loaded||!value.title.trim()||value.title.trim().length>80)return;pending.current=true;try{if(await onCreate(value.title.trim(),value.template as WorkspaceBrowserTemplate|'')){await draft.complete();setValue({title:'',template:''});draft.resume();}}finally{pending.current=false;}}
  return <details id="workspace-new-project" open={expanded} onToggle={event=>onExpandedChange?.(event.currentTarget.open)} className={`${styles.createPanel} ${expanded===false?styles.closedProjectForm:''}`}><summary><FolderPlus size={19}/>{t('newProject')}</summary><form onSubmit={event=>{event.preventDefault();void submit();}}>
    <label>{t('projectName')}<input value={value.title} maxLength={80} disabled={busy||!draft.loaded} onChange={event=>{draft.resume();setValue({...value,title:event.target.value});}} required/></label>
    <label>{t('projectTemplate')}<select aria-label={t('projectTemplate')} value={value.template} disabled={busy||!draft.loaded} onChange={event=>{draft.resume();setValue({...value,template:event.target.value});}}><option value="">{t('templateEmpty')}</option>{(['film','commercial','education'] as const).map(id=><option key={id} value={id}>{t(`template${id[0].toUpperCase()+id.slice(1)}`)}</option>)}</select></label>
    <p className={styles.hint}>{t(scope==='project'?'projectScopeOptional':scope==='mine'?'projectScopePrivate':'projectScopeTeam')}</p><FormDraftStatus draft={draft}/><button className={styles.primary} disabled={busy||!draft.loaded||!value.title.trim()}>{t('createProjectAction')}</button>
  </form></details>;
}

export function WorkspaceFolderForm({projectId,parentId,busy,onCreate}:{projectId:string;parentId:string|null;busy:boolean;onCreate:(name:string)=>Promise<boolean>}) {
  const t=useTranslations('BrowserWorkspace'),[value,setValue]=useState({name:''}),pending=useRef(false);
  const draft=useFormDraft({formKey:`browser-folder-new:${projectId}:${parentId??'root'}`,value,busy,restore:saved=>setValue({name:typeof saved.name==='string'?saved.name:''})});
  async function submit(){if(pending.current||busy||!draft.loaded||!value.name.trim())return;pending.current=true;try{if(await onCreate(value.name.trim())){await draft.complete();setValue({name:''});draft.resume();}}finally{pending.current=false;}}
  return <details className={styles.createPanel}><summary><FolderPlus size={18}/>{t('createFolder')}</summary><form onSubmit={event=>{event.preventDefault();void submit();}}><label>{t('folderName')}<input required maxLength={120} value={value.name} disabled={busy||!draft.loaded} onChange={event=>{draft.resume();setValue({name:event.target.value});}}/></label><FormDraftStatus draft={draft}/><button disabled={busy||!draft.loaded||!value.name.trim()}>{t('createFolder')}</button></form></details>;
}

export function WorkspaceTeamDashboard({teams,busy,onOpen,onCreate}:{teams:WorkspaceTeam[];busy:boolean;onOpen:(id:string)=>void;onCreate:()=>void}) {
  const t=useTranslations('BrowserWorkspace'),wt=useTranslations('WorkTeams');
  return <div className={styles.dashboard}><header className={styles.dashboardHeading}><div><span className={styles.eyebrow} data-work-brand>{t('brand')}</span><h1>{t('teamOverview')}</h1><p>{t('teamHint')}</p></div><button className={styles.primary} disabled={busy} onClick={onCreate}><Plus size={18}/>{wt('createTeam')}</button></header>
    <div className={styles.projectGrid}>{teams.map(team=><article key={team.id} className={styles.projectCard}><Users size={25}/><h2>{team.name}</h2><p>{team.status==='invited'?wt('invited'):t('teamOnly')}</p>{team.status==='invited'?<Link className={styles.cardLink} href="/work/teams">{t('teamInvitations')}<ArrowRight size={18}/></Link>:<><button disabled={busy} className={styles.cardLink} onClick={()=>onOpen(team.id)}>{t('openTeam')}<ArrowRight size={18}/></button><Link className={styles.quietLink} href={`/work/teams?team=${encodeURIComponent(team.id)}&view=members`}>{t('teamMembers')}</Link></>}</article>)}</div>
    {!busy&&!teams.length&&<p className={styles.emptyMessage}>{t('noTeams')}</p>}<Link className={styles.quietLink} href="/work/teams">{t('manageTeams')}</Link>
  </div>;
}

export function WorkspaceProjectDashboard({projects,team,busy,filter,search,tool,onFilter,onSearch,onOpen,onCreate,onBack,onManageTeams}:{projects:WorkspaceBrowserProject[];team?:WorkspaceTeam;busy:boolean;filter:WorkspaceProjectFilter;search:string;tool:WorkspaceToolIntent|null;onFilter:(filter:WorkspaceProjectFilter)=>void;onSearch:(search:string)=>void;onOpen:(project:WorkspaceBrowserProject)=>void;onCreate:(title:string,template:WorkspaceBrowserTemplate|'')=>Promise<boolean>;onBack:()=>void;onManageTeams?:()=>void}) {
  const t=useTranslations('BrowserWorkspace'),groups=workspaceProjectGroups(projects),visible=filterWorkspaceProjects(groups.projects,filter,search,team?.id??null),collections=filterWorkspaceProjects(groups.collections,'all',search,team?.id??null);
  const [searchDraft,setSearchDraft]=useState({saved:search,text:search}),[createOpen,setCreateOpen]=useState(false);
  const showFilters=groups.projects.length>5||filter!=='all'||!!search||groups.projects.some(p=>p.scope==='team'||p.isShared);
  if(searchDraft.saved!==search)setSearchDraft({saved:search,text:search});
  const query=searchDraft.saved===search?searchDraft.text:search;
  return <div className={styles.dashboard}>
    {team&&<button className={styles.breadcrumb} onClick={onBack}>{t('allProjects')}</button>}
    <header className={styles.dashboardHeading}><div><span className={styles.eyebrow} data-work-brand>{t('brand')}</span><h1>{team?.name??t('yourFilmProjects')}</h1><p>{t('projectsSimpleHint')}</p></div><button type="button" className={styles.primary} disabled={busy} aria-expanded={createOpen} aria-controls="workspace-new-project" onClick={()=>setCreateOpen(!createOpen)}><Plus size={18}/>{t('newProject')}</button></header>
    {tool&&<p className={styles.intentNotice}>{t('chooseProjectForTool',{tool:t(tool==='plans'?'floorplans':tool==='shotmaker'?'shotmaker':'moodboards')})}</p>}
    {showFilters&&<div className={styles.projectFilters}><nav aria-label={t('projectFilter')}>{(['all','mine','shared'] as const).map(item=><button type="button" disabled={busy} aria-pressed={filter===item} key={item} onClick={()=>onFilter(item)}>{t('projectFilter_'+item)}</button>)}</nav><form key={search} onSubmit={event=>{event.preventDefault();onSearch(query);}}><input type="search" aria-label={t('searchProjects')} placeholder={t('searchProjects')} maxLength={120} value={query} onChange={event=>setSearchDraft({saved:search,text:event.target.value})}/><button type="submit" disabled={busy}>{t('searchAction')}</button></form></div>}
    <WorkspaceProjectForm key={team?.id??'project'} scope={team?'team':'project'} teamId={team?.id??''} busy={busy} expanded={createOpen} onExpandedChange={setCreateOpen} onCreate={async(title,template)=>{const created=await onCreate(title,template);if(created)setCreateOpen(false);return created;}}/>
    <div className={`${styles.projectGrid} ${styles.projectList}`}>{visible.map(project=><button type="button" className={styles.projectCard} key={project.id} disabled={busy} onClick={()=>onOpen(project)}><Folder size={26}/><h2>{project.title}</h2><span>{t(project.scope==='team'||project.isShared?'projectFilter_shared':'privateOnly')}{!project.canEdit?` · ${t('readOnly')}`:''}</span><span className={styles.cardLink}>{t('openProject')}<ArrowRight size={18}/></span></button>)}</div>
    {!busy&&!visible.length&&<p className={styles.emptyMessage}>{t('noProjects')}</p>}
    {(groups.collections.length>0||onManageTeams)&&<details className={styles.collections}><summary>{t('teamCollections')}</summary><p className={styles.hint}>{t('teamCollectionsHint')}</p><div className={styles.folderGrid}>{collections.map(collection=><button key={collection.id} disabled={busy} onClick={()=>onOpen(collection)}><Folder size={20}/><span>{collection.title}</span><ArrowRight size={16}/></button>)}</div>{onManageTeams&&<button type="button" disabled={busy} className={styles.quietLink} onClick={onManageTeams}>{t('manageTeams')}</button>}</details>}
  </div>;
}

export function WorkspaceToolCards({disabled,onOpen}:{disabled:boolean;onOpen:(tool:'plans'|'shotmaker'|'moodboard')=>void}) {
  const t=useTranslations('BrowserWorkspace');
  const items=[{id:'plans' as const,titleKey:'floorplans',hintKey:'floorplanToolHint',Icon:Layers3},{id:'shotmaker' as const,titleKey:'shotmaker',hintKey:'shotmakerToolHint',Icon:Clapperboard},{id:'moodboard' as const,titleKey:'moodboards',hintKey:'moodboardHint',Icon:ImagePlus}];
  return <div className={styles.toolCards}>{items.map(({id,titleKey,hintKey,Icon})=><button type="button" key={id} disabled={disabled} onClick={()=>onOpen(id)}><Icon size={23}/><strong>{t(titleKey)}</strong><span>{t(hintKey)}</span><ArrowRight size={18}/></button>)}</div>;
}

export function WorkspaceContents({showEmpty=true,collapseFolders=false,moodboards=false,folderActions,folders,nativeFiles,libraryFiles,busy,onFolder,onNative,onLibrary,onDelete,folderName}:{showEmpty?:boolean;collapseFolders?:boolean;moodboards?:boolean;folderActions?:ReactNode;folders:WorkspaceLibraryFolder[];nativeFiles:WorkspaceBrowserFile[];libraryFiles:WorkspaceLibraryFile[];busy:boolean;onFolder:(folder:WorkspaceLibraryFolder)=>void;onNative:(file:WorkspaceBrowserFile)=>void;onLibrary:(file:WorkspaceLibraryFile)=>void;onDelete:(file:WorkspaceBrowserFile|WorkspaceLibraryFile)=>void;folderName:(folder:WorkspaceLibraryFolder)=>string}) {
  const t=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles'),locale=useLocale();
  const date=(value:string)=>{const parsed=new Date(value);return Number.isFinite(parsed.valueOf())?new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(parsed):'';};
  const folderButtons=<div className={styles.folderGrid}>{folders.map(folder=><button type="button" disabled={busy} key={folder.id} onClick={()=>onFolder(folder)}><Folder size={20}/><span>{folderName(folder)}</span><ArrowRight size={16}/></button>)}</div>;
  return <>
    {(!!folders.length||!!folderActions)&&(collapseFolders?<details className={styles.folderDisclosure}><summary><Folder size={18}/>{t('projectFolders')} {!!folders.length&&<span>{folders.length}</span>}</summary>{folderButtons}{folderActions}</details>:<><h2 className={styles.sectionHeading}>{t('projectFolders')}</h2>{folderButtons}{folderActions}</>)}
    {!moodboards&&<h2 className={styles.sectionHeading}>{t('files')}</h2>}<div className={styles.fileRows}>
      {nativeFiles.map(file=><div key={file.id}><button type="button" disabled={busy} onClick={()=>onNative(file)}><Clapperboard size={20}/><span><strong>{file.title}</strong><small>{t(file.tool==='plans'?'floorplans':'shotmaker')} · {t('version',{number:file.revision})}</small></span><time dateTime={file.modifiedAt}>{date(file.modifiedAt)}</time><ArrowRight size={16}/></button>{file.canDelete&&<button type="button" disabled={busy} className={styles.danger} aria-label={`${ft('deletePermanently')}: ${file.title}`} onClick={()=>onDelete(file)}><Trash2 size={17}/></button>}</div>)}
      {libraryFiles.map(file=><div key={file.id}><button type="button" disabled={busy} onClick={()=>onLibrary(file)}>{file.kind==='moodboard'?<ImagePlus size={20}/>:<File size={20}/>}<span><strong>{file.title}</strong><small>{t(file.kind==='moodboard'?'moodboards':'files')} · {t('version',{number:file.revision})}</small></span><time dateTime={file.modifiedAt}>{date(file.modifiedAt)}</time><ArrowRight size={16}/></button>{file.canDelete&&<button type="button" disabled={busy} className={styles.danger} aria-label={`${ft('deletePermanently')}: ${file.title}`} onClick={()=>onDelete(file)}><Trash2 size={17}/></button>}</div>)}
    </div>{showEmpty&&!busy&&!nativeFiles.length&&!libraryFiles.length&&<p className={styles.emptyMessage}>{t(moodboards?'boardEmpty':'noFiles')}</p>}
  </>;
}
