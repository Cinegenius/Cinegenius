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
export const LOCATION_SECTION_ORDER = [...new Set(["Studio", "Wohnen", "Villa", "Gastronomie", "Industrie", "Natur", ...LOCATION_CATEGORIES.map(row => locationSectionKey(row.value)), "__other"])];
