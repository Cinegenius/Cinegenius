"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Menu } from "lucide-react";
import NavigationIcon from "@/components/NavigationIcon";
import { useSiteNavigation } from "@/contexts/SiteNavigationContext";
import { DESKTOP_NAV_ITEMS, NAVIGATION_GROUPS, WIDE_HEADER_LINKS, WIDE_HEADER_MORE, headerGroupsFit, routeMatches, SITE_NAV_MENU_ID } from "@/lib/site-navigation";
import { BEFORE_FORM_NAVIGATION_EVENT } from "@/lib/form-navigation-events";

export default function HeaderNavigation({ prefetch, onOpen }: { prefetch: boolean | null; onOpen: () => void }) {
  const t = useTranslations("nav");
  const labels = useTranslations("NavigationGroups");
  const pathname = usePathname();
  const { menuOpen, openMenu } = useSiteNavigation();
  const [layout, setLayout] = useState<"compact" | "grouped" | "wide">("compact");
  const fits = layout !== "compact";
  const wide = layout === "wide";
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const wideMeasure = useRef<HTMLDivElement>(null);
  const fallbackButton = useRef<HTMLButtonElement>(null);
  const frame = useRef(0);
  const focusWithin = useRef(false);

  useLayoutEffect(() => {
    const element = nav.current, sizing = measure.current, direct = wideMeasure.current;
    if (!element || !sizing || !direct) return;
    const update = () => {
      const next = headerGroupsFit(element.clientWidth, direct.getBoundingClientRect().width) ? "wide"
        : headerGroupsFit(element.clientWidth, sizing.getBoundingClientRect().width) ? "grouped" : "compact";
      if (element.dataset.layout === next) return;
      if (focusWithin.current || element.contains(document.activeElement)) {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          if (element.contains(document.activeElement) && document.activeElement?.getClientRects().length) return;
          const target = !element.getClientRects().length
            ? document.querySelector<HTMLButtonElement>(`.site-header-compact [aria-controls="${SITE_NAV_MENU_ID}"]`)
            : next === "compact" ? fallbackButton.current : element.querySelector<HTMLAnchorElement>("[data-header-destination]");
          target?.focus({ preventScroll: true });
        });
      }
      setLayout(next);
      setOpenGroup(null);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element); observer.observe(sizing); observer.observe(direct); update();
    return () => { observer.disconnect(); cancelAnimationFrame(frame.current); };
  }, []);

  useEffect(() => {
    if (!openGroup) return;
    const close = () => setOpenGroup(null);
    const outside = (event: Event) => { if (!nav.current?.contains(event.target as Node)) { focusWithin.current = false; close(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("cg:opensearch", close);
    window.addEventListener("popstate", close);
    window.addEventListener(BEFORE_FORM_NAVIGATION_EVENT, close);
    return () => {
      document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside);
      document.removeEventListener("cg:opensearch", close); window.removeEventListener("popstate", close);
      window.removeEventListener(BEFORE_FORM_NAVIGATION_EVENT, close);
    };
  }, [openGroup]);

  const focusLink = (groupId: string, last = false) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const links = nav.current?.querySelectorAll<HTMLAnchorElement>(`#header-group-${groupId} a`);
      const target = last ? links?.[links.length - 1] : links?.[0];
      if (target?.getClientRects().length) target.focus();
    });
  };

  const linkLabel = (item: typeof WIDE_HEADER_LINKS[number]) => t(item.id === "schools" ? "schoolsShort" : item.key);
  return <nav ref={nav} data-layout={layout} aria-label={t("discover")} className="site-header-primary relative hidden min-w-0 flex-1 items-center justify-center lg:flex"
    onFocusCapture={() => { focusWithin.current = true; }}
    onBlurCapture={event => {
      if (nav.current?.getClientRects().length && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusWithin.current = false;
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && openGroup) {
        event.preventDefault(); nav.current?.querySelector<HTMLButtonElement>(`[data-header-group="${openGroup}"]`)?.focus(); setOpenGroup(null);
      }
    }}>
    <div aria-hidden="true" inert className="pointer-events-none invisible absolute inset-0 overflow-hidden">
      <div ref={measure} className="site-header-group-measure">
        {DESKTOP_NAV_ITEMS.map(item => <span key={item.id} className="site-header-item">{t(item.key)}{item.kind === "menu" && <ChevronDown size={14} />}</span>)}
      </div>
      <div ref={wideMeasure} className="site-header-group-measure">
        {WIDE_HEADER_LINKS.map(item => <span key={item.id} className="site-header-item">{linkLabel(item)}</span>)}
        <span className="site-header-item">{t(WIDE_HEADER_MORE.key)}<ChevronDown size={14} /></span>
      </div>
    </div>
    {(wide ? WIDE_HEADER_LINKS : WIDE_HEADER_LINKS.slice(0, 1)).map(item =>
      <Link key={item.id} data-header-destination={item.id} href={item.href} prefetch={prefetch}
        aria-current={routeMatches(pathname, item.href) ? "page" : undefined}
        className="site-header-item" onClick={() => setOpenGroup(null)}>{linkLabel(item)}</Link>
    )}
    {(wide ? [WIDE_HEADER_MORE] : NAVIGATION_GROUPS).map(group => {
      const expanded = fits && !menuOpen && openGroup === group.id;
      return <div key={group.id} className="site-header-group" hidden={!fits}>
        <button type="button" data-header-group={group.id} aria-expanded={expanded} aria-controls={`header-group-${group.id}`} data-active={group.items.some(item => routeMatches(pathname, item.href)) || undefined}
          className="site-header-item" onClick={() => { onOpen(); setOpenGroup(expanded ? null : group.id); }}
          onKeyDown={event => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault(); onOpen(); setOpenGroup(group.id); focusLink(group.id, event.key === "ArrowUp");
          }}>
          {t(group.key)}<ChevronDown size={14} aria-hidden="true" />
        </button>
        <div id={`header-group-${group.id}`} className="site-header-dropdown" hidden={!expanded}
          onKeyDown={event => {
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>("a"));
            const index = links.indexOf(document.activeElement as HTMLAnchorElement);
            if (index < 0) return;
            event.preventDefault();
            links[event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
          }}>
          {group.hintKey && <p className="site-group-hint">{labels(group.hintKey)}</p>}
          {group.items.map(item => <Link key={item.id} href={item.href} prefetch={prefetch} onClick={() => setOpenGroup(null)} aria-current={routeMatches(pathname, item.href) ? "page" : undefined} className="site-group-link">
            <NavigationIcon name={item.icon} className="shrink-0 text-gold" size={22} />
            <span><strong>{t(item.key)}</strong><small>{labels(`${item.id}Description`)}</small></span>
            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
          </Link>)}
        </div>
      </div>;
    })}
    <button ref={fallbackButton} hidden={fits} type="button" className="site-header-item" aria-label={t("openMenu")} aria-controls={SITE_NAV_MENU_ID} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={event => { onOpen(); event.currentTarget.focus({preventScroll: true}); openMenu(); }}><Menu size={18} aria-hidden="true" />{t("allAreas")}</button>
  </nav>;
}
