import {isCompanyLogoBackground, type CompanyLogoBackground} from "./company-logo-background";
import {SCHOOL_SUBJECTS, isSchoolSubject, schoolSubjectIds, type SchoolSubject} from './school-subjects';
/** Explicit institutional metadata; an education topic alone never creates a school. */
export const SCHOOL_KINDS = ['university', 'academy', 'vocational', 'training'] as const;
export const COURSE_KINDS = ['degree', 'vocational', 'workshop', 'short'] as const;
export type SchoolKind = typeof SCHOOL_KINDS[number];
export type SchoolCourse = {
  id: string; title: string; kind: typeof COURSE_KINDS[number]; duration: string;
  languages: string; qualification: string; format: 'onsite' | 'online' | 'hybrid';
  applicationUrl: string;
};
export type SchoolDetails = {logoBackground?: CompanyLogoBackground; kind: SchoolKind; subjects: string; subjectIds?: SchoolSubject[]; cover: string; images: string[]; showreel: string; courses: SchoolCourse[]};
export const emptySchool = (): SchoolDetails => ({kind: 'academy', subjects: '', subjectIds: [], cover: '', images: [], showreel: '', courses: []});
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
export function schoolExternalUrl(v: unknown): string | null {
  if (!text(v, 2048)) return null;
  if (!v.trim()) return '';
  try { const url = new URL(v.trim()); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; }
}
/** Return undefined for invalid input, null only for an explicit opt-out. */
export function parseSchool(v: unknown): SchoolDetails | null | undefined {
  if (v === null) return null;
  if (!record(v) || !SCHOOL_KINDS.includes(v.kind as SchoolKind) || !text(v.subjects, 500)
    || !text(v.cover, 2048) || !Array.isArray(v.images) || v.images.length > 8
    || v.images.some(image => !text(image, 2048) || !image.trim()) || !Array.isArray(v.courses) || v.courses.length > 30) return undefined;
  if (Object.hasOwn(v, 'logoBackground') && !isCompanyLogoBackground(v.logoBackground)) return undefined;
  if (Object.hasOwn(v, 'subjectIds') && (!Array.isArray(v.subjectIds) || v.subjectIds.length > SCHOOL_SUBJECTS.length || v.subjectIds.some(id => !isSchoolSubject(id)))) return undefined;
  const showreel = schoolExternalUrl(v.showreel);
  if (showreel === null) return undefined;
  const courses: SchoolCourse[] = [];
  const ids = new Set<string>();
  for (const course of v.courses) {
    if (!record(course) || !text(course.id, 60) || !/^[a-zA-Z0-9-]{1,60}$/.test(course.id) || ids.has(course.id)
      || !text(course.title, 180) || !course.title.trim() || !COURSE_KINDS.includes(course.kind as SchoolCourse['kind'])
      || !text(course.duration, 120) || !text(course.languages, 160) || !text(course.qualification, 180)
      || !['onsite', 'online', 'hybrid'].includes(String(course.format))) return undefined;
    const applicationUrl = schoolExternalUrl(course.applicationUrl);
    if (applicationUrl === null) return undefined;
    ids.add(course.id);
    courses.push({id: course.id, title: course.title.trim(), kind: course.kind as SchoolCourse['kind'], duration: course.duration.trim(), languages: course.languages.trim(), qualification: course.qualification.trim(), format: course.format as SchoolCourse['format'], applicationUrl});
  }
  const images = [...new Set((v.images as string[]).map(s => s.trim()))];
  if (new Set([v.cover.trim(), ...images].filter(Boolean)).size > 8) return undefined;
  const result = {...(isCompanyLogoBackground(v.logoBackground) ? {logoBackground: v.logoBackground} : {}), ...(Object.hasOwn(v, 'subjectIds') ? {subjectIds: schoolSubjectIds(v.subjectIds)} : {}), kind: v.kind as SchoolKind, subjects: v.subjects.trim(), cover: v.cover.trim(), images, showreel, courses};
  return new TextEncoder().encode(JSON.stringify(result)).length <= 60_000 ? result : undefined;
}
export function schoolImages(school: SchoolDetails): string[] { return [...new Set([school.cover, ...school.images].filter(Boolean))]; }
