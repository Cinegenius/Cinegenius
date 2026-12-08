import 'server-only';
import {parseSchool, schoolImages} from '@/lib/schools';
import {validateOrganizationMediaReference} from '@/lib/organization-media';

export async function validateSchool(value: unknown, actor: string, id: string) {
  const school = parseSchool(value);
  if (school === undefined) return {error: 'school' as const};
  if (school) for (const url of schoolImages(school)) {
    if ((await validateOrganizationMediaReference(url, actor, 'organization', id)).error) return {error: 'media' as const};
  }
  return {school};
}
