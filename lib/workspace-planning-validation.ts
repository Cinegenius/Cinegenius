import {isCurrencyCode} from './currency';
import {teamFileUUID} from './work-team-files';
import type {WorkspacePlanningKind, WorkspacePlanningRecords} from './workspace-planning-types';

type Row = Record<string, unknown>;
export const planningRecord = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v);
export const planningKeys = (v: Row, keys: string[]) => Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
export const planningKind = (v: unknown): v is WorkspacePlanningKind => v === 'detail' || v === 'task' || v === 'event';
export const planningAccount = (v: unknown): v is string => typeof v === 'string' && /^user_[A-Za-z0-9]{1,128}$/.test(v);
const text = (v: unknown, max: number, multiline = false): v is string => typeof v === 'string' && v.length <= max && !(multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(v);
const optionalText = (v: unknown) => v === null || text(v, 120) && v.length > 0 && v.trim() === v;
const ids = (v: unknown) => Array.isArray(v) && v.length <= 50 && v.every(teamFileUUID) && new Set(v).size === v.length;
export function planningDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00.000Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
export function planningInstant(v: unknown): v is string {
  if (typeof v !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)) return false;
  const d = new Date(v); return Number.isFinite(d.getTime()) && d.toISOString() === v;
}
export function planningTimeZone(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 80 || !(v === 'UTC' || /^[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+)+$/.test(v))) return false;
  try { new Intl.DateTimeFormat('en', {timeZone: v}); return true; } catch { return false; }
}
function deadline(v: unknown): boolean {
  return v === null || planningRecord(v) && planningTimeZone(v.timeZone) && (
    v.kind === 'date' && planningKeys(v, ['kind', 'date', 'timeZone']) && planningDate(v.date) ||
    v.kind === 'instant' && planningKeys(v, ['kind', 'at', 'timeZone']) && planningInstant(v.at));
}
function time(v: unknown): boolean {
  return planningRecord(v) && planningTimeZone(v.timeZone) && (
    v.kind === 'allDay' && planningKeys(v, ['kind', 'startDate', 'endDate', 'timeZone']) && planningDate(v.startDate) && planningDate(v.endDate) && v.endDate > v.startDate ||
    v.kind === 'timed' && planningKeys(v, ['kind', 'startsAt', 'endsAt', 'timeZone']) && planningInstant(v.startsAt) && planningInstant(v.endsAt) && v.endsAt > v.startsAt);
}
/** Closed schema shared by request and response validation; no silent defaults. */
export function planningInput(kind: WorkspacePlanningKind, v: unknown): boolean {
  if (!planningRecord(v)) return false;
  if (kind === 'detail') return planningKeys(v, ['status', 'department', 'functionName', 'deployment', 'quantity', 'estimatedCost', 'responsibleUserId']) &&
    [null, 'shortlisted', 'selected', 'rejected'].includes(v.status as null | string) && optionalText(v.department) && optionalText(v.functionName) &&
    (v.deployment === null || planningRecord(v.deployment) && planningKeys(v.deployment, ['startDate', 'endDate']) && planningDate(v.deployment.startDate) && planningDate(v.deployment.endDate) && v.deployment.endDate >= v.deployment.startDate) &&
    (v.quantity === null || Number.isSafeInteger(v.quantity) && Number(v.quantity) > 0 && Number(v.quantity) <= 1000000) &&
    (v.estimatedCost === null || planningRecord(v.estimatedCost) && planningKeys(v.estimatedCost, ['amount', 'currency']) && typeof v.estimatedCost.amount === 'string' && /^(0|[1-9]\d{0,11})(\.\d{1,6})?$/.test(v.estimatedCost.amount) && isCurrencyCode(v.estimatedCost.currency)) &&
    (v.responsibleUserId === null || planningAccount(v.responsibleUserId));
  const common = text(v.title, 160) && v.title.length > 0 && v.title.trim() === v.title && text(v.note, 4000, true) && ids(v.referenceIds);
  if (kind === 'task') return common && planningKeys(v, ['title', 'note', 'status', 'priority', 'assigneeUserId', 'due', 'referenceIds', 'fileIds']) &&
    typeof v.status === 'string' && ['open', 'inProgress', 'done', 'cancelled'].includes(v.status) && typeof v.priority === 'string' && ['low', 'normal', 'high', 'urgent'].includes(v.priority) &&
    (v.assigneeUserId === null || planningAccount(v.assigneeUserId)) && deadline(v.due) && ids(v.fileIds);
  return common && planningKeys(v, ['title', 'note', 'eventType', 'time', 'referenceIds']) &&
    typeof v.eventType === 'string' && ['scouting', 'meeting', 'shootDay'].includes(v.eventType) && time(v.time);
}
export function planningItem<K extends WorkspacePlanningKind>(kind: K, v: unknown): v is WorkspacePlanningRecords[K] {
  if (!planningRecord(v) || !teamFileUUID(v.id) || !Number.isSafeInteger(v.revision) || Number(v.revision) < 1) return false;
  const input = {...v}; delete input.id; delete input.revision;
  return planningInput(kind, input);
}
