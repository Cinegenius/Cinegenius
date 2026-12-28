import { COMPANY_CATEGORIES, COMPANY_CATEGORY_BY_ID } from "./companyCategories";
import { canonicalCompanyServiceIds, companyMatchesService } from "./company-service-filter";
import { directorySections } from "./directory-sections";

type Company = { id: string; categories?: readonly string[]; services?: readonly string[] };

/** Preserve the stored selection order. Exact legacy service labels remain supported. */
export function companyDirectoryServiceIds(company: Company): string[] {
  return [...new Set([
    ...(company.categories ?? []).flatMap(category => canonicalCompanyServiceIds({ categories: [category] })),
    ...canonicalCompanyServiceIds(company),
  ])];
}

/** Overview placement is presentation only, never a change to a company's services. */
export function companyOverviewCategory(company: Company): string {
  return companyDirectoryServiceIds(company)[0] ?? "sonstiges";
}

export function companyDirectoryMatchesCategory(company: Company, category: string): boolean {
  return companyMatchesService(company, category)
    || (category === "sonstiges" && companyDirectoryServiceIds(company).length === 0);
}

export function companyDirectoryCategories(value: string | null): string[] {
  return [...new Set((value ?? "").split(",").filter(id => Object.hasOwn(COMPANY_CATEGORY_BY_ID, id)))];
}

export function companyMatchesAnyCategory(company: Company, categories: readonly string[]): boolean {
  return !categories.length || categories.some(id => companyDirectoryMatchesCategory(company, id));
}

export function companyDirectorySections<T extends Company>(rows: readonly T[]) {
  const seen = new Set<string>();
  const unique = rows.filter(row => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
  const first = ["kameraverleih", "lichtverleih"];
  const order = [...first, ...COMPANY_CATEGORIES.map(category => category.id).filter(id => !first.includes(id))];
  return directorySections(unique, companyOverviewCategory, order, 6);
}
