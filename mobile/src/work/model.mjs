export const ANALYSIS_LOCALES = Object.freeze(['de', 'en', 'es', 'it', 'cs', 'hu', 'nl', 'nl-BE', 'sv']);
export const normalize = value => String(value ?? '').normalize('NFC').toLocaleLowerCase().trim();
export function projectList(state, { archived = false, query = '' } = {}) {
  const term = normalize(query);
  return state.projects.filter(p => p.archived === archived && (!term ||
    [p.title, p.notes, ...p.documents.map(d => d.title)].some(text => normalize(text).includes(term))))
    .toSorted((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
}
export function personFacts(day, personID) {
  if (!personID) return ['times', 'locations', 'notes', 'contacts'].flatMap(key => day[key]);
  const person = day.people.find(p => p.id === personID);
  if (!person) return [];
  return ['times', 'locations', 'notes', 'contacts'].flatMap(key => day[key]).filter(row => {
    const a = row.audience;
    if (a.kind === 'people') return a.personIDs.includes(personID);
    if (a.kind === 'departments') return person.department && a.departments.some(d => normalize(d) === normalize(person.department));
    // Preserve general, unit-limited and unclear instructions with their original evidence.
    return true;
  });
}
export function validatePages(pages) {
  if (!Array.isArray(pages) || !pages.length || pages.length > 100) throw new Error('too_large');
  let total = 0;
  for (const [i, p] of pages.entries()) {
    if (p.number !== i + 1 || typeof p.text !== 'string' || p.text.includes('\0')) throw new Error('no_text');
    total += p.text.length;
    if (p.text.length > 100000 || total > 250000) throw new Error('too_large');
  }
  if (!pages.some(p => p.text.trim())) throw new Error('no_text');
  return pages;
}
export function boundResult(result, metadata) {
  return result?.schemaVersion === 1 && result.documentID === metadata.id && result.sourceSHA256 === metadata.sha256 && Array.isArray(result.days);
}
