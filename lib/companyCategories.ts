import { ADDITIONAL_COMPANY_DIRECTIONS, COMPANY_DIRECTION_ALIASES } from "./company-directions";
import { ANIMAL_COMPANY_CATEGORIES } from "@/lib/animal-taxonomy";
/**
 * CineGenius — Firmen-Kategorien
 * Single source of truth für alle Dienstleistungsbereiche von Firmen.
 */

import { CATERING_COMPANY_CATEGORY, getCateringCompanySearchTerms } from "@/lib/catering-taxonomy";
import { SAFETY_MEDICAL_COMPANY_CATEGORY_ID } from "@/lib/safety-medical-taxonomy";

export type CompanyCategory = {
  id: string;
  label: string;
  color: string;
  bg: string;
  examples: string; // Kurzbeschreibung für UI
};

export const COMPANY_CATEGORIES: CompanyCategory[] = [
  { id: "lichtverleih",       label: "Lichtverleih",         color: "text-amber-400",   bg: "bg-amber-500/10 border-amber-500/20",   examples: "HMI, LED, Daylight" },
  { id: "kameraverleih",      label: "Kameraverleih",        color: "text-sky-400",     bg: "bg-sky-500/10 border-sky-500/20",       examples: "ARRI, RED, Blackmagic" },
  { id: "tonverleih",         label: "Ton & Audio",          color: "text-teal-400",    bg: "bg-teal-500/10 border-teal-500/20",     examples: "Wireless, Boom, Mixer" },
  { id: "grip-verleih",       label: "Grip- & Rigging-Verleih", color: "text-slate-400", bg: "bg-slate-500/10 border-slate-500/20", examples: "Dolly, Kran, Track, Rigging-Equipment" },
  { id: "tonstudio",          label: "Tonstudio",            color: "text-purple-400",  bg: "bg-purple-500/10 border-purple-500/20", examples: "Aufnahme, Mix, Mastering" },
  { id: "kostumfundus",       label: "Kostümfundus",         color: "text-rose-400",    bg: "bg-rose-500/10 border-rose-500/20",     examples: "Historisch, Modern, Spezial" },
  { id: "requisite",          label: "Requisite & Ausstattung", color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/20", examples: "Möbel, Props, Set-Dressing" },
  { id: "filmproduktion",     label: "Filmproduktion",       color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", examples: "Full-Service, Line Producer" },
  { id: "postproduktion",     label: "Postproduktion",       color: "text-blue-400",    bg: "bg-blue-500/10 border-blue-500/20",     examples: "Schnitt, Color, VFX" },
  { id: "casting-agentur",    label: "Casting-Agentur",      color: "text-pink-400",    bg: "bg-pink-500/10 border-pink-500/20",     examples: "Talent, Komparsen, Stunt" },
  { id: "location-agentur",   label: "Location-Agentur",     color: "text-cyan-400",    bg: "bg-cyan-500/10 border-cyan-500/20",     examples: "Objekte, Außengelände, Studios" },
  { id: "vfx-studio",         label: "VFX-Studio",           color: "text-indigo-400",  bg: "bg-indigo-500/10 border-indigo-500/20", examples: "CGI, Compositing, Motion" },
  { id: "fotostudio",         label: "Fotostudio",           color: "text-lime-400",    bg: "bg-lime-500/10 border-lime-500/20",     examples: "Daylight, Zyklore, Sets" },
  { id: "hochzeit",           label: "Hochzeit & Event",     color: "text-rose-300",    bg: "bg-rose-400/10 border-rose-400/20",     examples: "Hochzeitsfilm, Foto, Styling" },
  { id: "werbeagentur",       label: "Werbe-/Contentagentur",color: "text-orange-400",  bg: "bg-orange-500/10 border-orange-500/20", examples: "TVC, Social, Brand Content" },
  { id: "fahrzeugverleih",    label: "Fahrzeugverleih",      color: "text-yellow-400",  bg: "bg-yellow-500/10 border-yellow-500/20", examples: "Bild-Fahrzeuge, Stunt, Oldtimer" },
  { id: "equipment-hersteller", label: "Hersteller & Händler", color: "text-orange-300",  bg: "bg-orange-400/10 border-orange-400/20", examples: "Kamera, Licht, Ton, Grip" },
  { id: "talent-agentur",    label: "Talent-Agentur",       color: "text-fuchsia-400", bg: "bg-fuchsia-500/10 border-fuchsia-500/20", examples: "Booking, Management, Vermittlung" },
  CATERING_COMPANY_CATEGORY,
  { id: SAFETY_MEDICAL_COMPANY_CATEGORY_ID, label: "Sanitätsdienst & Brandwache", color: "text-red-300", bg: "bg-red-500/10 border-red-500/20", examples: "Set Medic, Sanitätsdienst, Brandwache" },
  ...ANIMAL_COMPANY_CATEGORIES,
  { id: "drohnen",           label: "Drohnen & Aerial",     color: "text-sky-300",     bg: "bg-sky-400/10 border-sky-400/20",         examples: "UAV, Helikopter, Kran" },
  { id: "musikproduktion",   label: "Musikproduktion",      color: "text-violet-300",  bg: "bg-violet-400/10 border-violet-400/20",   examples: "Score, Soundtrack, Jingle" },
  { id: "onlinemedien",      label: "Online & Digital",     color: "text-cyan-300",    bg: "bg-cyan-400/10 border-cyan-400/20",       examples: "Webseite, Plattform, Streaming" },
  ...ADDITIONAL_COMPANY_DIRECTIONS.map(([id, label]) => ({id, label, examples: label, color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/20"})),
  { id: "sonstiges",         label: "Sonstiges",            color: "text-zinc-400",    bg: "bg-zinc-500/10 border-zinc-500/20",       examples: "Andere Filmdienstleistungen" },
];

export const COMPANY_CATEGORY_BY_ID = Object.fromEntries(
  COMPANY_CATEGORIES.map((c) => [c.id, c])
);

// Older firms may have saved the exact catalogue label as a service.
export const GRADING_COMPANY_VALUES = ["color-grading", "Color Grading", COMPANY_CATEGORY_BY_ID["color-grading"].label];

/** Für Navbar-Dropdown & Suche */
export const COMPANY_CATEGORY_LABELS = COMPANY_CATEGORIES.map((c) => c.label);

function normalizeCompanyQuery(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss").replace(/\bd\.\s*i\b\.?/g, "di").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** DI is a production term. A substring search would also match every studio. */
export function isDigitalIntermediateQuery(query: string): boolean {
  return normalizeCompanyQuery(query) === "di";
}

/** One insertion, deletion, substitution or adjacent transposition, only for longer words. */
function isMinorTypo(query: string, word: string): boolean {
  if (query.length < 5 || word.length < 4 || Math.abs(query.length - word.length) > 1) return false;
  let i = 0;
  while (i < query.length && query[i] === word[i]) i++;
  if (i === query.length && i === word.length) return true;
  if (query.length === word.length) {
    return query.slice(i + 1) === word.slice(i + 1)
      || (query[i] === word[i + 1] && query[i + 1] === word[i] && query.slice(i + 2) === word.slice(i + 2));
  }
  return query.length > word.length ? query.slice(i + 1) === word.slice(i) : query.slice(i) === word.slice(i + 1);
}

/** Search display labels/aliases, without changing persisted categories. */
export function companyCategorySearchText(id: string, displayLabel = ""): string {
  const category = COMPANY_CATEGORY_BY_ID[id];
  const terms = [id, category?.label, category?.examples, displayLabel, ...(id === CATERING_COMPANY_CATEGORY.id ? getCateringCompanySearchTerms() : []), ...(COMPANY_DIRECTION_ALIASES[id] ?? [])].filter(Boolean).join(" ");
  // Support both umlauts and their common German keyboard spellings.
  return normalizeCompanyQuery(`${terms} ${terms.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")}`);
}
export function companyCategoryMatchesQuery(id: string, query: string, displayLabel = ""): boolean {
  const words = normalizeCompanyQuery(query).split(/\s+/);
  if (words.length === 1 && words[0] === "di") return id === "color-grading";
  const haystack = companyCategorySearchText(id, displayLabel);
  const candidates = haystack.split(/\s+/);
  return words.every(word => word === "di" ? candidates.includes(word)
    : haystack.includes(word) || candidates.some(candidate => isMinorTypo(word, candidate)));
}
