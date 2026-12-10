import {WorkspaceBrowserError, readWorkspaceBrowserProject} from './workspace-browser-client';
import {teamFileUUID} from './work-team-files';
import {planningAccount, planningInput, planningItem, planningKeys, planningKind, planningRecord} from './workspace-planning-validation';
import type {WorkspacePlanningClient, WorkspacePlanningKind, WorkspacePlanningRecords, WorkspacePlanningPage} from './workspace-planning-types';
export type * from './workspace-planning-types';

type Row = Record<string, unknown>;
const invalid = (): never => { throw new WorkspaceBrowserError('invalid', 400); };
// Object property order is not a new user intent after an uncertain reply.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (planningRecord(value)) return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value) ?? 'null';
}
export function createWorkspacePlanningClient(options: {
  accountId: string; assertCurrent: () => void; signal: AbortSignal; origin?: string; fetch?: typeof fetch;
}): WorkspacePlanningClient {
  const {accountId} = options;
  if (!planningAccount(accountId)) return invalid();
  const origin = new URL(options.origin ?? window.location.origin).origin, fetcher = options.fetch ?? fetch;
  const controller = new AbortController(), signal = AbortSignal.any([options.signal, controller.signal]);
  const intents = new Map<string, {key: string; id: string}>(), busy = new Set<string>(), generations = new Map<string, number>();
  function current() { if (signal.aborted) throw new WorkspaceBrowserError('accountChanged', 401); options.assertCurrent(); }
  function dispose() { controller.abort(); intents.clear(); busy.clear(); generations.clear(); options.signal.removeEventListener('abort', dispose); }
  options.signal.addEventListener('abort', dispose, {once: true});
  const base = (id: string) => { if (!teamFileUUID(id)) return invalid(); return '/api/work/browser/projects/' + id + '/planning'; };
  const advance = (scope: string) => { const value = (generations.get(scope) ?? 0) + 1; generations.set(scope, value); return value; };
  async function request(path: string, init: RequestInit = {}): Promise<Row> {
    current(); const url = new URL(path, origin); if (url.origin !== origin) return invalid();
    let response: Response;
    try {
      response = await fetcher(url, {...init, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]), headers: {'X-Team-Account': accountId, ...init.headers}});
    } catch { current(); throw new WorkspaceBrowserError(); }
    current(); if (response.redirected || response.url !== url.href) throw new WorkspaceBrowserError();
    if (Number(response.headers.get('content-length')) > 2097152) throw new WorkspaceBrowserError('tooLarge', 413);
    const reader = response.body?.getReader(); if (!reader) throw new WorkspaceBrowserError();
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      for (;;) { const part = await reader.read(); current(); if (part.done) break; size += part.value.length; if (size > 2097152) { await reader.cancel(); throw new WorkspaceBrowserError('tooLarge', 413); } chunks.push(part.value); }
    } catch (e) { current(); if (e instanceof WorkspaceBrowserError) throw e; throw new WorkspaceBrowserError(); }
    const bytes = new Uint8Array(size); let at = 0; for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
    let data: unknown; try { data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); } catch { throw new WorkspaceBrowserError(); }
    current(); if (!response.ok) throw new WorkspaceBrowserError(planningRecord(data) && typeof data.code === 'string' ? data.code : 'unavailable', response.status);
    if (!planningRecord(data) || data.version !== 1 || data.accountId !== accountId || data.format !== 'cinegenius.workspace-planning') return invalid();
    return data;
  }
  function envelope(data: Row, projectId: string, keys: string[]) {
    if (!planningKeys(data, ['version', 'accountId', 'format', 'project', 'canEdit', ...keys]) || typeof data.canEdit !== 'boolean') return invalid();
    const project = readWorkspaceBrowserProject(data.project);
    if (project.id !== projectId) return invalid(); return project;
  }
  async function mutate<K extends WorkspacePlanningKind>(projectId: string, kind: K, action: 'save' | 'remove', item: {id: string; revision: number} | null, input?: unknown): Promise<WorkspacePlanningRecords[K] | null> {
    current(); const path = base(projectId);
    if (!planningKind(kind) || item && (!teamFileUUID(item.id) || !Number.isSafeInteger(item.revision) || item.revision < (action === 'save' ? 0 : 1)) || action === 'save' && !planningInput(kind, input) || action === 'remove' && !item) return invalid();
    const scope = projectId + ':' + kind;
    if (busy.has(scope)) throw new WorkspaceBrowserError('busy', 429);
    const intent = canonical({projectId, kind, action, item, input});
    const receipt = intents.get(intent) ?? {key: crypto.randomUUID(), id: item?.id ?? crypto.randomUUID()};
    intents.set(intent, receipt); busy.add(scope); advance(scope);
    try {
      const p = {key: receipt.key, id: receipt.id, revision: item?.revision ?? 0, ...(action === 'save' ? {input} : {})};
      const data = await request(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({version: 1, accountId, action: action + '_' + kind, p})});
      envelope(data, projectId, action === 'save' ? ['kind', 'item'] : ['removed']);
      if (action === 'remove') { if (data.removed !== true) return invalid(); intents.delete(intent); return null; }
      if (data.kind !== kind || !planningItem(kind, data.item) || data.item.id !== receipt.id) return invalid();
      intents.delete(intent); return data.item;
    } finally { advance(scope); busy.delete(scope); }
  }
  async function save<K extends WorkspacePlanningKind>(projectId: string, kind: K, item: {id: string; revision: number} | null, input: unknown) {
    const result = await mutate(projectId, kind, 'save', item, input); if (!result) return invalid(); return result;
  }
  return {
    async participants(project) {
      const scope = project.id + ':participants', generation = advance(scope);
      const data = await request(base(project.id) + '?view=participants');
      if (generations.get(scope) !== generation) throw new WorkspaceBrowserError('changed', 409);
      const currentProject = envelope(data, project.id, ['participants']);
      if (!Array.isArray(data.participants) || data.participants.length > 100 || !data.participants.every(v => planningRecord(v) && planningKeys(v, ['userId', 'displayName']) && planningAccount(v.userId) && (v.displayName === null || typeof v.displayName === 'string' && v.displayName.length <= 500))) return invalid();
      const participants = data.participants as {userId: string; displayName: string | null}[];
      if (new Set(participants.map(v => v.userId)).size !== participants.length) return invalid();
      return {project: currentProject, canEdit: data.canEdit as boolean, participants};
    },
    async list<K extends WorkspacePlanningKind>(project: {id: string}, kind: K, options: {cursor?: string} = {}): Promise<WorkspacePlanningPage<K>> {
      if (!planningKind(kind) || options.cursor !== undefined && !teamFileUUID(options.cursor)) return invalid();
      const scope = project.id + ':' + kind, generation = advance(scope), q = new URLSearchParams({kind});
      if (options.cursor) q.set('cursor', options.cursor);
      const data = await request(base(project.id) + '?' + q);
      if (generations.get(scope) !== generation) throw new WorkspaceBrowserError('changed', 409);
      const currentProject = envelope(data, project.id, ['kind', 'items', 'nextCursor']);
      if (data.kind !== kind || !Array.isArray(data.items) || data.items.length > 50 || !data.items.every(v => planningItem(kind, v)) || data.nextCursor !== null && !teamFileUUID(data.nextCursor)) return invalid();
      const items = data.items as WorkspacePlanningRecords[K][];
      if (new Set(items.map(v => v.id)).size !== items.length || items.some((v, i) => (i > 0 && v.id <= items[i - 1].id) || options.cursor !== undefined && v.id <= options.cursor) || data.nextCursor !== null && (items.length !== 50 || data.nextCursor !== items.at(-1)?.id)) return invalid();
      return {project: currentProject, canEdit: data.canEdit as boolean, items, nextCursor: data.nextCursor as string | null};
    },
    saveDetail: (p, r, input) => save(p.id, 'detail', r, input),
    createTask: (p, input) => save(p.id, 'task', null, input),
    updateTask: (p, r, input) => save(p.id, 'task', r, input),
    createEvent: (p, input) => save(p.id, 'event', null, input),
    updateEvent: (p, r, input) => save(p.id, 'event', r, input),
    async remove(p, kind, item) { await mutate(p.id, kind, 'remove', item); },
    dispose,
  };
}
