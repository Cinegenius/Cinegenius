import type {WorkspaceProjectClient,WorkspaceProjectReference} from './workspace-project-types';
import type {WorkspaceBrowserProject} from './workspace-browser-types';
/** References are resolved afresh by the existing permission-checked project
 * endpoint. Only the reference id is stored in a board, never profile snapshots. */
export async function loadWorkspaceBoardReferences(client:WorkspaceProjectClient,project:WorkspaceBrowserProject,assertCurrent:()=>void){
 const rows:WorkspaceProjectReference[]=[],seen=new Set<string>();let cursor:string|undefined;
 do{assertCurrent();const page=await client.references(project,{cursor});assertCurrent();rows.push(...page.references);if(rows.length>1000)throw new Error('limit');if(!page.nextCursor)break;if(seen.has(page.nextCursor))throw new Error('cursor');seen.add(page.nextCursor);cursor=page.nextCursor;}while(cursor);return rows;
}
