import type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFile} from './workspace-browser-types';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryFile} from './workspace-browser-library-types';
import type {WorkspaceRoute} from './workspace-browser-view';
import {WorkspaceBrowserError} from './workspace-browser-client';

/** Resolves an addressable selection using current authority, never a URL snapshot. */
export async function loadWorkspaceSelection(client:WorkspaceBrowserClient,library:WorkspaceBrowserLibraryClient,project:WorkspaceBrowserProject,route:WorkspaceRoute,assertCurrent:()=>void){
  assertCurrent();
  const options=route.folderId?{folderId:route.folderId}:undefined;
  const [listing,materials]=await Promise.all([client.listFiles(project,options),library.list(project,options)]);assertCurrent();
  const folder=route.folderId?materials.folders.find(item=>item.id.toLowerCase()===route.folderId):null;
  if(route.folderId&&!folder)throw new WorkspaceBrowserError('notFound',404);
  let native:WorkspaceBrowserFile|undefined,regular:WorkspaceLibraryFile|undefined;
  if(route.fileId){
    const seen=new Set<string>();
    if(route.fileKind==='native'){
      let page=listing;
      for(;;){native=page.files.find(file=>file.id.toLowerCase()===route.fileId);if(native||!page.nextCursor)break;
        if(seen.has(page.nextCursor))throw new WorkspaceBrowserError('invalid',400);seen.add(page.nextCursor);
        page=await client.listFiles(project,{...options,cursor:page.nextCursor});assertCurrent();
      }
    }else{
      let page=materials;
      for(;;){regular=page.files.find(file=>file.id.toLowerCase()===route.fileId);if(regular||!page.nextCursor)break;
        if(seen.has(page.nextCursor))throw new WorkspaceBrowserError('invalid',400);seen.add(page.nextCursor);
        page=await library.list(project,{...options,cursor:page.nextCursor});assertCurrent();
      }
    }
    if(!native&&!regular)throw new WorkspaceBrowserError('notFound',404);
    // Downloading a non-board file remains an explicit action, never a route effect.
    if(regular&&regular.kind!=='moodboard')throw new WorkspaceBrowserError('invalid',400);
  }
  const nativeOpened=native?await client.open(project,native):null;assertCurrent();
  const boardOpened=regular?await library.openMoodboard(project,regular):null;assertCurrent();
  const target=nativeOpened?.file??boardOpened?.file;
  const destination=target?materials.folders.find(item=>item.id===target.folderId):null;
  if(target&&!destination)throw new WorkspaceBrowserError('notFound',404);
  return {project:listing.project,listing,materials,folder:folder??null,nativeOpened,boardOpened,destination};
}
