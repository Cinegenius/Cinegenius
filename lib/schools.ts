import {isCompanyLogoBackground, type CompanyLogoBackground} from "./company-logo-background";
import {SCHOOL_SUBJECTS, isSchoolSubject, schoolSubjectIds, type SchoolSubject} from './school-subjects';
/** Explicit institutional metadata; an education topic alone never creates a school. */
export const SCHOOL_KINDS = ['university', 'academy', 'vocational', 'training'] as const;
export const COURSE_KINDS = ['degree', 'vocational', 'workshop', 'short'] as const;
export type SchoolKind = typeof SCHOOL_KINDS[number];
export const courseFields = {start:10, end:10, venue:160, price:80, places:80, experience:160, equipment:250, teacher:160, description:1800} as const;
export type SchoolMedium = {url:string; title:string; video:boolean};
export type SchoolCourse = Partial<Record<keyof typeof courseFields, string>> & {
  id: string; title: string; kind: typeof COURSE_KINDS[number]; duration: string;
  languages: string; qualification: string; format: 'onsite' | 'online' | 'hybrid';
  applicationUrl: string;
};
export type SchoolDetails = {media?:SchoolMedium[]; projectIds?:string[]; logoBackground?: CompanyLogoBackground; kind: SchoolKind; subjects: string; subjectIds?: SchoolSubject[]; cover: string; images: string[]; showreel: string; courses: SchoolCourse[]};
export const emptySchool = (): SchoolDetails => ({kind: 'academy', subjects: '', subjectIds: [], cover: '', images: [], media: [], projectIds: [], showreel: '', courses: []});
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
    const extra: Partial<SchoolCourse> = {};
    for (const key of Object.keys(courseFields) as (keyof typeof courseFields)[]) {
      const value = course[key];
      if (value === undefined) continue;
      if (!text(value, courseFields[key])) return undefined;
      if ((key === 'start' || key === 'end') && value && !validCourseDate(value)) return undefined;
      extra[key] = value.trim();
    }
    if (extra.end && (!extra.start || extra.end < extra.start)) return undefined;
    ids.add(course.id);
    courses.push({...extra, id: course.id, title: course.title.trim(), kind: course.kind as SchoolCourse['kind'], duration: course.duration.trim(), languages: course.languages.trim(), qualification: course.qualification.trim(), format: course.format as SchoolCourse['format'], applicationUrl});
  }
  const images = [...new Set((v.images as string[]).map(s => s.trim()))];
  if (new Set([v.cover.trim(), ...images].filter(Boolean)).size > 8) return undefined;
  const extras: Pick<SchoolDetails,'media'|'projectIds'> = {};
  if (v.projectIds !== undefined) {
    if (!Array.isArray(v.projectIds) || v.projectIds.length > 12 || v.projectIds.some(id => typeof id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) return undefined;
    extras.projectIds = [...new Set(v.projectIds.map(id => id.toLowerCase()))];
  }
  if (v.media !== undefined) {
    if (!Array.isArray(v.media) || v.media.length > 8) return undefined;
    extras.media = [];
    for (const m of v.media) {
      if (!record(m) || typeof m.url !== 'string' || ![v.cover, ...images].includes(m.url) || !m.url
          || !text(m.title, 160) || typeof m.video !== 'boolean' || extras.media.some(item => item.url === m.url)) return undefined;
      extras.media.push({url:m.url, title:m.title.trim(), video:m.video});
    }
  }
  const result = {...extras, ...(isCompanyLogoBackground(v.logoBackground) ? {logoBackground: v.logoBackground} : {}), ...(Object.hasOwn(v, 'subjectIds') ? {subjectIds: schoolSubjectIds(v.subjectIds)} : {}), kind: v.kind as SchoolKind, subjects: v.subjects.trim(), cover: v.cover.trim(), images, showreel, courses};
  return new TextEncoder().encode(JSON.stringify(result)).length <= 60_000 ? result : undefined;
}
export function schoolImages(school: SchoolDetails): string[] { return [...new Set([school.cover, ...school.images].filter(Boolean))]; }

function validCourseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

export function schoolGallery(school: SchoolDetails): SchoolMedium[] {
  return schoolImages(school).map(url => school.media?.find(m => m.url === url) ?? {url, title:'', video:false});
}

export function schoolVideoUrl(url:string) {
  return '/api/media/school-video?poster=' + encodeURIComponent(url);
}

// Older editors omit every new field. Preserve only data still attached to
// a retained course or image. An explicit empty string or array clears it.
export function schoolEdit(incoming:unknown, previous:unknown) {
  const old = parseSchool(previous);
  if (!old || !record(incoming)) return incoming;
  const updates = {...incoming};
  for (const key of ['projectIds','subjectIds'] as const) {
    if (!Object.hasOwn(incoming,key) && old[key]) updates[key] = old[key];
  }
  if (!Object.hasOwn(incoming,'media') && old.media && Array.isArray(incoming.images)) {
    const retained = new Set([incoming.cover,...incoming.images]);
    updates.media = old.media.filter(m => retained.has(m.url));
  }
  if (Array.isArray(incoming.courses)) updates.courses = incoming.courses.map(c => {
    if (!record(c)) return c;
    const original = old.courses.find(item => item.id === c.id);
    if (!original) return c;
    const course = {...c};
    for (const key of Object.keys(courseFields) as (keyof typeof courseFields)[]) {
      if (!Object.hasOwn(course,key) && original[key] !== undefined) course[key] = original[key];
    }
    return course;
  });
  return updates;
}

export type SchoolPerson = {name:string; role:string; slug:string|null};
export type SchoolFilm = {id:string; title:string; year:number|null; poster:string|null; credit:string|null; trailer:string|null; text:string; crew:SchoolPerson[]};
