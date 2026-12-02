import { MEDICAL_COMPANY_CATEGORIES } from "./medical-offer-catalog";
/** Additive specialisms. Groups are presentation metadata, never stored categories. */
export const ADDITIONAL_COMPANY_DIRECTIONS = [
  ["produktionsservice", "Produktionsservice & Fixer"],
  ["film-tv-studio", "Film- & TV-Studio"],
  ["virtual-production", "Virtual Production"],
  ["animationsstudio", "Animationsstudio"],
  ["motion-design", "Motion Design"],
  ["setbau-dekorbau", "Setbau & Dekorbau"],
  ["sfx-pyrotechnik", "SFX & Pyrotechnik"],
  ["stunt-service", "Stunt-Service"],
  ["produktionslogistik", "Produktionslogistik"],
  ["transportservice", "Transportservice"],
  ["mobile-setversorgung", "Mobile Setversorgung"],
  ["schnittstudio", "Schnittstudio"],
  ["color-grading", "Color Grading"],
  ["tonpostproduktion", "Tonpostproduktion"],
  ["synchronstudio", "Synchronstudio"],
  ["untertitelung", "Untertitelungsservice"],
  ["audiodeskription", "Audiodeskription"],
  ["filmverleih", "Filmverleih"],
  ["filmvertrieb", "Filmvertrieb & Weltvertrieb"],
  ...MEDICAL_COMPANY_CATEGORIES,
] as const;

// Search-only vocabulary: it never classifies a company's free-text services.
export const COMPANY_DIRECTION_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "sanitaetsdienst-brandschutz": ["Medical Team", "Medical-Team", "Medical Services", "Set Medic", "Setmedic", "Set-Medic", "Set-Arzt", "Set-Ärztin", "Set Doctor", "Notfallsanitäter", "Notfallsanitäterin", "Sanitätsdienst", "Sanitaetsdienst", "Medizinische Fachberatung", "Brandwache", "Brandschutz", "fire watch", "fire safety", "equipe médica", "equipo médico", "équipe médicale"],
  "medizin-requisitenverleih": ["medical props", "Medizintechnik", "Krankenbett", "Rollstuhl", "hospital equipment", "utilería médica", "adereços médicos", "accessoires médicaux"],
  "medizin-motivservice": ["Krankenhaus", "Arztpraxis", "hospital location", "medical locations", "localizaciones médicas", "locais médicos", "lieux médicaux"],
  requisite: ["Requisitenverleih", "Requisitenfundus", "Fundus", "props", "prop rental", "prop house", "locação de objetos", "acervo de objetos", "utilería", "renta de utilería", "accessoires", "location d’accessoires"],
  kostumfundus: ["Kostümverleih", "Fundus", "wardrobe rental", "locação de figurinos", "acervo de figurinos", "renta de vestuario", "location de costumes"],
  produktionsservice: ["production service", "fixer", "produção executiva", "servicios de producción", "production exécutive"],
  filmproduktion: ["produtora", "productora", "société de production"],
  lichtverleih: ["lighting rental", "locação de iluminação", "renta de iluminación", "location éclairage"],
  kameraverleih: ["camera rental", "locação de câmeras", "renta de cámaras", "location de caméras"],
  "grip-verleih": ["grip", "maquinaria", "machinerie"],
  postproduktion: ["post production", "pós-produção", "posproducción", "post-production"],
  "setbau-dekorbau": ["set construction", "cenografia", "construcción de decorados", "construction de décors"],
  "stunt-service": ["stunts", "dublês", "dobles de acción", "cascades"],
  filmverleih: ["film distribution", "distribuidora", "distribución cinematográfica", "distribution cinéma"],
  filmvertrieb: ["world sales", "sales agent", "vendas internacionais", "ventas internacionales", "ventes internationales"],
  "film-tv-studio": ["soundstage", "estúdio", "estudio de rodaje", "plateau de tournage"],
  synchronstudio: ["dubbing", "dublagem", "doblaje", "doublage"],
  untertitelung: ["subtitles", "legendagem", "subtitulación", "sous-titrage"],
};

export const COMPANY_DIRECTION_GROUPS = [
  { id: "production", categories: ["filmproduktion", "produktionsservice", "hochzeit", "werbeagentur"] },
  { id: "rental", categories: ["lichtverleih", "kameraverleih", "tonverleih", "grip-verleih", "fahrzeugverleih", "drohnen", "equipment-hersteller", "medizin-requisitenverleih"] },
  { id: "studios", categories: ["film-tv-studio", "fotostudio", "virtual-production", "tonstudio", "musikproduktion"] },
  { id: "post", categories: ["postproduktion", "schnittstudio", "color-grading", "tonpostproduktion", "vfx-studio", "animationsstudio", "motion-design", "synchronstudio", "untertitelung", "audiodeskription"] },
  { id: "agencies", categories: ["casting-agentur", "talent-agentur", "location-agentur", "medizin-motivservice"] },
  { id: "art", categories: ["requisite", "kostumfundus", "setbau-dekorbau", "sfx-pyrotechnik", "stunt-service"] },
  { id: "services", categories: ["produktionslogistik", "transportservice", "mobile-setversorgung", "catering-setverpflegung", "sanitaetsdienst-brandschutz"] },
  { id: "animals", categories: ["tiervermittlung", "filmhundagentur", "tiertraining-film-medien"] },
  { id: "distribution", categories: ["filmverleih", "filmvertrieb", "onlinemedien"] },
  { id: "other", categories: ["sonstiges"] },
] as const;
