import { isConfiguredAdmin } from "./admin-policy";
import { isGenieBetaAccount } from "./genie-access";

/** Explicit product beta access is independent of the existing admin access. */
export function unifiedSearchAccess(userId: string | null, adminUserIds?: string, betaUserIds?: string) {
  const allowed = isConfiguredAdmin(userId, adminUserIds) || isGenieBetaAccount(userId, betaUserIds);
  return { canReadResults: allowed, canInterpret: allowed, tier: "development" as const };
}
