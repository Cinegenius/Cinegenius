/** Configuration is supplied by server callers only, never by request data.
 * A product grant does not imply an administrator or content-access grant. */
export function isGenieBetaAccount(userId: string | null, configuredIds?: string): boolean {
  if (!userId || !/^user_[A-Za-z0-9]{1,128}$/.test(userId) || !configuredIds?.trim()) return false;
  if (configuredIds.length > 8192) return false;
  const ids = configuredIds.split(",").map(id => id.trim());
  // A malformed configuration fails closed as a whole, including empty entries.
  if (ids.length > 64 || ids.some(id => !/^user_[A-Za-z0-9]{1,128}$/.test(id))) return false;
  return ids.includes(userId);
}

export function hasPersonalGenieAccess(userId: string | null, ownerId?: string, betaIds?: string): boolean {
  return !!userId && (userId === ownerId?.trim() || isGenieBetaAccount(userId, betaIds));
}
