import type {WorkspaceBrowserProject} from './workspace-browser-types';

/** Private project decisions, never bookings, offers or availability promises. */
export type WorkspacePlanningKind = 'detail' | 'task' | 'event';
export type WorkspacePlanningDeadline =
  | {kind: 'date'; date: string; timeZone: string}
  | {kind: 'instant'; at: string; timeZone: string};
/** All-day endDate is exclusive; timed instants are canonical UTC ISO strings. */
export type WorkspacePlanningTime =
  | {kind: 'allDay'; startDate: string; endDate: string; timeZone: string}
  | {kind: 'timed'; startsAt: string; endsAt: string; timeZone: string};
export type WorkspacePlanningDetailInput = {
  status: 'shortlisted' | 'selected' | 'rejected' | null;
  department: string | null;
  functionName: string | null;
  /** Inclusive civil dates. Null means unspecified, never today's date. */
  deployment: {startDate: string; endDate: string} | null;
  quantity: number | null;
  /** Decimal major-unit amount; preserve precision, no currency conversion. */
  estimatedCost: {amount: string; currency: string} | null;
  responsibleUserId: string | null;
};
export type WorkspacePlanningTaskInput = {
  title: string;
  note: string;
  status: 'open' | 'inProgress' | 'done' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  assigneeUserId: string | null;
  due: WorkspacePlanningDeadline | null;
  referenceIds: string[];
  fileIds: string[];
};
export type WorkspacePlanningEventInput = {
  title: string;
  note: string;
  eventType: 'scouting' | 'meeting' | 'shootDay';
  time: WorkspacePlanningTime;
  referenceIds: string[];
};
export type WorkspacePlanningDetail = WorkspacePlanningDetailInput & {id: string; revision: number};
export type WorkspacePlanningTask = WorkspacePlanningTaskInput & {id: string; revision: number};
export type WorkspacePlanningEvent = WorkspacePlanningEventInput & {id: string; revision: number};
export type WorkspacePlanningRecords = {detail: WorkspacePlanningDetail; task: WorkspacePlanningTask; event: WorkspacePlanningEvent};
export type WorkspacePlanningParticipants = {
  project: WorkspaceBrowserProject;
  canEdit: boolean;
  participants: {userId: string; displayName: string | null}[];
};
export type WorkspacePlanningPage<K extends WorkspacePlanningKind> = {
  project: WorkspaceBrowserProject;
  canEdit: boolean;
  items: WorkspacePlanningRecords[K][];
  nextCursor: string | null;
};
type Project = Pick<WorkspaceBrowserProject, 'id'>;
type Revision = {id: string; revision: number};
export type WorkspacePlanningClient = {
  participants(project: Project): Promise<WorkspacePlanningParticipants>;
  list<K extends WorkspacePlanningKind>(project: Project, kind: K, options?: {cursor?: string}): Promise<WorkspacePlanningPage<K>>;
  /** id is the existing reference ID; revision 0 creates its first details. */
  saveDetail(project: Project, reference: Revision, input: WorkspacePlanningDetailInput): Promise<WorkspacePlanningDetail>;
  createTask(project: Project, input: WorkspacePlanningTaskInput): Promise<WorkspacePlanningTask>;
  updateTask(project: Project, task: Revision, input: WorkspacePlanningTaskInput): Promise<WorkspacePlanningTask>;
  createEvent(project: Project, input: WorkspacePlanningEventInput): Promise<WorkspacePlanningEvent>;
  updateEvent(project: Project, event: Revision, input: WorkspacePlanningEventInput): Promise<WorkspacePlanningEvent>;
  remove(project: Project, kind: WorkspacePlanningKind, item: Revision): Promise<void>;
  dispose(): void;
};
