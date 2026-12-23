import {catalogCategoryIds} from './company-catalog';
import {MAX_COMPANY_GALLERY_IMAGES} from './company-media';
import {isOwnedProtectedMedia} from './protected-media';
import {isCurrencyCode} from './currency';
import {DEPARTMENTS} from './marketplaceCategories';

export const MAX_PHOTO_ARTICLES = 30;
export const photoKinds = ['costume', 'props', 'equipment'] as const;
export type PhotoKind = typeof photoKinds[number];
export type PhotoSpec = 'size' | 'color' | 'era' | 'material' | 'dimensions' | 'quantity' | 'manufacturer' | 'model' | 'power' | 'mount';
export type PhotoArticle = {
  id: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  specs: Partial<Record<PhotoSpec, string>>;
};
export type CatalogPhotoDraft = {
  separate: boolean;
  category: string;
  mode: string;
  currency: string;
  rows: PhotoArticle[];
};

const departments = new Map(DEPARTMENTS.flatMap(d => d.groups.map(g => [g.id, d.id] as const)));

export function catalogPhotoKind(category: string): PhotoKind {
  const department = departments.get(category);
  if (department === 'kostuem') return 'costume';
  if (department === 'requisiten') return 'props';
  return 'equipment';
}

export function photoSpecs(category: string): PhotoSpec[] {
  if (!category) return [];
  const kind = catalogPhotoKind(category);
  if (kind === 'costume') return ['size', 'color', 'era', 'material', 'quantity'];
  if (kind === 'props') return ['dimensions', 'material', 'era', 'color', 'quantity'];
  const extra: PhotoSpec[] = category.startsWith('licht-') || category.startsWith('strom-') ? ['power']
    : category.startsWith('kamera-') ? ['mount'] : ['dimensions'];
  return ['manufacturer', 'model', ...extra, 'quantity'];
}

export function appendCatalogPhoto(draft: CatalogPhotoDraft, image: string, newId: string): CatalogPhotoDraft {
  const first = draft.rows[0];
  if (!draft.separate && first) {
    if (first.images.length >= MAX_COMPANY_GALLERY_IMAGES) return draft;
    return {...draft, rows: [{...first, images: [...first.images, image]}]};
  }
  if (draft.rows.length >= MAX_PHOTO_ARTICLES) return draft;
  const row = {id: newId, name: '', description: '', category: draft.category, images: [image], specs: {}};
  return {...draft, rows: [...draft.rows, row]};
}

export function changePhotoCategory(row: PhotoArticle, category: string): PhotoArticle {
  const keys = photoSpecs(category);
  return {...row, category, specs: Object.fromEntries(keys.flatMap(key =>
    row.specs[key] === undefined ? [] : [[key, row.specs[key]]]))};
}

export function changeDefaultCategory(draft: CatalogPhotoDraft, category: string): CatalogPhotoDraft {
  return {...draft, category, rows: draft.rows.map(row =>
    !row.category || row.category === draft.category ? changePhotoCategory(row, category) : row)};
}

// Only restore this editor's checked data. Raw files and untrusted preview URLs never enter a recovery copy.
export function restoreCatalogPhotos(base: CatalogPhotoDraft, saved: Record<string, unknown>, account: string): CatalogPhotoDraft {
  if (typeof saved.separate !== 'boolean' || typeof saved.category !== 'string' ||
    (saved.category && !catalogCategoryIds.has(saved.category)) || typeof saved.mode !== 'string' ||
    !['rent', 'sale', 'both'].includes(saved.mode) || typeof saved.currency !== 'string' || !isCurrencyCode(saved.currency) ||
    !Array.isArray(saved.rows) || saved.rows.length > (saved.separate ? MAX_PHOTO_ARTICLES : 1)) return base;
  const ids = new Set<string>();
  for (const item of saved.rows) {
    if (!item || typeof item.id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(item.id) ||
      ids.has(item.id) || typeof item.name !== 'string' || item.name.length > 200 || typeof item.description !== 'string' ||
      item.description.length > 500 || typeof item.category !== 'string' || (item.category && !catalogCategoryIds.has(item.category)) ||
      !Array.isArray(item.images) || !item.images.length || item.images.length > (saved.separate ? 1 : MAX_COMPANY_GALLERY_IMAGES) ||
      new Set(item.images).size !== item.images.length ||
      !item.images.every((url: unknown) => typeof url === 'string' && !url.includes('?') &&
        url.startsWith('/api/media/' + account + '/') && isOwnedProtectedMedia(url, account)) ||
      !item.specs || typeof item.specs !== 'object' || Array.isArray(item.specs) ||
      !Object.entries(item.specs).every(([key, value]) => photoSpecs(item.category).some(k => k === key) && typeof value === 'string' && value.length <= 80)) return base;
    ids.add(item.id);
  }
  return {separate: saved.separate, category: saved.category, mode: saved.mode, currency: saved.currency, rows: saved.rows};
}

// Use the existing catalogue fields for stock and manufacturer. Other facts remain editable
// in the article description and are shown to the editor before anything is saved.
export function photoDescription(row: PhotoArticle, label: (spec: PhotoSpec) => string) {
  const details = photoSpecs(row.category).flatMap(key => {
    const text = row.specs[key]?.trim();
    return text && !['quantity', 'manufacturer', 'model'].includes(key) ? [label(key) + ' ' + text] : [];
  });
  return [row.description.trim(), details.join(' · ')].filter(Boolean).join('\n');
}

export function photoSaveRequest(
  companyId: string, account: string, draft: CatalogPhotoDraft, row: PhotoArticle, label: (spec: PhotoSpec) => string,
) {
  return {
    action: 'save', company_id: companyId, account, id: row.id, revision: null,
    values: {
      reference: row.id, name: row.name.trim(), category: row.category, description: photoDescription(row, label),
      images: row.images, quantity: row.specs.quantity?.trim() || '1', mode: draft.mode, currency: draft.currency,
      brand: row.specs.manufacturer?.trim() ?? '', model: row.specs.model?.trim() ?? '',
      rent_price: '', sale_price: '', unit: 'day',
    },
  };
}

export type PhotoSave = ReturnType<typeof photoSaveRequest>;

// Retrying a create cannot overwrite a record. A lost response can be confirmed against the exact saved draft.
export function matchesPhotoDraft(row: Record<string, unknown> | null, request: PhotoSave): boolean {
  const expected = request.values;
  return !!row && row.id === request.id && row.company_id === request.company_id &&
    row.catalog_reference === expected.reference && row.published === false && row.moderation_status === 'draft' &&
    row.name === expected.name && row.category === expected.category && (row.description ?? '') === expected.description &&
    (row.brand ?? '') === expected.brand && (row.model ?? '') === expected.model &&
    row.catalog_mode === expected.mode && row.currency === expected.currency && Number(row.quantity) === Number(expected.quantity) &&
    JSON.stringify(row.images) === JSON.stringify(expected.images);
}
