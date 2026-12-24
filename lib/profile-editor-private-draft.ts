import { gunzipSync, gzipSync } from "node:zlib";

export function compressProfileEditorDraft(draft: Record<string, unknown>) {
  return gzipSync(Buffer.from(JSON.stringify(draft), "utf8")).toString("base64");
}

export function expandProfileEditorDraft(encoded: string): Record<string, unknown> {
  const value: unknown = JSON.parse(gunzipSync(Buffer.from(encoded, "base64")).toString("utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid profile editor draft");
  return value as Record<string, unknown>;
}

// Keep the ordinary quick-start schema (including title, selection, progress
// and request keys) readable by reminder and admin consumers. Only a company
// description that would exceed the metadata budget needs a private encoding.
function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function companySection(quickStart: unknown) {
  return record(record(record(quickStart)?.sections)?.company);
}

const descriptionKey = "descriptionGzip";
const descriptionLimit = 3000;

export function readSetupDescription(quickStart: unknown) {
  const company = companySection(quickStart);
  if (!company || company[descriptionKey] == null) return quickStart;
  // Never mutate a shared Clerk result and never return encoded data to the UI.
  const copy = structuredClone(quickStart);
  const restored = companySection(copy)!;
  const encoded = restored[descriptionKey];
  delete restored[descriptionKey];
  // A previous server version may have written a newer plain text value.
  if (typeof restored.description === "string" && restored.description) return copy;
  if (typeof encoded !== "string" || !encoded || encoded.length > 7000) throw new Error("Invalid saved description");
  // A JSON string uses at most six bytes for each escaped UTF-16 code unit.
  const text: unknown = JSON.parse(gunzipSync(Buffer.from(encoded, "base64"), { maxOutputLength: 6 * descriptionLimit + 2 }).toString("utf8"));
  if (typeof text !== "string" || text.length > descriptionLimit) throw new Error("Invalid saved description");
  restored.description = text;
  return copy;
}

/** Operates only on the already normalized, newly submitted snapshot. */
export function storeSetupDescription(quickStart: unknown, previous: unknown, overBudget: boolean) {
  const company = companySection(quickStart);
  if (!company || typeof company.description !== "string") return;
  // Clerk deep-merges nested keys. A shorter edit or removal must clear the
  // old encoded value atomically, or it could reappear on the next visit.
  if (companySection(previous)?.[descriptionKey] != null) company[descriptionKey] = null;
  if (!overBudget || !company.description) return;
  const text = JSON.stringify(company.description);
  const encoded = gzipSync(text).toString("base64");
  if (encoded.length >= Buffer.byteLength(text)) return;
  company.description = "";
  company[descriptionKey] = encoded;
}
