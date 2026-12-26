import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isAppLocale, type AppLocale } from "@/lib/i18n/locales";
import { REGISTRATION_TERMS_VERSION, REGISTRATION_TERMS_SOURCE, REGISTRATION_TERMS_METADATA_KEY } from "@/lib/registration-terms";

// New submissions must use the current version. A verified creation webhook
// may arrive later for a registration started under the preceding terms.
const signedTermsSources = new Map<string, string>([
  [REGISTRATION_TERMS_VERSION, REGISTRATION_TERMS_SOURCE],
  ["2026-12-12.1", "2dec04d66c6c30f91df2406099997900d3bb3d9b"],
]);

const MAX_COMPLETION_DELAY = 7 * 24 * 60 * 60 * 1000;
function signingKey() {
  const secret = process.env.CLERK_WEBHOOK_SECRET;
  if (!secret) throw new Error("Registration receipt unavailable");
  // Independent purpose-bound key; never expose or use the Svix signing format.
  return createHmac("sha256", secret).update("cinegenius/registration-terms/v1").digest();
}
function mac(value: string) { return createHmac("sha256", signingKey()).update(value).digest(); }
function emailBinding(email: string) { return mac(`email:${email.trim().toLowerCase()}`).toString("base64url"); }
// Keep already-issued receipts and Clerk-verified provider identities compatible.
// New typed addresses are checked with isValidAuthEmail before a receipt is issued.
function validRegistrationEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^\S+@\S+\.\S+$/.test(value.trim());
}
export function createRegistrationTermsReceipt(email: string, locale: AppLocale, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ version: REGISTRATION_TERMS_VERSION, source: REGISTRATION_TERMS_SOURCE,
    locale, acceptedAt: now, email: emailBinding(email) })).toString("base64url");
  return `${payload}.${mac(`receipt:${payload}`).toString("base64url")}`;
}

// OAuth can hide the address until Clerk transfers the verified identity.
// Require Clerk's own legal acceptance and matching external identity on the signed creation event.
export function createProviderTermsReceipt(provider: "oauth_google" | "oauth_apple", locale: AppLocale, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ version: REGISTRATION_TERMS_VERSION, source: REGISTRATION_TERMS_SOURCE,
    locale, acceptedAt: now, provider })).toString("base64url");
  return `${payload}.${mac(`receipt:${payload}`).toString("base64url")}`;
}

/** Called only with a signature-verified user.created event. No client timestamp is trusted. */
export function registrationTermsFromCreatedUser(data: Record<string, unknown>) {
  const metadata = data.unsafe_metadata as Record<string, unknown> | undefined;
  const token = metadata?.[REGISTRATION_TERMS_METADATA_KEY];
  if (typeof token !== "string" || token.length > 1600 || !/^user_[A-Za-z0-9]+$/.test(String(data.id))) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;
  const expected = mac(`receipt:${payload}`), actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  let receipt: Record<string, unknown>;
  try { receipt = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { return null; }
  if (!receipt || typeof receipt.version !== "string" || typeof receipt.source !== "string"
    || signedTermsSources.get(receipt.version) !== receipt.source
    || !isAppLocale(receipt.locale) || typeof receipt.acceptedAt !== "number" || !Number.isSafeInteger(receipt.acceptedAt)
    || typeof data.created_at !== "number" || !Number.isSafeInteger(data.created_at)
    || receipt.acceptedAt < 1 || data.created_at < receipt.acceptedAt - 60_000 || data.created_at - receipt.acceptedAt > MAX_COMPLETION_DELAY) return null;
  const addresses = Array.isArray(data.email_addresses) ? data.email_addresses : [];
  const primary = addresses.find((e: { id?: string }) => e?.id === data.primary_email_address_id);
  if (!primary || !validRegistrationEmail(primary.email_address) || primary.verification?.status !== "verified") return null;
  if (receipt.provider === "oauth_google" || receipt.provider === "oauth_apple") {
    const accepted = data.legal_accepted_at;
    const provider = receipt.provider;
    if (typeof accepted !== "number" || !Number.isSafeInteger(accepted)
      || accepted < receipt.acceptedAt - 60_000 || accepted > receipt.acceptedAt + 15 * 60_000
      || Math.abs(data.created_at - accepted) > 15 * 60_000
      || !Array.isArray(data.external_accounts) || !data.external_accounts.some(account =>
        (account?.provider === provider || account?.provider === provider.slice(6))
        && account?.verification?.status === "verified" && validRegistrationEmail(account.email_address)
        && emailBinding(account.email_address) === emailBinding(primary.email_address))) return null;
  } else if (receipt.email !== emailBinding(primary.email_address)) return null;
  return { version: receipt.version, sourceRevision: receipt.source, locale: receipt.locale,
    acceptedAt: new Date(receipt.acceptedAt).toISOString(), method: "registration_checkbox" };
}

export async function persistRegistrationTerms(data: Record<string, unknown>) {
  const receipt = registrationTermsFromCreatedUser(data);
  if (!receipt) return;
  const { clerkClient } = await import("@clerk/nextjs/server");
  const clerk = await clerkClient();
  const user = await clerk.users.getUser(data.id as string);
  // Preserve the first recorded acceptance and all unrelated metadata on retries.
  if (user.privateMetadata[REGISTRATION_TERMS_METADATA_KEY]) return;
  await clerk.users.updateUserMetadata(user.id, { privateMetadata: { [REGISTRATION_TERMS_METADATA_KEY]: receipt } });
}
