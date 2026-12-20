import 'server-only';
import {db} from '@/lib/db';
import {getCurrentUser} from '@/lib/auth';
import {visibleLinkedProfileIds} from '@/lib/linked-profile-access';
import {PROJECT_RECORD_COLUMNS, toPublicProjectRecord} from '@/lib/project-record';
import {schoolExternalUrl,type SchoolFilm} from './schools';

// The school only stores project IDs. Re-evaluate rights and public credit
// visibility at read time, including blocks for the current viewer.
export async function schoolFilms(ids: string[] = []): Promise<SchoolFilm[]> {
  if (!ids.length) return [];
  const [projects, credits, viewer] = await Promise.all([
    db.from('projects').select(PROJECT_RECORD_COLUMNS).in('id',ids),
    db.from('project_credits').select('project_id,user_id,role').in('project_id',ids).order('created_at'),
    getCurrentUser(),
  ]);
  if (projects.error) return [];
  const rows = credits.data ?? [];
  const visible = await visibleLinkedProfileIds(rows.map(c => c.user_id));
  const allowed = viewer ? await visibleLinkedProfileIds([...visible], viewer.userId) : visible;
  const profiles = allowed.size ? (await db.from('profiles').select('user_id,display_name,slug').in('user_id',[...allowed])).data ?? [] : [];
  const people = new Map(profiles.filter(p => allowed.has(p.user_id) && p.display_name?.trim()).map(p => [p.user_id,p]));
  return ids.flatMap(id => {
    const raw = projects.data.find(p => p.id === id);
    if (!raw) return [];
    const film = toPublicProjectRecord(raw);
    const crew = rows.flatMap(c => {
      const person = c.project_id === id && people.get(c.user_id);
      return person ? [{name:person.display_name, role:c.role, slug:person.slug}] : [];
    });
    return [{id, title:film.title, year:film.year, poster:film.poster_url, credit:'image_credit' in film && typeof film.image_credit==='string'?film.image_credit:null, trailer:schoolExternalUrl(film.trailer_url),
      text:typeof film.synopsis === 'string' && film.synopsis || film.description || '', crew}];
  });
}
