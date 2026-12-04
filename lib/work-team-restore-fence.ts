import {teamFileUUID,teamFileHash} from './work-team-files';
import {type TeamFilePurgeConfirmation} from './work-team-file-purge';
import type {TeamFileCaller} from './work-team-file-api';
export type RestoreScope={kind:'team';id:string}|{kind:'file'|'folder';id:string;teamID:string};
type Row=Record<string,unknown>;
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
export type TeamRestoreIO={scope:(c:TeamFileCaller,p:TeamFilePurgeConfirmation)=>Promise<unknown>;recordMany:(scopes:RestoreScope[])=>Promise<unknown>;revalidate:()=>Promise<void>;ack:(c:TeamFileCaller,p:TeamFilePurgeConfirmation,digest:string)=>Promise<unknown>;accept:(c:TeamFileCaller,p:TeamFilePurgeConfirmation)=>Promise<unknown>};
/** External intent quarantines a possible restored snapshot only. It neither
 * hides current data nor accepts/deletes a job. Scope is read canonically twice:
 * before external IO, then SQL rechecks digest/member/role after the fresh session
 * probe. The final original accept RPC checks its complete snapshot once more.
 * No DB/file lease spans external IO and no lost ACK becomes completion. */
export function createTeamRestoreFence(io:TeamRestoreIO){return async(c:TeamFileCaller,p:TeamFilePurgeConfirmation)=>{
 const value=await io.scope(c,p);
 if(!record(value)||value.version!==1||value.kind!=='team_restore_scope'||typeof value.replay!=='boolean')throw new Error('restore_fence_unavailable');
 if(value.replay){await io.revalidate();return io.accept(c,p);}
 if(!teamFileHash(value.scopeDigest)||!Array.isArray(value.scopes)||value.scopes.length<1||value.scopes.length>2000)throw new Error('restore_fence_unavailable');
 const scopes:RestoreScope[]=[],seen=new Set<string>();
 for(const v of value.scopes){
  if(!record(v)||!teamFileUUID(v.id)||!['file','folder','team'].includes(String(v.kind)))throw new Error('restore_fence_unavailable');
  const team=v.kind==='team';if(Object.keys(v).sort().join(',')!==(team?'id,kind':'id,kind,teamID')||(team?v.id!==p.teamId:v.teamID!==p.teamId))throw new Error('restore_fence_unavailable');
  const key=String(v.kind)+':'+v.id;if(seen.has(key))throw new Error('restore_fence_unavailable');seen.add(key);scopes.push(v as RestoreScope);
 }
 // recordMany resolves only after every immutable intent's exact fresh origin
 // readback. Its return body is never trusted as application deletion authority.
 await io.recordMany(scopes);await io.revalidate();
 const ack=await io.ack(c,p,value.scopeDigest);if(!record(ack)||ack.acknowledged!==true)throw new Error('restore_fence_unavailable');
 return io.accept(c,p);
};}
