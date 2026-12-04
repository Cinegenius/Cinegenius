import {NextRequest,NextResponse} from 'next/server';
import {teamFileCaller,teamFileFailure,TEAM_FILE_HEADERS,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
import {teamFileDownload} from '@/lib/work-team-file-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
 const caller=await teamFileCaller(request,false,true);if(caller instanceof NextResponse)return caller;
 try {
  const {id}=await params,team=request.nextUrl.searchParams.get('team');
  if(!teamFileUUID(team)||!teamFileUUID(id))throw new TeamFileError('notFound',404);
  const {bytes,file}=await teamFileDownload(caller,team,id);
  // Stream a bounded, verified private document; avoid Vercel's buffered response cap.
  let offset=0;const stream=new ReadableStream<Uint8Array>({pull(controller){if(offset>=bytes.length){controller.close();return;}const next=Math.min(offset+64*1024,bytes.length);controller.enqueue(new Uint8Array(bytes.subarray(offset,next)));offset=next;}});
  return new Response(stream,{headers:{...TEAM_FILE_HEADERS,'Content-Type':file.mime,'Content-Disposition':`attachment; filename="document"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}`,'Content-Security-Policy':"default-src 'none'; sandbox",'X-Team-Account':caller.userId,'X-Team-Id':team,'X-Team-File-Version':file.versionId,'X-Team-File-Size':String(file.size),'X-Team-File-SHA256':file.sha256}});
 }catch(error){return teamFileFailure(error);}
}
