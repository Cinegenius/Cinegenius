export type SchoolFilters = {q: string; subject: string[]; country: string; kind: string[]};

export function schoolHref(filters: SchoolFilters, page = 1) {
  const query = new URLSearchParams();
  if (filters.q) query.set('q', filters.q);
  for (const value of filters.subject) query.append('subject', value);
  if (filters.country) query.set('country', filters.country);
  for (const value of filters.kind) query.append('kind', value);
  if (page > 1) query.set('page', String(page));
  return query.size ? `/schools?${query}` : '/schools';
}
