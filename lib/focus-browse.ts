import type {FocusPublic} from "./focus";

export const focusTabs = ["discover", "people", "projects", "set", "funding", "cinema", "saved"] as const;
export type FocusTab = typeof focusTabs[number];
export type FocusCard = Pick<FocusPublic, "id"|"kind"|"title"|"intro"|"author"|"image"|"phase"|"need"|"pay"|"city"|"country"|"language"|"genre"|"year"|"minutes"|"highlight"|"goal"|"raised"|"until"> & {
  available: boolean;
  funding: boolean;
};
export function focusCard(entry: FocusPublic, role?: string): FocusCard {
  const {id, kind, title, intro, author, phase, pay, city, country, language, genre, year, minutes, highlight, goal, raised, until} = entry;
  return {id, kind, title, intro, author, phase, pay, city, country, language, genre, year, minutes, highlight, goal, raised, until,
    image:entry.image || entry.photos?.[0], need:role, available:!!(entry.vimeo || entry.clip),
    funding:!!(kind==="funding" || goal || entry.campaign || entry.paypal || entry.purpose)};
}
export function focusTabMatches(item:FocusCard, tab: FocusTab, saved: readonly string[]) {
  switch(tab) {
    case "people": return item.kind==="self" || item.kind==="company";
    case "projects": return ["project","idea","script","funding"].includes(item.kind);
    case "funding": return item.funding && (!item.until || item.until >= new Date().toISOString().slice(0,10));
    case "cinema": return item.kind==="film" && item.available;
    case "set": return item.kind==="set";
    case "saved": return saved.includes(item.id);
    default: return true;
  }
}

export const focusFacets = ["kind","phase","need","genre","country","city","language","year","minutes"] as const;
export type FocusFacet = typeof focusFacets[number];
export type Facets = Partial<Record<FocusFacet,string>>;
export function focusOptions(items: FocusCard[], key: FocusFacet) {
  return Array.from(new Set(items.flatMap(row=>row[key] ? [String(row[key])] : [])));
}
const normal = (value:string) => value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
export function filterFocus(items:FocusCard[], query:string, filters:Facets) {
  const parts = normal(query.trim()).split(/\s+/);
  return items.filter(item => {
    if (focusFacets.some(key=>filters[key] && String(item[key]??"")!==filters[key])) return false;
    const words = normal([item.title,item.author,item.intro,...focusFacets.map(k=>item[k])].join(" "));
    return parts.every(word=>words.includes(word));
  });
}
