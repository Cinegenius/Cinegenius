import {NextResponse} from 'next/server';
import {browserWorkingCaller,browserProjectStorage,browserTransfer,browserInspectManifest,browserValidateSource} from '@/lib/workspace-browser-server';
import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {TEAM_FILE_HEADERS,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string;fileId:string}>}){try{
 const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;const {id,fileId}=await params,q=workingQuery(request,['version','revision','asset']),versionId=q.get('version'),revision=Number(q.get('revision')),assetId=q.get('asset');
 if(!teamFileUUID(id)||!teamFileUUID(fileId)||!teamFileUUID(versionId)||!Number.isSafeInteger(revision)||revision<1||assetId!==null&&!teamFileUUID(assetId))throw new TeamFileError('invalid',400);
 const teamId=await browserProjectStorage(c,id),r=await browserTransfer(id).read(c,{teamId,fileId,versionId,revision,assetId});
 if(assetId===null){try{browserInspectManifest(r.bytes);}catch{throw new TeamFileError('invalid',400);}}
 else if(r.object.mime==='application/vnd.cinegenius.floorplan+json')browserValidateSource('plans',r.bytes);
 else if(r.object.mime==='application/vnd.cinegenius.shotmaker+json')browserValidateSource('shotmaker',r.bytes);
 else throw new TeamFileError('invalid',400);
 // Full verification completes before any private byte is released. Stream the
 // bounded immutable result so provider response-payload limits cannot cut scans.
 let offset=0;const stream=new ReadableStream<Uint8Array>({pull(controller){if(offset>=r.bytes.length){controller.close();return;}const end=Math.min(offset+64*1024,r.bytes.length);controller.enqueue(new Uint8Array(r.bytes.subarray(offset,end)));offset=end;}});
 return new NextResponse(stream,{headers:{...TEAM_FILE_HEADERS,'Content-Type':r.object.mime,'Content-Disposition':'attachment; filename="'+(assetId??'working-document')+'"','X-Team-File-Version':versionId,'X-Team-File-Revision':String(revision),'X-Team-Content-SHA256':r.object.sha256,'X-Team-Account':c.userId,'X-Team-Id':teamId,'X-Workspace-Project':id,'X-Team-File-Size':String(r.bytes.length),...(assetId?{'X-Team-Asset-Id':assetId}:{})}});
}catch(e){return workingFailure(e);}}
