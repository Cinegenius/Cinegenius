import test from "node:test";
import assert from "node:assert/strict";
import { ALL_LICENSES, licenseDetails } from "./licenses.ts";

test("technical references are separate from the name, including its abbreviation", () => {
  const examples = [
    ["Elektrotechnisch unterwiesene Person (EuP)", "DIN VDE 0105-100", "elektro-veranstaltung"],
    ["Bediener von Hubarbeitsbühnen", "DGUV Grundsatz 308-008", "hebebuehnen"],
    ["Teleskopstaplerschein", "Befähigungsnachweis DGUV 308-009", "hebebuehnen"],
  ];
  for (const [title, reference, category] of examples) {
    assert.deepEqual(licenseDetails(`${title} (${reference})`), { category, title, reference });
  }
  assert.deepEqual(licenseDetails("Sachkundige/r für Anschlagmittel"), {
    category: "arbeitssicherheit", title: "Sachkundige/r für Anschlagmittel",
  });
});

test("all catalogue descriptions retain the full qualification and any restrictions", () => {
  for (const { label } of ALL_LICENSES) {
    const { code, title, reference, category } = licenseDetails(label);
    assert.ok(category);
    assert.equal((code ? code + " – " : "") + title + (reference ? " (" + reference + ")" : ""), label);
  }
  assert.equal(licenseDetails("CE 79 – Lastzüge").code, "CE 79");
  assert.equal(licenseDetails("B – Pkw (nur Automatik)").title, "Pkw (nur Automatik)");
});

test("free text stays intact even when it resembles a catalogue reference", () => {
  for (const title of ["Eigener Nachweis (DIN 123)", "IPAF (3b)", "内装工事", "C++ – Schulung", "A/B", ""]) {
    assert.deepEqual(licenseDetails(title), { title, category: undefined });
  }
});
