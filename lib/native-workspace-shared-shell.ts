import { nativeSimpleAppSnapshot } from "./native-simple-app";
import { NATIVE_APP_NAV_ITEMS, NATIVE_SIMPLE_NAV_ITEMS, type NativeAppArea } from "./native-app-navigation";

export const NATIVE_SHARED_SHELL_ATTRIBUTE = "data-cg-native-shared-shell";
export const NATIVE_WORKSPACE_AREA_REQUEST = "cinegenius:native-workspace-area-request";
type SharedShellWindow = Window & {
  webkit?: { messageHandlers?: { cinegeniusSharedShell?: { postMessage?: unknown } } };
};

/** Volatile presentation capability, never identity or permission. Native owns its lifecycle. */
export function nativeSharedShellActive(): boolean {
  if (typeof window === "undefined") return false;
  return window.top === window.self && location.protocol === "https:"
    && document.documentElement.getAttribute(NATIVE_SHARED_SHELL_ATTRIBUTE) === "v1"
    && document.documentElement.getAttribute("data-cg-native-community-appearance") === "app"
    && typeof (window as SharedShellWindow).webkit?.messageHandlers?.cinegeniusSharedShell?.postMessage === "function";
}
export function nativeSharedShellServerSnapshot() { return false; }
export function subscribeNativeSharedShell(changed: () => void): () => void {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [NATIVE_SHARED_SHELL_ATTRIBUTE, "data-cg-native-community-appearance"],
  });
  return () => observer.disconnect();
}

/** Claim synchronously before the existing leave/router path; no claim keeps the old behavior.
 * After its draft gate and fresh source checks, native removes the marker before replaying
 * the existing community intent. This helper never approves a leave or forwards URLs.
 */
export function requestNativeWorkspaceArea(area: NativeAppArea): boolean {
  if (!(nativeSimpleAppSnapshot() ? NATIVE_SIMPLE_NAV_ITEMS : NATIVE_APP_NAV_ITEMS).some(item => item.id === area) || !nativeSharedShellActive()) return false;
  return !window.dispatchEvent(new CustomEvent(NATIVE_WORKSPACE_AREA_REQUEST, { cancelable: true, detail: area }));
}
