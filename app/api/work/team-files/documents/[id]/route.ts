import {NextRequest,NextResponse} from 'next/server';
import {teamDocumentCaller} from '@/lib/work-team-document-api';
import {teamFileFailure,TEAM_FILE_HEADERS,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileDownload} from '@/lib/work-team-file-server';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
 try {
  // Current account is a header, never a copied download URL's account query.
  const caller=await teamDocumentCaller(request);if(caller instanceof NextResponse)return caller;
  const {id}=await params,query=request.nextUrl.searchParams,teamId=query.get('team'),versionId=query.get('version'),revision=query.get('revision');
  if(!teamFileUUID(id)||!teamFileUUID(teamId)||!teamFileUUID(versionId)||!revision||!/^\d{1,10}$/.test(revision)||!Number.isSafeInteger(Number(revision))||Number(revision)<1||query.getAll('team').length!==1||query.getAll('version').length!==1||query.getAll('revision').length!==1)throw new TeamFileError('invalid',400);
  const {bytes,file}=await teamFileDownload(caller,teamId,id,{versionId,revision:Number(revision)},true);
  let offset=0;const stream=new ReadableStream<Uint8Array>({pull(controller){if(offset>=bytes.length){controller.close();return;}const end=Math.min(offset+64*1024,bytes.length);controller.enqueue(new Uint8Array(bytes.subarray(offset,end)));offset=end;}});
  return new Response(stream,{headers:{...TEAM_FILE_HEADERS,'Content-Type':file.mime,'Content-Disposition':`attachment; filename="document"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}`,'Content-Security-Policy':"default-src 'none'; sandbox",'X-Team-Account':caller.userId,'X-Team-Id':teamId,'X-Team-File-Version':file.versionId,'X-Team-File-Revision':String(file.revision),'X-Team-File-Size':String(file.size),'X-Team-File-SHA256':file.sha256}});
 }catch(error){return teamFileFailure(error);}
}
