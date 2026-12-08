import {departments} from './departments';
/** Optional self-description, never a qualification or a verification flag. */
export const CAREER_STAGES = ['none', 'student', 'training', 'entry'] as const;
export type CareerStage = typeof CAREER_STAGES[number];
export function isCareerStage(v: unknown): v is CareerStage { return typeof v === 'string' && (CAREER_STAGES as readonly string[]).includes(v); }
const record = (v: unknown): Record<string, unknown> | null => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
export function careerStageFromCrew(v: unknown): CareerStage { const stage = record(v)?.careerStage; return isCareerStage(stage) ? stage : 'none'; }
export function hasInvalidCareerStage(v: unknown): boolean {
  const value = record(v);
  return !!value && ((Object.hasOwn(value,'careerStage') && !isCareerStage(value.careerStage)) ||
    (Object.hasOwn(value,'careerDepartments') && (!Array.isArray(value.careerDepartments) || value.careerDepartments.length > departments.length || value.careerDepartments.some(id => !departments.some(dept => dept.id === id)))));
}
export function isLearningStage(v: unknown): boolean { return isCareerStage(v) && v !== 'none'; }
export function careerDepartmentIds(v: unknown): string[] {
  const value = record(v);
  return isLearningStage(value?.careerStage) && Array.isArray(value?.careerDepartments)
    ? [...new Set(value.careerDepartments.filter((id): id is string => typeof id === 'string' && departments.some(dept => dept.id === id)))] : [];
}
export function careerDepartmentLabels(v: unknown): string[] {
  return careerDepartmentIds(v).map(id => departments.find(dept => dept.id === id)!.label);
}
export function preserveCareerStage(previous: unknown, next: unknown): unknown {
  if (hasInvalidCareerStage(next)) throw new TypeError('Invalid career stage');
  const incoming = record(next);
  const stage = incoming && Object.hasOwn(incoming,'careerStage') ? incoming.careerStage : careerStageFromCrew(previous);
  if (!incoming && !isLearningStage(stage)) return next;
  const value = {...incoming}; delete value.careerStage; delete value.careerDepartments;
  if (isLearningStage(stage)) {
    value.careerStage = stage;
    const ids = careerDepartmentIds({...record(previous), ...incoming, careerStage: stage});
    if (ids.length) value.careerDepartments = ids;
  }
  return value;
}
