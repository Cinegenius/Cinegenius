/** Stable search facets, independent of institution and qualification type. */
export const SCHOOL_SUBJECTS = [
  'filmmaking', 'directing', 'screenwriting', 'cinematography', 'lighting', 'rigging',
  'editing', 'color', 'animation', 'vfx', 'virtual-production', 'documentary',
  'television', 'broadcast', 'journalism', 'acting', 'producing',
  'production-management', 'production-design', 'costume', 'makeup',
  'location-sound', 'sound-design', 'film-music', 'music-production',
  'radio-podcast', 'games-xr', 'media-studies', 'stunts',
] as const;
export type SchoolSubject = typeof SCHOOL_SUBJECTS[number];
export const isSchoolSubject = (value: unknown): value is SchoolSubject =>
  typeof value === 'string' && (SCHOOL_SUBJECTS as readonly string[]).includes(value);
export function schoolSubjectIds(value: unknown): SchoolSubject[] {
  return Array.isArray(value) ? SCHOOL_SUBJECTS.filter(id => value.includes(id)) : [];
}
// Search synonyms never assign a discipline to a school: only saved IDs do that.
const aliases: Record<SchoolSubject, string> = {
  filmmaking: 'film filmschule filmmaking cinema cine audiovisual',
  directing: 'regie directing director direccion réalisation realizacao',
  screenwriting: 'drehbuch screenwriting screenplay script guion roteiro scenario',
  cinematography: 'kamera kameraschule camera cinematography cinematografia cinematographie dop bildgestaltung fotografía',
  lighting: 'licht beleuchtung lighting gaffer éclairage iluminacion iluminacao',
  rigging: 'rigging rigger riggingschule riggingkurse riggingseminare veranstaltungsrigging traversen anschlagmittel truss accroche levage izaje içamento',
  editing: 'schnitt montage editing postproduktion postproduction edição edicion',
  color: 'color colour grading farbkorrektur étalonnage cor',
  animation: 'animation animacion animacao 2d 3d',
  vfx: 'vfx visual effects compositing visuelle effekte efectos efeitos',
  'virtual-production': 'virtual production virtuelle produktion produccion virtual produção virtual',
  documentary: 'dokumentarfilm dokumentation documentary documentaire documental documentario',
  television: 'tv television fernsehen fernsehproduktion formats fernsehformate televisao',
  broadcast: 'broadcast live übertragung studio mehrkamera multicamera vision mixing bildmischung sport',
  journalism: 'journalismus journalisme journalism redaktion reportage periodismo jornalismo',
  acting: 'schauspiel acting actor actress comédien interpretación atuacao teatro',
  producing: 'produktion producing producer production produccion producao',
  'production-management': 'produktionsleitung produktionsmanagement production management assistant directing floor managing regieassistenz',
  'production-design': 'szenenbild ausstattung set design production design art direction scenographie escenografia cenografia',
  costume: 'kostüm costume wardrobe vestuario figurino',
  makeup: 'maske maskenbild makeup make-up hair prosthetics maquillaje maquillage maquiagem',
  'location-sound': 'ton tonmeister sound recording location sound setton tonaufnahme son sonido som',
  'sound-design': 'sounddesign sound design audio postproduction postproduktion foley tonmischung mixage',
  'film-music': 'filmmusik film music scoring komposition composing composition trilha sonora banda sonora musique musique de film',
  'music-production': 'musikproduktion music production recording tonstudio audio engineering recording studio',
  'radio-podcast': 'radio podcast hörfunk audio journalism',
  'games-xr': 'games game design spiele interaktiv interactive xr ar vr jogos videojuegos',
  'media-studies': 'medienwissenschaft filmwissenschaft media studies film studies kuratieren curation distribution medienwirtschaft',
  stunts: 'stunt stunts action fight choreography bühnenkampf stage combat',
};
export function normalizeSchoolSearch(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// One typo (including a swapped adjacent pair) only for longer search words.
function closeWord(a: string, b: string): boolean {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
export function schoolMatchesSearch(row: {name: string; city: string | null; subjects: string; subjectIds?: unknown}, query: string, label: (id: SchoolSubject) => string): boolean {
  const ids = schoolSubjectIds(row.subjectIds);
  const haystack = normalizeSchoolSearch([row.name, row.city, row.subjects, ...ids.flatMap(id => [label(id), aliases[id]])].filter(Boolean).join(' '));
  const words = haystack.split(' ');
  return normalizeSchoolSearch(query).split(' ').filter(Boolean).every(term => haystack.includes(term) || words.some(word => closeWord(term, word)));
}
