import { isConfiguredAdmin } from "./admin-policy";
import { isGenieBetaAccount } from "./genie-access";

/** Server-configured Smart grants do not grant administration or personal Genie quotas. */
export function unifiedSearchAccess(userId: string | null, adminUserIds?: string, betaUserIds?: string, smartUserIds?: string) {
  const allowed = isConfiguredAdmin(userId, adminUserIds) || isGenieBetaAccount(userId, betaUserIds) || isGenieBetaAccount(userId, smartUserIds);
  return { canReadResults: allowed, canInterpret: allowed, tier: "development" as const };
}
