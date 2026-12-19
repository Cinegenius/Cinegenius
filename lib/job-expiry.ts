/** Inclusive calendar date in the publisher's explicitly stored time zone.
 * Absence is allowed for private drafts and untouched legacy listings only. */
export type JobExpiry = { date: string; timeZone: string };

export function jobExpiry(value: unknown): JobExpiry | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some(key => key !== "date" && key !== "timeZone")) return null;
  if (typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || row.date < "2000-01-01" || row.date > "9998-12-31") return null;
  const date = new Date(`${row.date}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== row.date) return null;
  if (typeof row.timeZone !== "string" || row.timeZone.length > 100 || !/^(?:UTC|[A-Za-z_]+\/[A-Za-z0-9_+\-/]+)$/.test(row.timeZone)) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: row.timeZone }).format(date); } catch { return null; }
  return { date: row.date, timeZone: row.timeZone };
}

export function jobExpiryToday(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)!.value).join("-");
}

export function jobExpiryError(value: unknown, required = true, now = new Date()): "required" | "invalid" | "past" | null {
  if (value === undefined || value === null) return required ? "required" : null;
  const expiry = jobExpiry(value);
  if (!expiry) return "invalid";
  return expiry.date < jobExpiryToday(expiry.timeZone, now) ? "past" : null;
}

/** Invalid explicit values fail closed; an absent date never rewrites legacy offers. */
export function jobHasExpired(metadata: Record<string, unknown> | null | undefined, now = new Date()): boolean {
  if (!metadata || !Object.hasOwn(metadata, "job_expiry")) return false;
  return jobExpiryError(metadata.job_expiry, true, now) !== null;
}

export function browserJobTimeZone(): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return jobExpiry({ date: "2030-01-01", timeZone }) ? timeZone : "UTC";
}
