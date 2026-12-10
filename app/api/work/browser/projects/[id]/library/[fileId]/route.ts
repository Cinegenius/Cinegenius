import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {browserLibraryDownload} from '@/lib/workspace-browser-library-server';
import {TEAM_FILE_HEADERS,TeamFileError,teamFileFailure} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
export async function GET(request:Request,{params}:{params:Promise<{id:string;fileId:string}>}){try{
 const q=new URL(request.url).searchParams;
 if([...q.keys()].some(k=>!['account','image','version','revision'].includes(k)))throw new TeamFileError('invalid',400);
 // Image tags cannot set custom headers. Account remains an exact equality
 // claim against the real authenticated caller, never an authentication token.
 const headers=new Headers(request.headers);if(!headers.has('X-Team-Account')&&q.has('account'))headers.set('X-Team-Account',q.get('account')!);
 const c=await browserWorkingCaller(new Request(request,{headers}));if(c instanceof NextResponse)return c;
 const{id,fileId}=await params;if(!teamFileUUID(id)||!teamFileUUID(fileId))throw new TeamFileError('invalid',400);
 const image=q.get('image')==='true',versionId=q.get('version'),revision=Number(q.get('revision'));
 if(q.has('image')&&!image||!image&&(!teamFileUUID(versionId)||!Number.isSafeInteger(revision)||revision<1))throw new TeamFileError('invalid',400);
 const {bytes,file}=await browserLibraryDownload(c,id,fileId,image?undefined:{versionId:versionId!,revision});
 if(image&&!['image/jpeg','image/png','image/webp'].includes(file.mime))throw new TeamFileError('notFound',404);
 let at=0;const body=new ReadableStream<Uint8Array>({pull(controller){if(at>=bytes.length){controller.close();return;}const end=Math.min(bytes.length,at+65536);controller.enqueue(new Uint8Array(bytes.subarray(at,end)));at=end;}});
 return new Response(body,{headers:{...TEAM_FILE_HEADERS,'Content-Type':file.mime,'Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':`${image?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,'X-Team-Account':c.userId,'X-Workspace-Project':id,'X-Team-File-Id':file.id,'X-Team-File-Version':file.versionId,'X-Team-File-Revision':String(file.revision),'X-Team-File-Size':String(file.size),'X-Team-Content-SHA256':file.sha256}});
}catch(e){return teamFileFailure(e);}}
