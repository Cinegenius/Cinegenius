import {NextResponse} from 'next/server';
import {workspaceBrowserCaller} from '@/lib/workspace-browser-access-server';
import {teamFileFailure, teamFileJSON, TeamFileError} from '@/lib/work-team-file-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Eligibility only. No reads or writes to private projects, teams or files. */
export async function GET(request: Request) {
  try {
    const caller = await workspaceBrowserCaller(request);
    if (caller instanceof NextResponse) return caller;
    if (new URL(request.url).search) throw new TeamFileError('invalid', 400);
    return teamFileJSON({version: 1, accountId: caller.userId, enabled: true});
  } catch (error) {
    return teamFileFailure(error);
  }
}
