import { marketplaceCategory } from './marketplaceCategories';

export type ProductionContext = 'location' | 'equipment' | 'sale' | 'service';
export type ProductionDetails = Record<string, string>;
type Field = { id: string; group: string; contexts: readonly ProductionContext[]; options?: readonly string[]; max: number };
const location = ['location'] as const;
const equipment = ['equipment', 'sale'] as const;
const all = ['location', 'equipment', 'sale', 'service'] as const;
const rental = ['location', 'equipment', 'service'] as const;
const choices = ['yes', 'no', 'arrangement', 'unknown'] as const;
const field = (id: string, group: string, contexts: readonly ProductionContext[], options?: readonly string[]): Field => ({ id, group, contexts, options, max: options ? 32 : 400 });

/** Public provider-entered facts, never addresses, entry codes or booking promises. */
export const PRODUCTION_FIELDS: readonly Field[] = [
  field('setting_status', 'access', location, ['active', 'vacant', 'film_set']),
  field('floor', 'access', location),
  field('door_width', 'access', location),
  field('entrance_height', 'access', location),
  field('freight_lift', 'access', location),
  field('truck_access', 'access', location, choices),
  field('unloading_distance', 'access', location),
  field('power_connections', 'power', location),
  field('generator_space', 'power', location, choices),
  field('generator_conditions', 'power', location),
  field('noise_level', 'sound', location, ['quiet', 'variable', 'loud', 'unknown']),
  field('noise_sources', 'sound', location),
  field('ventilation_switchable', 'sound', location, choices),
  field('compatibility', 'equipment', equipment),
  field('required_accessories', 'equipment', equipment),
  field('operator', 'equipment', ['equipment', 'service'], ['included', 'extra', 'unavailable', 'arrangement', 'unknown']),
  field('setup', 'equipment', ['equipment', 'service'], ['included', 'extra', 'unavailable', 'arrangement', 'unknown']),
  field('pickup_hours', 'handover', equipment),
  field('delivery_area', 'handover', equipment),
  field('minimum_hire', 'terms', location),
  field('deposit_conditions', 'terms', location),
  field('setup_days', 'terms', rental),
  field('cleaning_costs', 'terms', ['location', 'equipment']),
  field('overtime_costs', 'terms', rental),
  field('cancellation', 'terms', rental),
  field('insurance', 'terms', all),
];

export function productionContext(type: string, category = '', mode?: unknown): ProductionContext | null {
  if (type === 'location') return 'location';
  if (type !== 'prop' && type !== 'vehicle') return null;
  if (marketplaceCategory(category)?.department === 'dienstleistungen') return 'service';
  return mode === 'sale' ? 'sale' : 'equipment';
}
export function productionFields(context: ProductionContext) {
  return PRODUCTION_FIELDS.filter(item => item.contexts.includes(context));
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function valid(field: Field, value: unknown): value is string {
  return typeof value === 'string' && value.length <= field.max && (!field.options || value === '' || field.options.includes(value));
}
/** Blank values are explicit removals in patches; absent fields mean preserve. */
export function productionDetailsError(value: unknown, context: ProductionContext | null): boolean {
  if (value === undefined) return false;
  if (!context || !record(value)) return true;
  const fields = productionFields(context);
  return Object.entries(value).some(([key, text]) => {
    const field = fields.find(item => item.id === key);
    return !field || !valid(field, text);
  });
}
export function productionDetailsDraft(value: unknown, context?: ProductionContext): ProductionDetails {
  if (!record(value)) return {};
  return Object.fromEntries((context ? productionFields(context) : PRODUCTION_FIELDS).flatMap(field => {
    const text = Object.hasOwn(value, field.id) ? value[field.id] : undefined;
    return valid(field, text) ? [[field.id, text]] : [];
  }));
}
export function publicProductionDetails(value: unknown, context: ProductionContext): ProductionDetails {
  return Object.fromEntries(Object.entries(productionDetailsDraft(value, context)).flatMap(([key, text]) => text.trim() ? [[key, text.trim()]] : []));
}
/** Call after validation. Merge keeps future/legacy keys during an older editor save. */
export function mergeProductionDetails(previous: unknown, patch: unknown): Record<string, unknown> {
  const result = record(previous) ? { ...previous } : {};
  if (!record(patch)) return result;
  for (const [key, value] of Object.entries(patch)) {
    if (typeof value !== 'string') continue;
    if (!value.trim()) delete result[key];
    else Object.defineProperty(result, key, { value: value.trim(), enumerable: true, configurable: true, writable: true });
  }
  return result;
}
