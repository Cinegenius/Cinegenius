/** Smart searches public catalogues for visitors and members alike.
 * Legacy grant arguments remain accepted for older callers; they grant no
 * administration rights, private data access or personal AI quotas.
 */
export function unifiedSearchAccess(..._legacyGrants: [userId?: string | null, adminUserIds?: string, betaUserIds?: string, smartUserIds?: string]) {
  void _legacyGrants;
  return { canReadResults: true, canInterpret: true, tier: "public" as const };
}
