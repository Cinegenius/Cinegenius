import { isOrganizationTopic } from '@/lib/organization-taxonomy';
import { newsPreviewImage } from '@/lib/news-gallery';

export type HomeNewsCandidate = {id: string; topic: string | null; entry_type: string; image_url: string | null; image_gallery?: unknown};
export function homeNewsSection(entry: HomeNewsCandidate) {
  if (entry.entry_type === 'workshop' || entry.entry_type === 'training') return 'education';
  return isOrganizationTopic(entry.topic) ? entry.topic : 'latest';
}

/** Bounded, deterministic presentation of already approved, filtered results.
 * Pictures never stand in for another article; no new geography or topic is inferred. */
export function homeNewsLayout<T extends HomeNewsCandidate>(latest: T[], illustrated: T[]) {
  const unique = [...new Map([...latest, ...illustrated].map(entry => [entry.id, entry])).values()];
  const pictures = unique.filter(entry => newsPreviewImage(entry.image_url, entry.image_gallery));
  const ordered = [...pictures.filter(entry => homeNewsSection(entry) === 'education'),
    ...pictures.filter(entry => homeNewsSection(entry) !== 'education')];
  const front: T[] = [], used = new Set<string>(), sections = new Set<string>();
  for (const entry of ordered) {
    const section = homeNewsSection(entry);
    if (front.length === 3) break;
    if (used.has(entry.id) || sections.has(section)) continue;
    front.push(entry); used.add(entry.id); sections.add(section);
  }
  // A deliberate single-topic filter still has a useful lead and two stories.
  for (const entry of [...ordered, ...unique]) {
    if (front.length === 3) break;
    if (!used.has(entry.id)) { front.push(entry); used.add(entry.id); }
  }
  const remaining = unique.filter(entry => !used.has(entry.id));
  const technology = remaining.filter(entry => homeNewsSection(entry) === 'technology');
  return {front, briefs: (technology.length ? technology : remaining).slice(0, 3), briefsSection: technology.length ? 'technology' : 'latest'};
}
