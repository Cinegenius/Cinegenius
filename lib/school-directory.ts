import 'server-only';
import {db} from '@/lib/db';
import {scanOrganizationRows} from '@/lib/organization-entry-browser-server';
import type {CompanyLogoBackground} from './company-logo-background';
import {schoolSubjectIds, type SchoolSubject} from './school-subjects';
import {emptySchool, parseSchool, SCHOOL_KINDS, type SchoolKind} from './schools';
export type SchoolCard = {logoBackground?: CompanyLogoBackground; id: string; slug: string; name: string; city: string | null; place_country_code: string | null; logo_url: string | null; kind: SchoolKind; subjects: string; subjectIds?: SchoolSubject[]; cover: string};
export async function schoolDirectory() {
  const rows = await scanOrganizationRows<SchoolCard>(after => {
    let query = db.from('organizations').select('id,slug,name,city,place_country_code,logo_url,kind:school_details->>kind,subjects:school_details->>subjects,subjectIds:school_details->subjectIds,cover:school_details->>cover,logoBackground:school_details->>logoBackground').eq('moderation_status', 'approved').not('school_details', 'is', null).order('id').limit(250);
    if (after) query = query.gt('id', after);
    return query.then(result => ({data: result.data as unknown as SchoolCard[] | null, error: result.error}));
  });
  return rows.filter(row => SCHOOL_KINDS.includes(row.kind)).map(row => ({...row, subjectIds: schoolSubjectIds(row.subjectIds)}));
}

/** Only read course details for schools actually shown in the opening selection. */
export async function schoolAgenda(cards: SchoolCard[], today = new Date().toISOString().slice(0, 10)) {
  if (!cards.length) return [];
  const {data, error} = await db.from('organizations')
    .select('id,courses:school_details->courses')
    .eq('moderation_status', 'approved').in('id', cards.map(card => card.id));
  if (error || !data) return [];
  const byId = new Map(data.map(row => [row.id, row.courses]));
  const courses = cards.flatMap(school => {
    const parsed = parseSchool({...emptySchool(), courses: byId.get(school.id)});
    return (parsed?.courses ?? []).flatMap(({id,title,start,kind}) =>
      !start || start >= today ? [{id, title, start, kind, school}] : []);
  });
  // The stable sort preserves the school's chosen order where no dates are set.
  return courses.sort((a,b) => (a.start || 'z').localeCompare(b.start || 'z')).slice(0,3);
}
