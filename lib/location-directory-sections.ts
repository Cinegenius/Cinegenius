import { LOCATION_CATEGORIES } from "./location-categories";
import { MEDICAL_LOCATION_CATEGORIES } from "./medical-offer-catalog";

const medical = new Set<string>(MEDICAL_LOCATION_CATEGORIES.map(row => row.value));
export function locationSectionKey(type: string): string {
  const value = type.normalize("NFKC").trim();
  const canonical = LOCATION_CATEGORIES.find(row => row.value.toLowerCase() === value.toLowerCase())?.value ?? value;
  if (["studio", "filmstudio", "fotostudio"].includes(canonical.toLowerCase())) return "Studio";
  if (medical.has(canonical)) return "Medizin";
  return canonical || "__other";
}

// Older listings sometimes used the catch-all category. Only infer a venue from
// the start of its public title, so e.g. "Bar neben der Kartbahn" stays put.
const sportsVenue = /^(?:bowling(?:center|bahn(?:en)?|halle|anlage)?|billard(?:bereich|halle|anlage)?|mini golf|minigolf|stunt gym|(?:location mit )?(?:go )?kart ?bahn(?:en)?)(?: |$)/;

export function locationBrowseType(category: string, title: string): string {
  if (category.trim().toLowerCase() !== "speziallocation") return category;
  const venue = title.normalize("NFKC").trim().toLowerCase()
    .replace(/[\s‐‑–-]+/g, " ")
    .replace(/^gro(?:ß|ss)e[sr]? /, "")
    .replace(/^(?:indoor|outdoor) /, "");
  return sportsVenue.test(venue) ? "Sport" : category;
}

// Keep the directory order independent of the listing form. New types precede the catch-all sections.
export const LOCATION_SECTION_ORDER = [...new Set([
  "Studio", "Wohnen", "Villa", "Gastronomie", "Sport", "Hotel", "Büro", "Industrie", "Medizin",
  "Historisch", "Kultur", "Bildung", "Handel", "Verkehr", "Dachterrasse", "Leerstand",
  "Landwirtschaft", "Natur", "Strand", "Wald", "Gebirge", "Wüste",
  ...LOCATION_CATEGORIES.map(row => locationSectionKey(row.value)).filter(id => id !== "Speziallocation"),
  "Speziallocation", "__other",
])];
