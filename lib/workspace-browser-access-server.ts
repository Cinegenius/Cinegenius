import 'server-only';
import {NextResponse} from 'next/server';
import {canUseWorkspaceBrowser} from './workspace-browser-access';
import {teamFileCaller, teamFileFailure, TeamFileError} from './work-team-file-api';

/** Reuse the verified current session, account header, origin and rate checks.
 * Native and existing Team routes retain their independent access contracts. */
export async function workspaceBrowserCaller(request: Request, mutation = false) {
  const caller = await teamFileCaller(request, mutation, false, true);
  if (caller instanceof NextResponse) return caller;
  if (!canUseWorkspaceBrowser(caller.userId, process.env.WORKSPACE_BROWSER_USER_IDS)) {
    return teamFileFailure(new TeamFileError('notAllowed', 403));
  }
  return caller;
}
