import 'server-only';
import {createHash} from 'node:crypto';
import {auth} from '@clerk/nextjs/server';
import {NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {requireAuth} from '@/lib/auth';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {MESSAGING_HEADERS,messagingAccountId} from '@/lib/messaging-backend';
import {teamFileUUID,teamFileKey,teamFileHash,teamFileName,teamFileType,TEAM_FILE_MAX_BYTES} from './work-team-files';
import {teamDocumentFormat} from './work-team-document-types';
export const TEAM_FILE_HEADERS={...MESSAGING_HEADERS,'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
export class TeamFileError extends Error {constructor(readonly code='unavailable',readonly status=503){super(code);}}
export type TeamFileCaller={userId:string;sessionHash:string};
export async function teamFileFailure(error:unknown) {
 const known=error instanceof TeamFileError?error:new TeamFileError();
 const generic=known.code==='accountChanged'||[400,429].includes(known.status);
 const key=known.code==='accountChanged'?'accountChanged':known.status===400?'invalid':known.status===429?'busy':known.code==='uploadNotConfirmed'?'uploadNotConfirmed':known.status===409?'changed':known.status===410?'expired':known.status===413?'limitReached':[401,403,404].includes(known.status)?'permissionLost':'unavailable';
 const t=await getTranslations(generic?'WorkTeams':'WorkTeamFiles');
 return NextResponse.json({version:1,code:known.code,error:t(key)},{status:known.status,headers:TEAM_FILE_HEADERS});
}
export async function teamFileCaller(request:Request,mutation=false,download=false,allowFlagOff=false):Promise<TeamFileCaller|NextResponse> {
 if(!allowFlagOff&&process.env.WORK_TEAM_FILES_ENABLED!=='true')return teamFileFailure(new TeamFileError('unavailable'));
 const result=await requireAuth();
 if(result instanceof NextResponse){for(const [k,v] of Object.entries(TEAM_FILE_HEADERS))result.headers.set(k,v);return result;}
 const session=await auth();
 if(!messagingAccountId(result.userId)||session.userId!==result.userId||!session.sessionId)return teamFileFailure(new TeamFileError('accountChanged',401));
 const url=new URL(request.url),claimed=request.headers.get('X-Team-Account')??(download?url.searchParams.get('account'):null);
 if(claimed!==result.userId)return teamFileFailure(new TeamFileError('accountChanged',403));
 if(mutation&&(request.headers.get('Origin')!==url.origin||!['same-origin','none',null].includes(request.headers.get('Sec-Fetch-Site'))))return teamFileFailure(new TeamFileError('notAllowed',403));
 if(!(await rateLimit(`team-files:${result.userId}`,mutation?40:120,60)).allowed)return teamFileFailure(new TeamFileError('busy',429));
 return {userId:result.userId,sessionHash:createHash('sha256').update(session.sessionId).digest('hex')};
}
export async function teamFileRPC(caller:TeamFileCaller,action:string,p:Record<string,unknown>) {
 const {data,error}=await db.rpc('workspace_team_files_v1',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p_action:action,p});
 if(error){const code=error.code,status=code==='PT404'?404:code==='42501'?403:code==='PT410'?410:code==='PT413'?413:['PT409','55P03'].includes(code??'')?409:['22023','22P02'].includes(code??'')?400:503;throw new TeamFileError(status===503?'unavailable':status===410?'expired':status===413?'tooLarge':status===409?'changed':status===404?'notFound':status===403?'notAllowed':'invalid',status);}
 if(!data||typeof data!=='object'||Array.isArray(data)||(data as {version?:unknown}).version!==1||(data as {accountId?:unknown}).accountId!==caller.userId)throw new TeamFileError();
 return data as Record<string,unknown>;
}
export function teamFileJSON(value:unknown,status=200){return NextResponse.json(value,{status,headers:TEAM_FILE_HEADERS});}
export async function teamFileBody(request:Request) {
 if(Number(request.headers.get('Content-Length'))>16384)throw new TeamFileError('invalid',400);
 const reader=request.body?.getReader();if(!reader)throw new TeamFileError('invalid',400);
 const chunks:Uint8Array[]=[];let size=0;
 for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>16384){await reader.cancel();throw new TeamFileError('invalid',400);}chunks.push(part.value);}
 let value;try{const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new TeamFileError('invalid',400);}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new TeamFileError('invalid',400);return value as Record<string,unknown>;
}
export function teamFileMutation(value:Record<string,unknown>,account:string,allowDocuments=false) {
 if(value.accountId!==account)throw new TeamFileError('accountChanged',403);
 const p=value.p as Record<string,unknown>|null,action=value.action;
 if(!p||typeof p!=='object'||Array.isArray(p)||!teamFileUUID(p.teamId)||!teamFileKey(p.key)||!Number.isSafeInteger(p.teamRevision)||Number(p.teamRevision)<1)throw new TeamFileError('invalid',400);
 if(typeof action!=='string'||!['create_folder','rename_folder','move_folder','rename_file','move_file','reserve'].includes(action))throw new TeamFileError('invalid',400);
 if(action==='create_folder'||action==='rename_folder'||action==='rename_file'){if(!teamFileName(p.name))throw new TeamFileError('invalid',400);}
 if(action.includes('folder')&&action!=='create_folder'&&!teamFileUUID(p.folderId))throw new TeamFileError('invalid',400);
 if(['move_folder','create_folder'].includes(action)&&p.parentId!==null&&!teamFileUUID(p.parentId))throw new TeamFileError('invalid',400);
 if(['move_folder','rename_folder','rename_file','move_file','trash_file','restore_file'].includes(action)&&(!Number.isSafeInteger(p.revision)||Number(p.revision)<1))throw new TeamFileError('invalid',400);
 if(action.endsWith('_file')&&!teamFileUUID(p.fileId))throw new TeamFileError('invalid',400);
 if(action==='move_file'&&!teamFileUUID(p.folderId))throw new TeamFileError('invalid',400);
 const expectedMime=typeof p.name==='string'?(teamFileType(p.name)??(allowDocuments?teamDocumentFormat(p.name)?.mime:null)):null;
 if(action==='reserve'&&(!teamFileUUID(p.folderId)||!teamFileName(p.name)||expectedMime!==p.mime||!Number.isSafeInteger(p.size)||Number(p.size)<1||Number(p.size)>TEAM_FILE_MAX_BYTES||!teamFileHash(p.sha256)||!Number.isSafeInteger(p.folderRevision)||Number(p.folderRevision)<1||p.fileId!==null&&!teamFileUUID(p.fileId)||!Number.isSafeInteger(p.fileRevision)||Number(p.fileRevision)<0))throw new TeamFileError('invalid',400);
 return {action,p};
}
