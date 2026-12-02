import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

import { COMPANY_CATEGORIES, companyCategoryMatchesQuery } from "./companyCategories.ts";
import { departments, resolveDepartmentRole } from "./departments.ts";
import { occupationChoices, occupationReference, readPrimaryOccupation } from "./primary-occupation.ts";
import {
  SAFETY_MEDICAL_COMPANY_CATEGORY_ID,
  SAFETY_MEDICAL_COMPANY_SERVICES,
  SAFETY_MEDICAL_DEPARTMENT_ID,
  SAFETY_MEDICAL_OCCUPATIONS,
  safetyMedicalProfileValues,
  safetyMedicalCompanyServiceLabel,
} from "./safety-medical-taxonomy.ts";

const locales = ["de", "en", "es", "it", "cs", "hu", "nl", "nl-BE", "sv", "fr", "pl", "pt-PT", "zh-Hans", "ja", "ko", "ru", "uk"];

test("Sicherheit und Sanitätsdienst ist eine eindeutige zentrale Crew-Kategorie", () => {
  const department = departments.find((item) => item.id === SAFETY_MEDICAL_DEPARTMENT_ID);
  assert.ok(department);
  assert.equal(departments.filter((item) => item.id === SAFETY_MEDICAL_DEPARTMENT_ID).length, 1);
  assert.deepEqual(department.roles, SAFETY_MEDICAL_OCCUPATIONS.map((role) => role.label));
  assert.equal(new Set(SAFETY_MEDICAL_OCCUPATIONS.map((role) => role.id)).size, SAFETY_MEDICAL_OCCUPATIONS.length);
});

test("alte Sanitäts- und Brandwachenrollen bleiben nicht im Gewerk Set und Logistik", () => {
  const setLogistics = departments.find((item) => item.id === "set-logistik");
  assert.ok(setLogistics);
  assert.equal(setLogistics.roles.includes("Medic / Set-Arzt"), false);
  assert.equal(setLogistics.roles.includes("Fire Safety Officer"), false);
});

test("passende Firmenkategorie und Leistungen sind zentral definiert", () => {
  assert.equal(COMPANY_CATEGORIES.filter((item) => item.id === SAFETY_MEDICAL_COMPANY_CATEGORY_ID).length, 1);
  assert.equal(new Set(SAFETY_MEDICAL_COMPANY_SERVICES.map((service) => service.id)).size, SAFETY_MEDICAL_COMPANY_SERVICES.length);
});

test("Medical Team und bisherige Suchbegriffe finden dieselbe Firmenkategorie", () => {
  const category = COMPANY_CATEGORIES.find(item => item.id === SAFETY_MEDICAL_COMPANY_CATEGORY_ID);
  for (const query of ["Medical Team", "Set Medic", "Set Doctor", "Sanitätsdienst", "Sanitaetsdienst", "Brandwache", "Medizinische Fachberatung"]) {
    assert.equal(companyCategoryMatchesQuery(category.id, query), true, query);
  }
  const crew = safetyMedicalProfileValues("medical team");
  for (const role of ["Set-Sanitäter/in / Set Medic", "Arzt/Ärztin am Set", "Notfallsanitäter/in"]) assert.ok(crew.includes(role));
});

test("ärztliche und erweiterte Rettungstätigkeit bleiben eigene auswählbare Berufe ohne Altwerte umzudeuten", () => {
  for (const label of ["Arzt/Ärztin am Set", "Notfallsanitäter/in"]) {
    const choices = occupationChoices([label]);
    assert.equal(choices.length, 1);
    assert.equal(choices[0].departmentId, SAFETY_MEDICAL_DEPARTMENT_ID);
    assert.equal(choices[0].roleId, `${SAFETY_MEDICAL_DEPARTMENT_ID}/${encodeURIComponent(label)}`);
    assert.deepEqual(readPrimaryOccupation(occupationReference(choices[0])), choices[0]);
  }
  assert.equal(resolveDepartmentRole(SAFETY_MEDICAL_DEPARTMENT_ID, "Set-Arzt"), "Set-Sanitäter/in / Set Medic");
  assert.equal(resolveDepartmentRole(SAFETY_MEDICAL_DEPARTMENT_ID, "Paramedic"), "Rettungssanitäter/in");
  assert.equal(readPrimaryOccupation({departmentId: "set-logistik", roleId: `set-logistik/${encodeURIComponent("Medic / Set-Arzt")}`})?.label, "Set-Sanitäter/in / Set Medic");
});

test("alle unterstützten Sprachen enthalten Kategorie, Hinweise und Leistungen", () => {
  for (const locale of locales) {
    const messages = JSON.parse(fs.readFileSync(path.join(process.cwd(), "messages", `${locale}.json`), "utf8"));
    assert.equal(typeof messages.SafetyMedical?.department, "string", locale);
    assert.equal(typeof messages.SafetyMedical?.companyCategory, "string", locale);
    assert.equal(typeof messages.SafetyMedical?.qualificationNotice, "string", locale);
    const roles = messages.Taxonomy.roles[SAFETY_MEDICAL_DEPARTMENT_ID];
    const forms = messages.Taxonomy.roleForms[SAFETY_MEDICAL_DEPARTMENT_ID];
    const doctorLabels = [roles.r_f4b88b991a38, ...Object.values(forms.r_f4b88b991a38)];
    for (const key of ["r_972d7ff7233a", "r_deefff77f871", "r_63a9f32e6a72"]) {
      for (const label of [roles[key], ...Object.values(forms[key])]) assert.ok(!doctorLabels.includes(label), `${locale}: a medic must not display as a doctor`);
    }
    for (const service of SAFETY_MEDICAL_COMPANY_SERVICES) {
      assert.equal(typeof messages.SafetyMedical?.services?.[service.id], "string", `${locale}:${service.id}`);
      assert.equal(safetyMedicalCompanyServiceLabel(service.label, key => key.split('.').reduce((value, part) => value[part], messages.SafetyMedical)), messages.SafetyMedical.services[service.id]);
    }
    assert.equal(safetyMedicalCompanyServiceLabel("Our own service description", () => { throw Error("Free text must be preserved"); }), "Our own service description");
  }
});
