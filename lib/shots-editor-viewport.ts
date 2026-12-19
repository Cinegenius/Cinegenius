import { lockBodyScroll } from "./body-scroll-lock";
import { nativeAppNavbarSelector } from "./native-simple-app";

/** Reserve the actual app bars, including WKWebView safe areas and a reduced visual viewport. */
export function installShotsEditorViewport(panel: HTMLElement) {
  const overlay = panel.parentElement;
  if (!overlay) return () => {};
  const release = lockBodyScroll(), viewport = window.visualViewport;
  const topBar = document.querySelector<HTMLElement>(nativeAppNavbarSelector());
  const bottomBar = document.querySelector<HTMLElement>('nav[data-native-app-bottom-nav="v1"]');
  let frame = 0;
  const measure = () => {
    frame = 0;
    const visibleTop = viewport?.offsetTop ?? 0, visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
    const styles = getComputedStyle(document.documentElement);
    const safeTop = parseFloat(styles.getPropertyValue("--cg-app-safe-top")) || 0;
    const safeBottom = parseFloat(styles.getPropertyValue("--cg-app-safe-bottom")) || 0;
    const header = topBar?.getBoundingClientRect(), footer = bottomBar?.getBoundingClientRect();
    const top = Math.max(visibleTop, header?.height ? header.bottom : safeTop) + 8;
    // A dock outside the keyboard's visual viewport must not reduce it a second time.
    const bottom = Math.min(visibleBottom, footer?.height && footer.top > top ? footer.top : window.innerHeight - safeBottom) - 8;
    const height = Math.max(1, bottom - top);
    overlay.style.setProperty("--shot-editor-top", `${top}px`);
    overlay.style.setProperty("--shot-editor-height", `${height}px`);
    panel.toggleAttribute("data-constrained", height < 420);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const observer = new ResizeObserver(schedule);
  if (topBar) observer.observe(topBar);
  if (bottomBar) observer.observe(bottomBar);
  window.addEventListener("resize", schedule); viewport?.addEventListener("resize", schedule); viewport?.addEventListener("scroll", schedule);
  measure();
  return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", schedule); viewport?.removeEventListener("resize", schedule); viewport?.removeEventListener("scroll", schedule); release(); };
}
