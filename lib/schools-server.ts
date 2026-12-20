import 'server-only';
import {db} from '@/lib/db';
import {schoolClipKey, SCHOOL_VIDEO_BUCKET} from '@/lib/school-video';
import {parseSchool, schoolImages} from '@/lib/schools';
import {validateOrganizationMediaReference} from '@/lib/organization-media';

export async function validateSchool(value: unknown, actor: string, id: string) {
  const school = parseSchool(value);
  if (school === undefined) return {error: 'school' as const};
  if (school) for (const url of schoolImages(school)) {
    if ((await validateOrganizationMediaReference(url, actor, 'organization', id)).error) return {error: 'media' as const};
  }
  if (school?.media) {
    const clips = school.media.filter(m=>m.video);
    const present = await Promise.all(clips.map(async item=>{
      const key = schoolClipKey(item.url);
      if (!key) return false;
      const {data,error} = await db.storage.from(SCHOOL_VIDEO_BUCKET).exists(key);
      return !error && data;
    }));
    if (present.includes(false)) return {error:'media' as const};
  }
  return {school};
}
