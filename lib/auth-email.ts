/** Shared syntax check before contacting Clerk or requesting a terms receipt.
 * Leave the spelling, address ownership and final provider checks to Clerk. */
export function isValidAuthEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (!email || email.length > 254 || /[\s\p{Cc}]/u.test(email)) return false;

  const [local, domain, extra] = email.split("@");
  if (!local || !domain || extra !== undefined) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (/[()<>,;:"\\[\]]/.test(local)) return false;

  const labels = domain.split(".");
  return labels.length > 1 && labels.every(label =>
    !label.startsWith("-") && !label.endsWith("-") && /^[\p{L}\p{M}\p{N}-]+$/u.test(label)
  );
}
