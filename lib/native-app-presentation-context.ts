import {
  isNativeFilmjournalCapability, isNativeSimpleAppCapability,
  NATIVE_FILMJOURNAL_ATTRIBUTE, NATIVE_FILMJOURNAL_READY,
  NATIVE_SIMPLE_APP_ATTRIBUTE, NATIVE_SIMPLE_APP_READY,
} from "./native-simple-app";

function immutableCapability(descriptor: PropertyDescriptor | undefined, validate: (value: unknown) => boolean): boolean {
  return !!descriptor && "value" in descriptor && descriptor.writable === false
    && descriptor.configurable === false && descriptor.enumerable === false
    && validate(descriptor.value) && Object.isFrozen(descriptor.value);
}

/** Installed presentation only, never identity or access. Unlike the UI snapshot,
 * this remains available on auth routes, which intentionally have no app chrome. */
export function nativeAppPresentationContextSnapshot(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined" || typeof location === "undefined"
    || window.top !== window.self || location.protocol !== "https:"
    || document.documentElement?.getAttribute(NATIVE_SIMPLE_APP_ATTRIBUTE) !== "v1") return false;
  try {
    if (!immutableCapability(Object.getOwnPropertyDescriptor(window, "__cgNativeSimpleApp"), isNativeSimpleAppCapability)) return false;
    const filmjournal = Object.getOwnPropertyDescriptor(window, "__cgNativeFilmjournal");
    const marker = document.documentElement.getAttribute(NATIVE_FILMJOURNAL_ATTRIBUTE);
    // Native42 has no Filmjournal capability. A partial/newer opt-in must not
    // silently fall back to that older edition.
    if (marker === null && !filmjournal) return true;
    return marker === "v1" && immutableCapability(filmjournal, isNativeFilmjournalCapability);
  } catch { return false; }
}

export function nativeAppPresentationContextServerSnapshot(): boolean { return false; }

export function subscribeNativeAppPresentationContext(changed: () => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined"
    || !document.documentElement || typeof MutationObserver === "undefined") return () => {};
  let previous = nativeAppPresentationContextSnapshot();
  const check = () => {
    const next = nativeAppPresentationContextSnapshot();
    if (next !== previous) { previous = next; changed(); }
  };
  const observer = new MutationObserver(check);
  observer.observe(document.documentElement, { attributes: true,
    attributeFilter: [NATIVE_SIMPLE_APP_ATTRIBUTE, NATIVE_FILMJOURNAL_ATTRIBUTE] });
  window.addEventListener(NATIVE_SIMPLE_APP_READY, check);
  window.addEventListener(NATIVE_FILMJOURNAL_READY, check);
  return () => {
    observer.disconnect();
    window.removeEventListener(NATIVE_SIMPLE_APP_READY, check);
    window.removeEventListener(NATIVE_FILMJOURNAL_READY, check);
  };
}
