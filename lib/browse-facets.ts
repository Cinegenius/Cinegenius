import { deptValues, groupValues, type MarketplaceDept } from "./marketplaceCategories";

/** Use the same exact category values and vehicle exception as the listings
 * query. Also retain explicitly selected values so they can be removed. */
export function marketplaceBrowseDepartments(
  departments: MarketplaceDept[], rows: { category: string; type: string }[],
  selected: readonly string[] = [], subcategory = "",
): MarketplaceDept[] {
  const values = new Set(rows.map(row => row.category));
  const vehicles = rows.some(row => row.type === "vehicle");
  return departments.filter(dept =>
    selected.includes(dept.id) || (vehicles && dept.id === "fahrzeuge") || deptValues(dept).some(value => values.has(value))
  ).map(dept => ({
    ...dept,
    groups: dept.groups.filter(group => group.id === subcategory || groupValues(group).some(value => values.has(value))),
  }));
}

/** Exhaust pagination before building facets. A failed page must not masquerade as a complete catalogue. */
export async function collectFacetRows<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, size = 250): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const result = await read(from, from + size - 1);
    if (result.error) throw new Error("browse_facets_unavailable", { cause: result.error });
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < size) return rows;
  }
}
