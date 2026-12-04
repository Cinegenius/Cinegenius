import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {createWorkingTransfer} from './work-team-working-transfer';
import {validateWorkingImage} from './work-team-working-images';

export async function workingRPC(caller:TeamFileCaller,action:string,p:Record<string,unknown>) {
 const {data,error}=await db.rpc('workspace_team_file_working_v1',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p_action:action,p});
 if(error){const status=error.code==='PT404'?404:error.code==='42501'?403:error.code==='PT410'?410:error.code==='PT413'?413:['PT409','55P03'].includes(error.code??'')?409:['22023','22P02','23505'].includes(error.code??'')?400:503;throw new TeamFileError(status===409?'changed':status===410?'expired':status===413?'tooLarge':status===404?'notFound':status===403?'notAllowed':status===400?'invalid':'unavailable',status);}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==caller.userId||data.teamId!==p.teamId)throw new TeamFileError();return data as Record<string,unknown>;
}
export const workingTransfer=createWorkingTransfer({
 rpc:workingRPC,storageOrigin:process.env.NEXT_PUBLIC_SUPABASE_URL??'',validateImage:validateWorkingImage,
 async download(bucket,path){const r=await db.storage.from(bucket).download(path);if(r.error||!r.data)throw new TeamFileError('uploadNotConfirmed',409);if(r.data.size<1||r.data.size>25*1024*1024)throw new TeamFileError('invalid',400);return new Uint8Array(await r.data.arrayBuffer());},
 async sign(bucket,path){const r=await db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});if(r.error||!r.data)throw new TeamFileError();return r.data;},
});

export async function workingDisposition(caller:TeamFileCaller,p:Record<string,unknown>) {
 const {data,error}=await db.rpc('workspace_team_file_working_disposition',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p});
 if(error)throw new TeamFileError(error.code==='PT409'?'changed':'unavailable',error.code==='PT409'?409:503);
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==caller.userId||data.teamId!==p.teamId)throw new TeamFileError();return data as Record<string,unknown>;
}
