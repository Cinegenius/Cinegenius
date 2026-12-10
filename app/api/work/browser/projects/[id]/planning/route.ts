import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {workingBody, workingQuery, workingFailure, workingShape} from '@/lib/work-team-working-api';
import {teamFileJSON, TeamFileError} from '@/lib/work-team-file-api';
import {teamFileKey, teamFileUUID} from '@/lib/work-team-files';
import {workspacePlanningRPC, workspacePlanningParticipants} from '@/lib/workspace-planning-server';
import {planningKind, planningInput} from '@/lib/workspace-planning-validation';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, {params}: Context) {
  try {
    const c = await browserWorkingCaller(request); if (c instanceof NextResponse) return c;
    const {id} = await params;
    const q = workingQuery(request, ['kind', 'cursor', 'view']), kind = q.get('kind'), cursor = q.get('cursor');
    if (q.has('view')) {
      if (!teamFileUUID(id) || q.get('view') !== 'participants' || q.has('kind') || q.has('cursor')) throw new TeamFileError('invalid', 400);
      return teamFileJSON(await workspacePlanningParticipants(c, id));
    }
    if (!teamFileUUID(id) || !planningKind(kind) || cursor !== null && !teamFileUUID(cursor)) throw new TeamFileError('invalid', 400);
    return teamFileJSON(await workspacePlanningRPC(c, id, 'list', {kind, cursor}));
  } catch (e) { return workingFailure(e); }
}
export async function POST(request: Request, {params}: Context) {
  try {
    const c = await browserWorkingCaller(request, true); if (c instanceof NextResponse) return c;
    const {id} = await params; if (!teamFileUUID(id)) throw new TeamFileError('invalid', 400);
    const body = await workingBody(request, c.userId, ['action', 'p']);
    if (typeof body.action !== 'string' || !/^(save|remove)_(detail|task|event)$/.test(body.action)) throw new TeamFileError('invalid', 400);
    const save = body.action.startsWith('save_'), kind = body.action.split('_')[1];
    const p = workingShape(body.p, save ? ['key', 'id', 'revision', 'input'] : ['key', 'id', 'revision']);
    if (!planningKind(kind) || !teamFileKey(p.key) || !teamFileUUID(p.id) || !Number.isSafeInteger(p.revision) || Number(p.revision) < (save ? 0 : 1) || Number(p.revision) > 2147483647 || save && !planningInput(kind, p.input)) throw new TeamFileError('invalid', 400);
    return teamFileJSON(await workspacePlanningRPC(c, id, body.action, p));
  } catch (e) { return workingFailure(e); }
}
