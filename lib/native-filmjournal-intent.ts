import { searchCityCandidates } from "./unified-search-matching";
import { readSearchPlan, type SearchPlace } from "./unified-search";
import { SEARCH_AREA_WORDS } from "./unified-search-areas";

export const FILMJOURNAL_SEARCH_AREAS = ["locations", "crew", "marketplace", "companies"] as const;
export type FilmjournalSearchArea = typeof FILMJOURNAL_SEARCH_AREAS[number];

// Complete unqualified sentences only. This is a local choice-screen matcher,
// not a replacement for the existing interpreter or an occupation inference.
const broadSentences = [
  /^ich\s+(?:will|möchte|moechte)\s+in\s+(.+?)\s+(?:drehen|filmen)$/iu,
  /^ich\s+(?:drehe|filme|plane\s+einen\s+dreh)\s+in\s+(.+)$/iu,
  /^i(?:'m| am)?\s+(?:shooting|filming)\s+in\s+(.+)$/iu,
  /^i\s+want\s+to\s+(?:film|shoot)\s+in\s+(.+)$/iu,
  /^(?:estoy\s+rodando|voy\s+a\s+rodar|ruedo)\s+en\s+(.+)$/iu,
  /^(?:sto\s+girando|giro|voglio\s+girare)\s+(?:a|in)\s+(.+)$/iu,
  /^(?:natáčím|natacim|chci\s+natáčet)\s+(?:v|ve)\s+(.+)$/iu,
  /^(.+?)(?:ban|ben)\s+forgatok$/iu,
  /^ik\s+(?:film|draai|ga\s+filmen)\s+in\s+(.+)$/iu,
  /^jag\s+(?:filmar|ska\s+filma)\s+i\s+(.+)$/iu,
  /^je\s+(?:tourne|prévois\s+un\s+tournage)\s+à\s+(.+)$/iu,
  /^(?:kręcę|planuję\s+zdjęcia)\s+w\s+(.+)$/iu,
  /^estou\s+a\s+filmar\s+em\s+(.+)$/iu,
  /^我(?:计划)?在(.+?)(?:拍摄|拍片)$/u,
  /^(.+?)で撮影を(?:計画しています|しています)$/u,
  /^(.+?)에서\s*촬영을\s*(?:계획하고\s*있어요|하고\s*있어요)$/u,
  /^я\s+(?:планирую\s+съёмки|снимаю)\s+в\s+(.+)$/iu,
  /^я\s+(?:планую\s+зйомки|знімаю)\s+[ув]\s+(.+)$/iu,
  /^أريد\s+التصوير\s+في\s+(.+)$/u,
  /^nataka\s+kurekodi\s+filamu\s+katika\s+(.+)$/iu,
];

export function nativeFilmjournalPlaceChoice(text: string, locale = "de"): { cityId: string; label: string; place: SearchPlace } | null {
  if (typeof text !== "string" || text.length > 2000) return null;
  // A question, quoted fragment, extra clause or modifier is not affirmative intent.
  const request = text.trim().replace(/[.!。！]$/u, "").trim();
  const match = broadSentences.map(pattern => pattern.exec(request)).find(Boolean);
  if (!match) return null;
  const candidates = searchCityCandidates(match[1].trim());
  if (candidates.length !== 1) return null;
  const city = candidates[0];
  return { cityId: city.id, label: city.names[locale] || city.name,
    place: { city: city.name, country: city.country, continent: "", radiusKm: 0 } };
}

/** Explicit choices become the same ordinary whole-directory wishes the reader
 * already supports. No recommended occupations, inferred radius or extra area. */
export function nativeFilmjournalAreaPlan(text: string, selected: readonly FilmjournalSearchArea[]) {
  const choice = nativeFilmjournalPlaceChoice(text);
  if (!choice || !Array.isArray(selected) || !selected.length || selected.length > 4
    || selected.some(area => !FILMJOURNAL_SEARCH_AREAS.includes(area))) return null;
  return readSearchPlan({ version: 2, searches: FILMJOURNAL_SEARCH_AREAS.filter(area => selected.includes(area)).map(area => ({
    area, query: SEARCH_AREA_WORDS[area]![0], department: "", places: [{ ...choice.place }],
  })) });
}
