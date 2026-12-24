import type {CatalogEquipment} from './company-catalog';
import {listingCurrency} from './currency';
import {listingPriceMetadata, type ListingPriceMetadata} from './listing-price';
import {listingDetailPath} from './listing-routes';

export type CompanyOffer = {
  id: string; type: string; title: string; category: string | null;
  image_url: string | null; price: number | null;
  marketplace?: unknown; rental_type?: string; price_currency?: string;
  price_negotiable?: unknown; price_on_request?: unknown;
};
export type PublicCatalogItem = CatalogEquipment & {
  listing?: {href: string; price: number | null; metadata: ListingPriceMetadata};
};
export const isCatalogListing = (row: {type: string}) => row.type === 'prop' || row.type === 'vehicle';

// Only called with public, company-scoped listings after managed-service exclusion.
// A listing keeps its own detail page and price terms. It never becomes an editable equipment row.
export function catalogOffers(rows: readonly CompanyOffer[]): PublicCatalogItem[] {
  return rows.filter(isCatalogListing).map(row => {
    const metadata = listingPriceMetadata(row);
    const offer = metadata.marketplace;
    // Expose only pricing details on catalog cards, never arbitrary listing attributes.
    if (offer) metadata.marketplace = {
      mode: offer.mode, rent_mode: offer.rent_mode, sale_mode: offer.sale_mode,
      rent_price: offer.rent_price, sale_price: offer.sale_price, unit: offer.unit, bundle: offer.bundle,
      price_basis: offer.price_basis, fulfilment: [], specs: {},
    };
    const mode = offer?.mode ?? (metadata.rental_type === 'kauf' ? 'sale'
      : metadata.rental_type === 'beides' ? 'both' : metadata.rental_type === 'dienstleistung' ? 'service' : 'rent');
    const amount = !metadata.price_on_request && row.price && row.price > 0 ? row.price : null;
    return {
      id: row.id, name: row.title, category: row.category ?? '', images: row.image_url ? [row.image_url] : [],
      catalog_mode: mode, currency: listingCurrency(metadata),
      price_day: offer ? (offer.rent_mode === 'request' ? null : offer.rent_price) : mode === 'sale' ? null : amount,
      catalog_sale_price: offer ? (offer.sale_mode === 'request' ? null : offer.sale_price) : mode === 'sale' ? amount : null,
      listing: {href: listingDetailPath(row.type, row.id)!, price: row.price, metadata},
    };
  });
}

export type CatalogFilters = {q: string; category: string; mode: string; sort: string; currency: string};

export function matchesCatalogOffer(item: PublicCatalogItem, filters: CatalogFilters) {
  const {category, q, mode, sort, currency} = filters;
  return (!category || item.category === category)
    && (!mode || item.catalog_mode === mode || (item.catalog_mode === 'both' && mode !== 'service'))
    && (sort === 'name' || item.currency === currency)
    && (!q || item.name.toLowerCase().includes(q.toLowerCase()));
}

export function catalogCategories(categories: string[], offers: PublicCatalogItem[]) {
  return [...new Set([...categories, ...offers.map(item => item.category).filter(Boolean)])];
}

export type PublicCatalogFacets = {
  categoryCounts: Record<string, number>;
  modes: ('rent' | 'sale' | 'service')[];
};
export type CatalogFacetRow = {category: string | null; catalog_mode?: string | null};

// Count the entire published inventory before applying search, price or pagination.
// A dual-purpose item belongs to one category but matches either price mode.
export function publicCatalogFacets(rows: readonly CatalogFacetRow[]) {
  const counts = new Map<string, number>();
  const modes = new Set<string>();
  for (const row of rows) {
    if (row.category) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    const mode = row.catalog_mode ?? 'rent';
    if (mode === 'both') { modes.add('rent'); modes.add('sale'); }
    else modes.add(mode);
  }
  return {
    total: rows.length,
    categories: [...counts.keys()],
    categoryCounts: Object.fromEntries(counts),
    modes: (['rent', 'sale', 'service'] as const).filter(mode => modes.has(mode)),
    hasServices: modes.has('service'),
  };
}

const byName = new Intl.Collator('en', {sensitivity: 'base', numeric: true});
export function catalogPage(items: PublicCatalogItem[], sort: string, mode: string, page: number) {
  const field = mode === 'sale' ? 'catalog_sale_price' : 'price_day';
  return [...items].sort((a, b) => {
    if (sort === 'price-asc' || sort === 'price-desc') {
      const left = a[field], right = b[field];
      if (left == null && right != null) return 1;
      if (left != null && right == null) return -1;
      if (left != null && right != null && left !== right) return sort === 'price-asc' ? left - right : right - left;
    }
    return byName.compare(a.name, b.name) || a.id.localeCompare(b.id) || Number(!!a.listing) - Number(!!b.listing);
  }).slice(page * 24, page * 24 + 24);
}

type Preview = {hasServices?: boolean; total: number; count: number; categories: string[]; data: PublicCatalogItem[]};
export function catalogWithOffers(initial: Preview | null, listings: readonly CompanyOffer[]): Preview | null {
  const offers = catalogOffers(listings);
  if (!offers.length) return initial;
  const total = (initial?.total ?? 0) + offers.length;
  return {
    total, count: total, hasServices: offers.some(item => item.catalog_mode === 'service'), categories: catalogCategories(initial?.categories ?? [], offers),
    data: catalogPage([...(initial?.data ?? []), ...offers], 'name', '', 0),
  };
}
