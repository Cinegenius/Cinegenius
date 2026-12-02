export const SAFETY_MEDICAL_DEPARTMENT_ID = "sicherheit-sanitaetsdienst";
export const SAFETY_MEDICAL_DEPARTMENT_LABEL = "Medical Team & Set-Sicherheit";
export const SAFETY_MEDICAL_COMPANY_CATEGORY_ID = "sanitaetsdienst-brandschutz";

export type SafetyMedicalTranslator = (key: string) => string;

export function safetyMedicalCompanyCategoryLabel(
  id: string,
  fallback: string,
  t: SafetyMedicalTranslator,
) {
  return id === SAFETY_MEDICAL_COMPANY_CATEGORY_ID ? t("companyCategory") : fallback;
}

export const SAFETY_MEDICAL_DEPARTMENT_LABELS: Record<string, string> = {
  de: SAFETY_MEDICAL_DEPARTMENT_LABEL,
  en: "Medical Team & Set Safety",
  es: "Equipo médico y seguridad en rodaje",
  it: "Team medico e sicurezza sul set",
  cs: "Zdravotnický tým a bezpečnost na place",
  hu: "Egészségügyi csapat és forgatási biztonság",
};

export const SAFETY_MEDICAL_OCCUPATIONS = [
  { id: "set-medic", label: "Set-Sanitäter/in / Set Medic", labelEn: "Set Medic", aliases: ["Set Medic", "Medic / Set-Arzt", "Set-Arzt", "Production Medic", "On-Set Medic"] },
  { id: "rettungssanitaeter", label: "Rettungssanitäter/in", labelEn: "Emergency Medical Technician", aliases: ["Rettungssanitäter", "Rettungssanitäterin", "EMT", "Paramedic"] },
  { id: "betriebssanitaeter", label: "Betriebssanitäter/in", labelEn: "Occupational First Aid Medic", aliases: ["Betriebssanitäter", "Betriebssanitäterin", "Occupational Medic"] },
  // New selections have their own IDs; legacy Set-Arzt/Paramedic aliases above
  // remain compatible and never upgrade existing members' qualifications.
  { id: "arzt-am-set", label: "Arzt/Ärztin am Set", labelEn: "Set Doctor", aliases: ["Arzt am Set", "Ärztin am Set", "Set-Ärztin", "On-Set Doctor", "Production Doctor", "Set Physician"] },
  { id: "notfallsanitaeter", label: "Notfallsanitäter/in", labelEn: "Emergency Paramedic", aliases: ["Notfallsanitäter", "Notfallsanitäterin", "Notfallsanitätsfachkraft"] },
  { id: "brandwache", label: "Brandwache / Brandsicherheitswache", labelEn: "Fire Watch / Fire Safety Watch", aliases: ["Brandwache", "Brandsicherheitswache", "Fire Watch", "Fire Safety Watch", "Fire Safety Officer"] },
  { id: "brandschutzhelfer", label: "Brandschutzhelfer/in", labelEn: "Fire Safety Assistant", aliases: ["Brandschutzhelfer", "Brandschutzhelferin", "Fire Safety Assistant"] },
  { id: "brandschutzbeauftragte", label: "Brandschutzbeauftragte/r", labelEn: "Fire Safety Officer", aliases: ["Brandschutzbeauftragter", "Brandschutzbeauftragte", "Fire Protection Officer"] },
] as const;

export const SAFETY_MEDICAL_ROLE_LABELS: Record<string, Record<string, string>> = {
  "Arzt/Ärztin am Set": {"en": "Set Doctor", "es": "Médico/a de rodaje", "it": "Medico/medica sul set", "cs": "Lékař/lékařka na place", "hu": "Forgatási orvos"},
  "Notfallsanitäter/in": {"en": "Emergency Paramedic", "es": "Paramédico/a de emergencias", "it": "Paramedico/a di emergenza", "cs": "Paramedik/paramedička", "hu": "Sürgősségi egészségügyi szakember"},
  "Set-Sanitäter/in / Set Medic": { en: "Set Medic", es: "Sanitario/a de rodaje / Set Medic", it: "Sanitario/a di set / Set Medic", cs: "Zdravotník/zdravotnice na place / Set Medic", hu: "Forgatási egészségügyi szakember / Set Medic" },
  "Rettungssanitäter/in": { en: "Emergency Medical Technician", es: "Técnico/a en emergencias sanitarias", it: "Soccorritore/trice", cs: "Zdravotnický záchranář / záchranářka", hu: "Mentőszakápoló" },
  "Betriebssanitäter/in": { en: "Occupational First Aid Medic", es: "Sanitario/a de empresa", it: "Addetto/a al primo soccorso aziendale", cs: "Podnikový zdravotník / zdravotnice", hu: "Üzemi elsősegélynyújtó" },
  "Brandwache / Brandsicherheitswache": { en: "Fire Watch / Fire Safety Watch", es: "Vigilancia de incendios", it: "Sorveglianza antincendio", cs: "Požární hlídka", hu: "Tűzőrség" },
  "Brandschutzhelfer/in": { en: "Fire Safety Assistant", es: "Auxiliar de protección contra incendios", it: "Addetto/a antincendio", cs: "Pomocník/pomocnice požární ochrany", hu: "Tűzvédelmi segítő" },
  "Brandschutzbeauftragte/r": { en: "Fire Safety Officer", es: "Responsable de protección contra incendios", it: "Responsabile antincendio", cs: "Technik/technička požární ochrany", hu: "Tűzvédelmi megbízott" },
};

export const SAFETY_MEDICAL_COMPANY_SERVICES = [
  { id: "set-medical", label: "Set-Sanitätsdienst / Set Medic" },
  { id: "emergency-medical", label: "Rettungs- und Sanitätsdienst" },
  { id: "occupational-medical", label: "Betriebssanitätsdienst" },
  { id: "set-doctor", label: "Ärztlicher Dienst am Set" },
  { id: "medical-consulting", label: "Medizinische Fachberatung" },
  { id: "fire-watch", label: "Brandwache / Brandsicherheitswache" },
  { id: "fire-safety", label: "Brandschutzunterstützung und -beratung" },
] as const;

/** Localize known selections only; preserve freely entered company services. */
export function safetyMedicalCompanyServiceLabel(value: string, t: SafetyMedicalTranslator): string {
  const service = SAFETY_MEDICAL_COMPANY_SERVICES.find(item => item.label === value);
  return service ? t(`services.${service.id}`) : value;
}

export const SAFETY_MEDICAL_LEGACY_REFERENCES = [
  { roleId: `set-logistik/${encodeURIComponent("Medic / Set-Arzt")}`, departmentId: "set-logistik", targetLabel: "Set-Sanitäter/in / Set Medic" },
  { roleId: `set-logistik/${encodeURIComponent("Fire Safety Officer")}`, departmentId: "set-logistik", targetLabel: "Brandwache / Brandsicherheitswache" },
] as const;

export function safetyMedicalSearchTerms(query: string): boolean {
  const q = query.trim().toLocaleLowerCase("de");
  return ["medical team", "medical-team", "medical services", "medizin", "sanität", "sanitaet", "set medic", "setmedic", "set-medic", "set-arzt", "set-ärztin", "set doctor", "arzt am set", "ärztin am set", "notfallsan", "rettung", "betriebssan", "brandwache", "brandsicherheit", "brandschutz", "fire watch", "fire safety", "paramedic", "emt"].some(term => q.includes(term));
}

export function safetyMedicalProfileValues(query: string): string[] {
  if (!safetyMedicalSearchTerms(query)) return [];
  return [...new Set(SAFETY_MEDICAL_OCCUPATIONS.flatMap(role => [role.label, role.labelEn, ...role.aliases]))];
}
