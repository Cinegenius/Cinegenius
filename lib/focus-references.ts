export const FOCUS_INTERNAL_KINDS = [
  "profile", "company", "project", "location", "prop", "equipment", "fundus",
  "job", "spotlight", "school", "organization", "news", "app", "animal",
] as const;
export type FocusInternalKind = typeof FOCUS_INTERNAL_KINDS[number];
export const MAX_FOCUS_REFERENCES = 30;
export type FocusTarget = {
  kind: FocusInternalKind; id: string; label: string; href: string; hint?: string;
};
export type FocusReference = (
  | { kind: FocusInternalKind; id: string }
  | { kind: "external"; url: string }
) & { label: string; role?: string };
export type FocusDestination = {kind: FocusReference["kind"]; href: string; label: string; role?: string};

export function isFocusInternalKind(kind: unknown): kind is FocusInternalKind {
  return typeof kind === "string" && FOCUS_INTERNAL_KINDS.some(item => item === kind);
}
export function isFocusTargetId(kind: FocusInternalKind, id: unknown): id is string {
  return typeof id === "string" && (kind === "profile"
    ? /^[a-zA-Z0-9_-]{1,128}\.[a-f0-9]{64}$/.test(id)
    : /^[a-zA-Z0-9_-][a-zA-Z0-9_.:-]{0,199}$/.test(id));
}

// No network request or unfurl. All internal destinations must use the picker.
// Keep the existing campaign/payment checks separate from general website links.
const reserved = /(^|\.)(localhost|local|internal|home|lan|onion|invalid|test|example|arpa|cinegenius\.(co|de)|paypal\.(com|me)|kickstarter\.com|seedandspark\.com|startnext\.com|indiegogo\.com)$/i;
const unsafe = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
export function normalizeFocusExternal(raw: string): string | null {
  const value = raw.trim();
  if (value.length > 512 || !/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value) || /[\s\\]/.test(value) || unsafe.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, "");
    if (url.protocol !== "https:" || url.username || url.password || url.port || reserved.test(host)
        || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host)
        || host.length > 253 || unsafe.test(decodeURIComponent(url.pathname + url.search + url.hash))) return null;
    url.hostname = host;
    return url.href.length <= 512 ? url.href : null;
  } catch { return null; }
}

function displayText(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max || unsafe.test(value)) return null;
  return value.trim();
}

export function parseFocusReferences(input: unknown): FocusReference[] | null {
  if (!Array.isArray(input) || input.length > MAX_FOCUS_REFERENCES) return null;
  const refs: FocusReference[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const {kind, id} = item;
    const keys = ["label", "kind", "role", kind === "external" ? "url" : "id"];
    if (Object.keys(item).some(k => !keys.includes(k))) return null;
    const label = displayText(item.label, 180);
    const role = item.role === undefined ? "" : displayText(item.role, 80);
    if (!label || role === null) return null;
    const fields = role ? {label,role} : {label};
    let key: string;
    if (kind === "external") {
      const url = typeof item.url === "string" && normalizeFocusExternal(item.url);
      if (!url) return null;
      refs.push({kind,url,...fields});
      key = url;
    } else {
      if (!isFocusInternalKind(kind) || !isFocusTargetId(kind, id)) return null;
      refs.push({kind,id,...fields});
      key = kind + ":" + id;
    }
    if (seen.has(key)) return null;
    seen.add(key);
  }
  return refs;
}

/** Leave room for jsonb formatting and the reviewed command envelope. */
export function focusContentFits(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).length <= 38000;
}
