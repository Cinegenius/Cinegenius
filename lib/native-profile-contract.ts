/** Presentation only. Native callers still need their current account/session/lease guards. */
export const NATIVE_PROFILE_LINKS = [
  {id: "profile", href: "/profile"},
  {id: "saved", href: "/favorites"},
  {id: "colleagues", href: "/messages?view=friends"},
  {id: "homies", href: "/messages?view=friends&homies=1"},
  {id: "settings", href: "/dashboard?tab=settings"},
] as const;
export type NativeProfileIdentity = {accountId: string; sessionId: string; locale: string};
export type NativeProfileAction = {id: "identity" | typeof NATIVE_PROFILE_LINKS[number]["id"] | "signOut"; label: string};
export type NativeProfilePresentation = {
  version: 1; accountId: string; title: string; displayName: string; email: string; actions: NativeProfileAction[];
};

export function nativeProfilePresentation(account: {
  signedIn: boolean; ready: boolean; signingOut: boolean; identity?: NativeProfileIdentity;
  title: string; displayName: string; email: string; signOutLabel: string;
  links: readonly {id: string; href: string; label: string}[];
}): {scope: string; value: NativeProfilePresentation} | null {
  const identity = account.identity;
  if (!account.signedIn || !account.ready || account.signingOut || !identity?.accountId || !identity.sessionId || !identity.locale) return null;
  if (account.links.length !== NATIVE_PROFILE_LINKS.length || NATIVE_PROFILE_LINKS.some((link, i) => account.links[i].id !== link.id || account.links[i].href !== link.href)) return null;
  const value: NativeProfilePresentation = {
    version: 1, accountId: identity.accountId, title: account.title, displayName: account.displayName, email: account.email,
    actions: [{id: "identity", label: account.title}, ...NATIVE_PROFILE_LINKS.map((link, i) => ({id: link.id, label: account.links[i].label})), {id: "signOut", label: account.signOutLabel}],
  };
  // Internal React identity only: neither the raw session nor this scope goes into the DOM.
  return {scope: JSON.stringify([identity.accountId, identity.sessionId, identity.locale, value]), value};
}

export function nativeProfileContractJSON(value: NativeProfilePresentation, revision: string): string {
  return JSON.stringify({...value, revision}).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
