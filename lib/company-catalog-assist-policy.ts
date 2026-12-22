import { CATALOG_COLUMNS, type CatalogColumn } from './company-catalog';
import { DEPARTMENTS } from './marketplaceCategories';

export const CATALOG_ASSIST_LIMIT = 20;
export type CatalogAssistKind = 'header' | 'category';

// Deliberately conservative. Excluded labels can still be mapped on the device.
// The user selects each label before sending it, even when it passes this check.
export function eligibleCatalogLabel(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 80 || value !== value.trim()) return false;
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} &'’().,_/·+>–-]*$/u.test(value) || !/\p{L}/u.test(value)) return false;
  if (/[\p{L}\p{N}]\.\p{L}{2,}(?:$|[ /])/u.test(value) || /\p{N}(?:[ ./()-]*\p{N}){3}/u.test(value)) return false;
  return !/(?:^|[ _-])(?:bearer|password|passwd|secret|token|api[ _-]?key|sk-proj)(?:[ _-]|$)/i.test(value);
}

// Provider descriptions only. The UI renders the localized names of these IDs.
const columns: Record<CatalogColumn, string> = {
  reference: 'Unique item reference, SKU or article number',
  name: 'Product title or name',
  category: 'Product category, family or department',
  mode: 'Offer type: rental, sale or both',
  currency: 'Currency code',
  rent_price: 'Rental price (not an ambiguous price)',
  sale_price: 'Sale price (not an ambiguous price)',
  unit: 'Rental time unit, e.g. day or week',
  quantity: 'Stock quantity or count',
  brand: 'Brand or manufacturer',
  model: 'Model',
  description: 'Product description',
};

export function catalogAssistTargets(kind: CatalogAssistKind): Array<{id: string; label: string}> {
  if (kind === 'header') return CATALOG_COLUMNS.map(id => ({ id, label: columns[id] }));
  return DEPARTMENTS.filter(d => d.id !== 'dienstleistungen')
    .flatMap(d => d.groups.map(g => ({ id: g.id, label: d.label + ' / ' + g.label })));
}
