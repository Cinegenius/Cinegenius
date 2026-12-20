/** Native42 presentation only. This never identifies a member or grants access. */
export const NATIVE_SIMPLE_APP_ATTRIBUTE = "data-cg-native-simple-app";
export const NATIVE_SIMPLE_APP_READY = "cinegenius:native-simple-app-ready";

export function isNativeSimpleAppCapability(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== 2 || !keys.includes("version") || !keys.includes("workVisible")) return false;
    const version = Object.getOwnPropertyDescriptor(value, "version");
    const work = Object.getOwnPropertyDescriptor(value, "workVisible");
    return !!version && "value" in version && version.value === 1
      && !!work && "value" in work && work.value === false;
  } catch { return false; }
}

export function nativeSimpleAppSnapshot(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined"
    || document.documentElement?.getAttribute("data-cg-native-community-appearance") !== "app"
    || document.documentElement.getAttribute(NATIVE_SIMPLE_APP_ATTRIBUTE) !== "v1") return false;
  try {
    const capability = Object.getOwnPropertyDescriptor(window, "__cgNativeSimpleApp");
    return !!capability && "value" in capability && isNativeSimpleAppCapability(capability.value);
  } catch { return false; }
}
export function nativeSimpleAppServerSnapshot(): boolean { return false; }

export function subscribeNativeSimpleApp(changed: () => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined"
    || !document.documentElement || typeof MutationObserver === "undefined") return () => {};
  let previous = nativeSimpleAppSnapshot();
  const check = () => {
    const next = nativeSimpleAppSnapshot();
    if (next !== previous) { previous = next; changed(); }
  };
  const observer = new MutationObserver(check);
  observer.observe(document.documentElement, { attributes: true,
    attributeFilter: ["data-cg-native-community-appearance", NATIVE_SIMPLE_APP_ATTRIBUTE] });
  window.addEventListener(NATIVE_SIMPLE_APP_READY, check);
  return () => { observer.disconnect(); window.removeEventListener(NATIVE_SIMPLE_APP_READY, check); };
}

export function nativeAppNavbarSelector(): string {
  if (nativeFilmjournalSnapshot()) return 'header[data-native-app-navbar="v3"]';
  return nativeSimpleAppSnapshot() ? 'header[data-native-app-navbar="v2"]' : 'header[data-native-app-navbar="v1"]';
}

/** Native43 is an additional presentation opt-in, never an access decision. */
export const NATIVE_FILMJOURNAL_ATTRIBUTE = "data-cg-native-filmjournal";
export const NATIVE_FILMJOURNAL_READY = "cinegenius:native-filmjournal-ready";

export function isNativeFilmjournalCapability(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const keys = Reflect.ownKeys(value);
    const version = Object.getOwnPropertyDescriptor(value, "version");
    return keys.length === 1 && keys[0] === "version" && Object.isFrozen(value)
      && !!version && "value" in version && version.value === 1;
  } catch { return false; }
}

export function nativeFilmjournalSnapshot(): boolean {
  if (!nativeSimpleAppSnapshot()
    || document.documentElement.getAttribute(NATIVE_FILMJOURNAL_ATTRIBUTE) !== "v1") return false;
  try {
    const capability = Object.getOwnPropertyDescriptor(window, "__cgNativeFilmjournal");
    return !!capability && "value" in capability && capability.writable === false
      && capability.configurable === false && isNativeFilmjournalCapability(capability.value);
  } catch { return false; }
}

export function subscribeNativeFilmjournal(changed: () => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined"
    || !document.documentElement || typeof MutationObserver === "undefined") return () => {};
  let previous = nativeFilmjournalSnapshot();
  const check = () => {
    const next = nativeFilmjournalSnapshot();
    if (next !== previous) { previous = next; changed(); }
  };
  const observer = new MutationObserver(check);
  observer.observe(document.documentElement, { attributes: true,
    attributeFilter: ["data-cg-native-community-appearance", NATIVE_SIMPLE_APP_ATTRIBUTE, NATIVE_FILMJOURNAL_ATTRIBUTE] });
  window.addEventListener(NATIVE_SIMPLE_APP_READY, check);
  window.addEventListener(NATIVE_FILMJOURNAL_READY, check);
  return () => {
    observer.disconnect();
    window.removeEventListener(NATIVE_SIMPLE_APP_READY, check);
    window.removeEventListener(NATIVE_FILMJOURNAL_READY, check);
  };
}
