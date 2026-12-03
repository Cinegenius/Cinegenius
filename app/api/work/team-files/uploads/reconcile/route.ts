import {NextRequest,NextResponse} from 'next/server';
import {teamFileCaller,teamFileBody,teamFileFailure,teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileReconcileRequest,teamFileReconcile} from '@/lib/work-team-file-reconcile';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=15;

/** POST keeps the original request key out of query logs; this performs reads only. */
export async function POST(request:NextRequest) {
 const caller=await teamFileCaller(request,true);if(caller instanceof NextResponse)return caller;
 try {
  if(process.env.WORK_TEAM_FILES_RECONCILE_V2_ENABLED!=='true')throw new TeamFileError();
  const body=teamFileReconcileRequest(await teamFileBody(request),caller.userId);
  return teamFileJSON(await teamFileReconcile(caller,body));
 }catch(error){return teamFileFailure(error);}
}
