export const REGISTRATION_STEPS = ["started", "input", "requested", "verified", "completed"] as const;
export type RegistrationStep = typeof REGISTRATION_STEPS[number];
export type RegistrationDay = { day: string } & Record<RegistrationStep, number>;
export const REGISTRATION_ZONE = "Europe/Berlin";

/** Subtract calendar days, not 24-hour intervals from a local timestamp (DST). */
export function registrationDays(now = new Date()): string[] {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: REGISTRATION_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const midnight = Date.parse(today + "T00:00:00Z");
  return Array.from({ length: 7 }, (_, index) =>
    new Date(midnight - index * 86_400_000).toISOString().slice(0, 10));
}

/** A missing row means no observations. An incomplete response must never look like zero. */
export function parseRegistrationDays(rows: unknown, days: string[]): RegistrationDay[] {
  const remaining = new Set(days);
  if (!Array.isArray(rows) || rows.length > days.length) throw new Error("invalid_registration_days");
  return rows.map(row => {
    if (!row || !remaining.delete(row.day) ||
        !REGISTRATION_STEPS.every(key => Number.isSafeInteger(row[key]) && row[key] >= 0)) {
      throw new Error("invalid_registration_counts");
    }
    const { day, started, input, requested, verified, completed } = row;
    return { day, started, input, requested, verified, completed };
  });
}
