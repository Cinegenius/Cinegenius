import 'server-only';
import {db} from '@/lib/db';
import {TEAM_FILE_BUCKET,teamFileUUID} from './work-team-files';
import {TeamFileError} from './work-team-file-api';

/** Service-maintenance entry only; no member route, cron or production activation.
 * Remove only never-published staging after the maximum provider-token lifetime.
 * A failed/uncertain removal never releases the quota charge. */
export async function cleanupTeamFileStage(uploadId:string) {
 if(!teamFileUUID(uploadId))throw new TeamFileError('invalid',400);
 const before=await db.rpc('workspace_team_file_stage_cleanup',{p_upload:uploadId,p_confirm:false});
 if(before.error)throw new TeamFileError();
 if(!before.data)return false;
 const stage=before.data as {uploadId?:string;teamId?:string;ownerUserId?:string;path?:string;protectedPath?:string|null};
 if(stage.uploadId!==uploadId||!teamFileUUID(stage.teamId)||stage.path!==stage.teamId+'/'+uploadId+'/original'||typeof stage.ownerUserId!=='string')throw new TeamFileError();
 async function removeConfirmed(bucket:string,path:string) {
  const removed=await db.storage.from(bucket).remove([path]);if(removed.error)throw new TeamFileError();
  const exists=await db.storage.from(bucket).exists(path);if(exists.error||exists.data!==false)throw new TeamFileError();
 }
 if(stage.protectedPath) {
  if(!new RegExp('^'+stage.ownerUserId+'/[a-f0-9]{32}\\.(jpg|png|webp)$').test(stage.protectedPath))throw new TeamFileError();
  // Detach only an unbound ledger record before removing its object. A current
  // canonical parent wins; failed cleanup leaves its quota charged for review.
  const ledger=await db.from('media_assets').select('source_type').eq('storage_path',stage.protectedPath).maybeSingle();
  if(ledger.error||ledger.data?.source_type)throw new TeamFileError();
  const detached=await db.from('media_assets').delete().eq('storage_path',stage.protectedPath).eq('owner_user_id',stage.ownerUserId).is('source_type',null).select('storage_path');
  if(detached.error)throw new TeamFileError();
  const check=await db.from('media_assets').select('storage_path').eq('storage_path',stage.protectedPath).maybeSingle();if(check.error||check.data)throw new TeamFileError();
  await removeConfirmed('protected-media',stage.protectedPath);
 }
 await removeConfirmed(TEAM_FILE_BUCKET,stage.path);
 const confirmed=await db.rpc('workspace_team_file_stage_cleanup',{p_upload:uploadId,p_confirm:true});
 if(confirmed.error||confirmed.data?.confirmed!==true)throw new TeamFileError();
 return true;
}

/** Bounded maintenance batch. Caller schedules it only after independent review.
 * No paths, member content or bearer tokens are returned in operational output. */
export async function cleanupExpiredTeamFileStages(limit=20) {
 if(!Number.isInteger(limit)||limit<1||limit>50)throw new TeamFileError('invalid',400);
 const expired=await db.from('workspace_team_file_uploads').select('id').is('storage_cleaned_at',null).lt('storage_until',new Date().toISOString()).or('committed_at.is.null,mime_type.like.image/%').order('storage_until').limit(limit);
 if(expired.error)throw new TeamFileError();
 let cleaned=0,failed=0;
 for(const row of expired.data??[]) {try{if(await cleanupTeamFileStage(row.id))cleaned++;}catch{failed++;}}
 return {examined:expired.data?.length??0,cleaned,failed};
}
