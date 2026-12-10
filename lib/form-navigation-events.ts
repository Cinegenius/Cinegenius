export const BEFORE_FORM_NAVIGATION_EVENT = "cinegenius:before-form-navigation";
export type FormNavigationDetail = { onStay: (restore: () => void) => void };

/** Dismiss top-layer surfaces before the draft guard takes focus. Editable
 * surfaces may restore themselves if the user cancels this navigation. */
export function announceFormNavigation() {
  if (typeof window === "undefined") return;
  const restorers = new Set<() => void>();
  window.dispatchEvent(new CustomEvent<FormNavigationDetail>(BEFORE_FORM_NAVIGATION_EVENT, {
    detail: { onStay: restore => { restorers.add(restore); } },
  }));
  return restorers.size ? () => { for (const restore of restorers) restore(); } : undefined;
}
