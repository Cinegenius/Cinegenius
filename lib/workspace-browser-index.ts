import {WorkspaceEditError} from './browser-workspace-document';
import {workspaceProjectGroups} from './workspace-browser-view';
import type {WorkspaceBrowserClient} from './workspace-browser-types';
import type {WorkspaceProjectClient} from './workspace-project-types';
type Team = {id: string; name: string; status: 'active' | 'invited'; role?: 'admin' | 'member'};
/** Shared by the normal initial load and the retained native reader's resume. */
export async function loadWorkspaceIndex(accountId: string, client: WorkspaceBrowserClient, projects: WorkspaceProjectClient, assertCurrent: () => void) {
  const response = await fetch('/api/work/teams', {cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(20000), headers: {'X-Team-Account': accountId}});
  assertCurrent();
  if (!response.ok) throw Object.assign(new Error('teams'), {status: response.status});
  const value = await response.json(); assertCurrent();
  if (value.accountId !== accountId || !Array.isArray(value.teams)) throw new WorkspaceEditError('invalid');
  const teams: Team[] = value.teams.filter((item: Team) => typeof item.id === 'string' && typeof item.name === 'string' && ['active', 'invited'].includes(item.status));
  const [mine, collaborative, invitations, ...teamProjects] = await Promise.all([
    client.listProjects('mine'), client.listProjects('project'), projects.invitations(),
    ...teams.filter(team => team.status === 'active').map(team => client.listProjects('team', team.id)),
  ]);
  assertCurrent();
  const all = [...mine, ...collaborative, ...teamProjects.flat()]; workspaceProjectGroups(all);
  return {teams, projects: all, invitations};
}
