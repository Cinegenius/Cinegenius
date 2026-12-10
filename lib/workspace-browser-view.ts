import type {WorkspaceLibraryFolder} from './workspace-browser-library-types';
import type {WorkspaceBrowserProject} from './workspace-browser-types';

export type WorkspaceView='projects'|'teams'|'tools';
export type WorkspaceProjectFilter='all'|'mine'|'shared';
export type WorkspaceSection='overview'|'material'|'moodboards'|'crew'|'locations'|'equipment'|'members'|'tasks'|'calendar';
export type WorkspaceToolIntent='plans'|'shotmaker'|'moodboard';
export type WorkspaceRoute={
  view:WorkspaceView;filter:WorkspaceProjectFilter;search:string;teamId:string|null;
  projectId:string|null;folderId:string|null;fileId:string|null;fileKind:'native'|'library'|null;
  section:WorkspaceSection;tool:WorkspaceToolIntent|null;invalid:boolean;
};
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const sections:WorkspaceSection[]=['overview','material','moodboards','crew','locations','equipment','members','tasks','calendar'];

/** URLs contain selection IDs only. Content and authorization are always reread. */
export function readWorkspaceRoute(params:Pick<URLSearchParams,'get'>):WorkspaceRoute{
  const view=params.get('view'),filter=params.get('filter'),section=params.get('section'),tool=params.get('tool'),kind=params.get('kind');
  let invalid=false;
  function id(key:string){const value=params.get(key);if(!value)return null;if(!idPattern.test(value)){invalid=true;return null;}return value.toLowerCase();}
  const teamId=id('team'),projectId=id('project'),folderId=id('folder'),fileId=id('file');
  if((folderId||fileId)&&!projectId||fileId&&!['native','library'].includes(kind??''))invalid=true;
  return {
    view:view==='teams'||view==='team'?'teams':view==='tools'?'tools':'projects',
    filter:filter==='mine'||view==='mine'?'mine':filter==='shared'?'shared':'all',
    search:(params.get('q')??'').slice(0,120),teamId,projectId,folderId,fileId,
    fileKind:kind==='native'||kind==='library'?kind:null,
    section:sections.includes(section as WorkspaceSection)?section as WorkspaceSection:'overview',
    tool:tool==='plans'||tool==='shotmaker'||tool==='moodboard'?tool:null,invalid,
  };
}

export const emptyWorkspaceRoute=():WorkspaceRoute=>readWorkspaceRoute(new URLSearchParams());
export function workspaceRouteHref(route:WorkspaceRoute):string{
  const params=new URLSearchParams();
  if(route.view!=='projects')params.set('view',route.view);
  if(route.filter!=='all')params.set('filter',route.filter);
  if(route.search)params.set('q',route.search.slice(0,120));
  if(route.teamId)params.set('team',route.teamId);
  if(route.projectId)params.set('project',route.projectId);
  if(route.projectId&&route.section!=='overview')params.set('section',route.section);
  if(route.projectId&&route.folderId)params.set('folder',route.folderId);
  if(route.projectId&&route.fileId&&route.fileKind){params.set('file',route.fileId);params.set('kind',route.fileKind);}
  if(route.tool)params.set('tool',route.tool);
  const value=params.toString();return value?'/work?'+value:'/work';
}
export const isWorkspaceCollection=(project:WorkspaceBrowserProject)=>project.scope==='team'&&project.id===project.teamId;

export function workspaceProjectGroups(items:WorkspaceBrowserProject[]){
  const projects:WorkspaceBrowserProject[]=[],collections:WorkspaceBrowserProject[]=[],seen=new Set<string>();
  for(const item of items){
    if(seen.has(item.id))throw new Error('Duplicate project identity');
    seen.add(item.id);(isWorkspaceCollection(item)?collections:projects).push(item);
  }
  return {projects,collections};
}

export function filterWorkspaceProjects(items:WorkspaceBrowserProject[],filter:WorkspaceProjectFilter,search:string,teamId:string|null){
  const normalized=(value:string)=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase();
  const query=normalized(search.trim());
  return items.filter(project=>(!teamId||project.teamId===teamId)&&(filter==='all'||filter==='mine'&&project.scope!=='team'&&!project.isShared||filter==='shared'&&(project.scope==='team'||project.isShared===true))&&(!query||normalized(project.title).includes(query)));
}

/** New projects expose their existing storage root as the logical project root.
 * Never move or rewrite physical IDs: mutations, drafts and purge checks use them. */
export function workspaceLogicalRootId(project:WorkspaceBrowserProject|null,folders:WorkspaceLibraryFolder[]):string|null{
  return project?.scope==='project'?(folders.find(item=>item.templateKey==='root')?.id??null):null;
}
export function workspaceFolderParentId(project:WorkspaceBrowserProject|null,folders:WorkspaceLibraryFolder[],selectedFolderId:string|null):string|null{
  return selectedFolderId??workspaceLogicalRootId(project,folders);
}
export function workspaceVisibleFolders(project:WorkspaceBrowserProject|null,folders:WorkspaceLibraryFolder[],selectedFolderId:string|null):WorkspaceLibraryFolder[]{
  const parent=workspaceFolderParentId(project,folders,selectedFolderId);
  if(project?.scope==='project'&&!parent)return [];
  return folders.filter(item=>item.parentId===parent);
}
export function workspaceFolderTrail(project:WorkspaceBrowserProject|null,folders:WorkspaceLibraryFolder[],selectedFolderId:string|null):WorkspaceLibraryFolder[]{
  const root=workspaceLogicalRootId(project,folders),trail:WorkspaceLibraryFolder[]=[],seen=new Set<string>();let id=selectedFolderId;
  while(id&&id!==root&&!seen.has(id)){
    seen.add(id);const item=folders.find(folder=>folder.id===id);if(!item)break;
    trail.unshift(item);id=item.parentId;
  }
  return trail;
}
