import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError, type TeamFileCaller} from './work-team-file-api';
import {resolveProjectSources} from './workspace-project-server';
import {planningAccount} from './workspace-planning-validation';

export async function workspacePlanningRPC(c: TeamFileCaller, projectId: string, action: string, p: Record<string, unknown>) {
  const {data, error} = await db.rpc('workspace_team_file_browser_planning_v1', {
    p_actor: c.userId, p_session_hash: c.sessionHash, p_project: projectId, p_action: action, p,
  });
  if (error) {
    const status = error.code === 'PT404' ? 404 : error.code === '42501' ? 403 : error.code === 'PT413' ? 413 :
      ['PT409', '55P03', '23505'].includes(error.code ?? '') ? 409 :
      ['22023', '22P02', '23514', '23502', '23503'].includes(error.code ?? '') ? 400 : 503;
    throw new TeamFileError(status === 409 ? 'changed' : status === 403 ? 'notAllowed' : status === 404 ? 'notFound' : status === 413 ? 'tooLarge' : status === 400 ? 'invalid' : 'unavailable', status);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.version !== 1 || data.accountId !== c.userId || data.format !== 'cinegenius.workspace-planning') throw new TeamFileError();
  return data as Record<string, unknown>;
}

export async function workspacePlanningParticipants(c: TeamFileCaller, projectId: string) {
  const first = await workspacePlanningRPC(c, projectId, 'participants', {});
  if (!Array.isArray(first.participants) || first.participants.length > 100 || !first.participants.every(planningAccount)) throw new TeamFileError();
  const sources = await resolveProjectSources(c, first.participants.map(userId => ({kind: 'crew', sourceId: userId})));
  const fresh = await workspacePlanningRPC(c, projectId, 'participants', {});
  if (JSON.stringify(fresh.participants) !== JSON.stringify(first.participants)) throw new TeamFileError('changed', 409);
  return {...fresh, participants: first.participants.map(userId => ({userId, displayName: sources.get('crew:' + userId)?.title ?? null}))};
}
