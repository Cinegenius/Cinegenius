/** Request presentation only. Each installed host independently verifies its current account. */
export function openNativeWorkspace(locale: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined" || window.top !== window.self
    || location.protocol !== "https:" || document.documentElement.getAttribute("data-cg-native-workspace-ready") !== "v1") return false;
  const host = window as Window & {
    webkit?: { messageHandlers?: { cinegeniusWorkplace?: { postMessage?: (value: { action: string; locale: string }) => void } } };
    CineGeniusAndroidWork?: { postMessage?: (value: string) => void };
  };
  const ios = host.webkit?.messageHandlers?.cinegeniusWorkplace;
  if (typeof ios?.postMessage === "function") {
    try { ios.postMessage({ action: "openWorkplace", locale }); return true; } catch { /* Try the installed Android adapter or the real route. */ }
  }
  if (typeof host.CineGeniusAndroidWork?.postMessage === "function") {
    try { host.CineGeniusAndroidWork.postMessage("open"); return true; } catch { /* Keep the entry route usable. */ }
  }
  return false;
}
