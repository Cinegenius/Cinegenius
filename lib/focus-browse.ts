import {focusKinds, focusNeeds, focusHasProject, type FocusKind, type FocusPublic} from "./focus";

export const focusTabs = ["discover", "people", "projects", "set", "equipment", "funding", "cinema", "other", "saved"] as const;
export type FocusTab = typeof focusTabs[number];
export type FocusCard = Pick<FocusPublic, "id"|"kind"|"kinds"|"title"|"intro"|"author"|"image"|"phase"|"need"|"pay"|"needs"|"city"|"country"|"language"|"genre"|"year"|"minutes"|"highlight"|"goal"|"raised"|"until"> & {
  available: boolean;
  funding: boolean;
  factSearch?: string;
  screening?: {name:string; date:string; time?:string};
};

// Translate roles on the server. Cards never carry interview answers, bylines
// for linked contributors, private drafts, payment URLs or full media records.
export function focusCard(entry: FocusPublic, role?: string | ((id:string)=>string)): FocusCard {
  const {id, kind, kinds, title, intro, author, phase, city, country, language, genre, year, minutes, highlight, goal, raised, until} = entry;
  const needs = focusNeeds(entry).flatMap(({need,pay},index) => {
    const label = typeof role==="function" ? role(need) : index===0 ? role : undefined;
    return label ? [{need:label,pay}] : [];
  });
  const today = new Date().toISOString().slice(0,10);
  const next = entry.facts?.filter(fact=>fact.type==="screening" && fact.date && fact.date>=today)
    .sort((a,b)=>a.date!.localeCompare(b.date!) || (a.time??"").localeCompare(b.time??""))[0];
  return {id, kind, kinds, title, intro, author, phase, city, country, language, genre, year, minutes, highlight, goal, raised, until,
    screening:next?.date ? {name:next.name,date:next.date,...(next.time && {time:next.time})} : undefined,
    factSearch:entry.facts?.flatMap(fact=>[fact.name,fact.detail,fact.date,fact.time]).filter(Boolean).join(" "),
    image:entry.image || entry.photos?.[0], ...needs[0], needs:needs.length>1 ? needs : undefined, available:!!(entry.vimeo || entry.clip),
    funding:!!(focusKinds(entry).includes("funding") || goal || entry.campaign || entry.paypal || entry.purpose)};
}

// A single shelf on Discover, but every matching tab and filter elsewhere.
export function focusShelf(kind:FocusKind) {
  if (kind==="self" || kind==="company") return "people";
  if (kind==="film") return "cinema";
  if (kind==="set" || kind==="equipment" || kind==="other") return kind;
  return "projects";
}
export function focusTabMatches(item:FocusCard, tab: FocusTab, saved: readonly string[]) {
  const kinds=focusKinds(item);
  switch(tab) {
    case "people": return kinds.includes("self") || kinds.includes("company");
    case "projects": return focusHasProject(kinds);
    case "funding": return item.funding && (!item.until || item.until >= new Date().toISOString().slice(0,10));
    case "cinema": return (kinds.includes("film") && item.available) || !!(item.screening && item.screening.date >= new Date().toISOString().slice(0,10));
    case "set":
    case "equipment":
    case "other": return kinds.includes(tab);
    case "saved": return saved.includes(item.id);
    default: return true;
  }
}

export const focusFacets = ["kind","phase","need","genre","country","city","language","year","minutes"] as const;
export type FocusFacet = typeof focusFacets[number];
export type Facets = Partial<Record<FocusFacet,string>> & {kinds?:string[]};
export function selectedFocusKinds(filters: Facets) {
  return filters.kinds ?? (filters.kind ? [filters.kind] : []);
}
function facetValues(row:FocusCard,key:FocusFacet):string[] {
  if(key==="kind") return focusKinds(row);
  if(key==="need") return focusNeeds(row).map(item=>item.need);
  return row[key] ? [String(row[key])] : [];
}
export function focusOptions(items: FocusCard[], key: FocusFacet) {
  return Array.from(new Set(items.flatMap(row=>facetValues(row,key))));
}
const normal = (value:string) => value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
export function filterFocus(items:FocusCard[], query:string, filters:Facets, translate?:(key:string)=>string) {
  const parts = normal(query.trim()).split(/\s+/).filter(Boolean);
  const kinds = selectedFocusKinds(filters);
  return items.filter(item => {
    if (kinds.length && !focusKinds(item).some(kind=>kinds.includes(kind))) return false;
    if (focusFacets.some(key=>key!=="kind" && filters[key] && !facetValues(item,key).includes(filters[key]))) return false;
    if (!parts.length) return true;
    const words = normal([item.title,item.author,item.intro,item.factSearch,...focusFacets.flatMap(key=>facetValues(item,key).flatMap(value=>
      translate && (key==="kind" || key==="phase") ? [value,translate("Focus."+key+"."+value)] : [value]
    ))].join(" "));
    return parts.every(word=>words.includes(word));
  });
}

/** Ignore the current field for alternatives, retaining any active choices for removal. */
export function focusChoices(matching: FocusCard[], filters: Facets) {
  return focusFacets.flatMap(key => {
    const active = key === "kind" ? selectedFocusKinds(filters) : filters[key] ? [filters[key]] : [];
    const others = key === "kind" ? {...filters, kind:"", kinds:[]} : {...filters, [key]:""};
    const candidates = filterFocus(matching, "", others);
    const list = [...new Set([...focusOptions(candidates, key), ...active])];
    return active.length || list.length > 1 || (list.length && candidates.some(row => !facetValues(row,key).length))
      ? [{key,list}] : [];
  });
}
