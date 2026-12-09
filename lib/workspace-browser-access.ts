/** Separate three-account browser pilot. Existing admin/Smart/team roles do not
 * grant entry, and entry never grants access to another person's documents. */
export function canUseWorkspaceBrowser(accountId: string | null | undefined, configured: string | undefined): boolean {
  const account = /^user_[A-Za-z0-9]{1,128}$/;
  if (!accountId || !account.test(accountId) || !configured || configured.length > 512) return false;
  const ids = configured.split(',').map(value => value.trim());
  return ids.length === 3 && new Set(ids).size === 3 && ids.every(id => account.test(id)) && ids.includes(accountId);
}
