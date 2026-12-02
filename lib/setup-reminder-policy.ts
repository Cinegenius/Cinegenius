import { hasProfileBasics, requiredSetupDestination, type SetupProgress } from "./profile-setup-flow";

export const REMINDER_DAY_MS = 86_400_000;
export const REMINDER_RETRY_MS = 23 * 3_600_000;
export type ReminderTemplate = { subject: string; body: string };
export type ReminderSettings = {
  enabled: boolean; first_days: number; second_days: number; revision: number;
  cutoff_at: string | null; templates: { first: ReminderTemplate; second: ReminderTemplate };
};
export type ReminderAccount = {
  id: string; createdAt: number; firstName: string | null; lastName: string | null;
  banned?: boolean; locked?: boolean; primaryEmailAddressId: string | null;
  emailAddresses: { id: string; emailAddress: string; verification?: { status: string } | null }[];
  privateMetadata: Record<string, unknown>;
};
export type ReminderFacts = {
  profile: Parameters<typeof hasProfileBasics>[0];
  hasPublishedCompany: boolean; hasSubmittedOffer: boolean;
};

/** Optional photos, additional occupations and a missing public Crew profile are never reasons to mail a completed provider. */
export function reminderEligibility(user: ReminderAccount, facts: ReminderFacts) {
  const raw = user.privateMetadata.cinegeniusOnboarding;
  const progress: SetupProgress = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as SetupProgress : null;
  const primary = user.emailAddresses.find(email => email.id === user.primaryEmailAddressId);
  const result = (reason: string, href: string | null = null) => ({ eligible: reason === "incomplete", reason, href,
    email: primary?.emailAddress ?? null });
  if (user.banned || user.locked) return result("restricted");
  if (!Number.isFinite(user.createdAt) || user.createdAt <= 0) return result("unavailable");
  if (progress?.setupComplete === true || hasProfileBasics(facts.profile) || facts.hasPublishedCompany) return result("complete");
  if (facts.hasSubmittedOffer) return result("review");
  if (!primary || primary.verification?.status !== "verified" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primary.emailAddress)) return result("unverified");
  return result("incomplete", requiredSetupDestination(facts.profile, progress));
}

export function parseReminderSettings(value: unknown): Omit<ReminderSettings, "cutoff_at"> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as ReminderSettings;
  if (typeof v.enabled !== "boolean" || !Number.isSafeInteger(v.revision) || v.revision < 0
    || !Number.isInteger(v.first_days) || v.first_days < 1 || v.first_days > 90
    || !Number.isInteger(v.second_days) || v.second_days <= v.first_days || v.second_days > 180) return null;
  for (const key of ["first", "second"] as const) {
    const template = v.templates?.[key];
    if (!template || typeof template.subject !== "string" || !template.subject.trim() || template.subject.length > 160 || /[\r\n]/.test(template.subject)
      || typeof template.body !== "string" || !template.body.trim() || template.body.length > 3000) return null;
  }
  return { enabled: v.enabled, revision: v.revision, first_days: v.first_days, second_days: v.second_days,
    templates: { first: { ...v.templates.first }, second: { ...v.templates.second } } };
}

export function safeReminderResumePath(value: unknown): value is string {
  return typeof value === "string" && ["/profile-setup?resume=1", "/profile-setup?welcome=1",
    "/company-setup?onboarding=1&resume=1", "/guided-profile?resume=1",
    "/guided-listing?type=location&resume=1", "/guided-listing?type=equipment&resume=1"].includes(value);
}

export function setupReminderSchedulerEnabled(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV === "production" && env.SETUP_REMINDERS_ENABLED === "true";
}
