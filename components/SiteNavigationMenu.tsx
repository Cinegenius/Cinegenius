"use client";

import { useNativeHeaderAction, useNativeHeaderUtility } from "@/lib/native-header-utility";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import NavigationIcon from "@/components/NavigationIcon";
import { useSiteNavigation } from "@/contexts/SiteNavigationContext";
import { BEFORE_FORM_NAVIGATION_EVENT } from "@/lib/form-navigation-events";
import { BROWSE_NAV_ITEMS, NAVIGATION_GROUPS, navigationSearchMatches, SITE_NAV_MENU_ID, routeMatches } from "@/lib/site-navigation";
import { useAuth } from "@/lib/public-session";
import { Search, X, ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname,useSearchParams } from "next/navigation";
import { Suspense,useCallback,useEffect,useRef,useState } from "react";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { NATIVE_APP_MENU_ITEMS } from "@/lib/native-app-navigation";
import nativeStyles from "@/components/app/NativeAppBottomNav.module.css";

import { useNativeSimpleApp } from "@/lib/use-native-simple-app";

function MenuContent() {
  const t = useTranslations("nav");
  const uiText = useTranslations();
  const labels = useTranslations("NavigationGroups");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const nativeAppearance = useNativeAppAppearance();
  const simpleApp = useNativeSimpleApp();
  const { isSignedIn, isLoaded, userId } = useAuth();
  const { menuOpen, closeMenu, setMenuBottomTarget } = useSiteNavigation();
  const [openGroup, setOpenGroup] = useState<string | null>(() => NAVIGATION_GROUPS.find(group => group.items.some(item => routeMatches(pathname, item.href)))?.id ?? "production");
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const oldOverflow = useRef<string | null>(null);

  const closeNative = useCallback(() => {
    dialog.current?.close();
    if (oldOverflow.current !== null) {
      document.body.style.overflow = oldOverflow.current;
      oldOverflow.current = null;
    }
  }, []);
  const dismiss = useCallback(() => { if (!nativeAppearance) closeNative(); closeMenu(); }, [nativeAppearance, closeNative, closeMenu]);

  useNativeHeaderUtility(dialog, menuOpen && nativeAppearance, "menu", closeMenu);
  useNativeHeaderAction(action => { if (nativeAppearance && action !== "menu") closeMenu(); });

  useEffect(() => {
    if (!menuOpen || nativeAppearance) return;
    const element = dialog.current;
    if (!element) return;
    oldOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    element.querySelector<HTMLButtonElement>("[data-close-navigation]")?.focus({ preventScroll: true });
    const closeForNavigation = () => dismiss();
    window.addEventListener(BEFORE_FORM_NAVIGATION_EVENT, closeForNavigation);
    window.addEventListener("popstate", closeForNavigation);
    return () => {
      window.removeEventListener(BEFORE_FORM_NAVIGATION_EVENT, closeForNavigation);
      window.removeEventListener("popstate", closeForNavigation);
      closeNative();
    };
  }, [menuOpen, nativeAppearance, closeNative, dismiss]);

  const routeKey = `${pathname}?${searchParams.toString()}`;
  const previousScreen = useRef({ routeKey, userId, nativeAppearance, simpleApp });
  useEffect(() => {
    const previous = previousScreen.current;
    previousScreen.current = { routeKey, userId, nativeAppearance, simpleApp };
    if (previous.routeKey !== routeKey || previous.userId !== userId || previous.nativeAppearance !== nativeAppearance || previous.simpleApp !== simpleApp) {
      dismiss(); setQuery("");
      setOpenGroup(NAVIGATION_GROUPS.find(group => group.items.some(item => routeMatches(pathname, item.href)))?.id ?? "production");
    }
  }, [routeKey, pathname, userId, nativeAppearance, simpleApp, dismiss]);

  const crew = BROWSE_NAV_ITEMS.find(item => item.id === "crew")!;
  const showCrew = navigationSearchMatches(query, t(crew.key));
  const groups = NAVIGATION_GROUPS.map(group => ({ ...group, items: group.items.filter(item => navigationSearchMatches(query, t(item.key), labels(`${item.id}Description`), t(group.key))) })).filter(group => group.items.length);
  const searching = query.trim().length > 0;
  const linkClass = "flex min-h-12 min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 text-sm text-text-secondary transition-colors hover:bg-bg-elevated hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";
  return (
    <dialog ref={dialog} id={SITE_NAV_MENU_ID} aria-labelledby="site-navigation-title" data-native-app-menu={nativeAppearance ? "v1" : undefined}
      onCancel={event => { event.preventDefault(); dismiss(); }} onClose={closeMenu}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss();
      }}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 h-[min(88dvh,44rem)] max-h-[calc(100dvh-env(safe-area-inset-top,0px)-1rem)] w-full max-w-none overflow-hidden rounded-t-2xl border border-border bg-bg-secondary p-0 text-text-primary shadow-2xl backdrop:bg-black/60 lg:inset-0 lg:m-auto lg:h-fit lg:max-h-[min(88dvh,44rem)] lg:w-[min(36rem,calc(100vw-2rem))] lg:rounded-2xl${nativeAppearance ? ` ${nativeStyles.menu}` : " site-navigation-web"}`}>
      <div className="site-navigation-inner flex h-full min-h-0 flex-col lg:h-auto">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border py-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))]">
          <h2 id="site-navigation-title" className={nativeAppearance ? "font-display text-xl" : "text-xl font-semibold"}>{nativeAppearance ? t("more") : t("allAreas")}</h2>
          <button data-close-navigation type="button" onClick={dismiss} aria-label={t("closeMenu")} className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-text-muted hover:bg-bg-elevated hover:text-text-primary focus-visible:outline-2 focus-visible:outline-gold"><X size={22} aria-hidden="true" /></button>
        </div>
        <div data-native-app-menu-content={nativeAppearance ? "v1" : undefined} className="site-navigation-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain lg:max-h-[calc(min(88dvh,44rem)-4.5rem)] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-4">
          {nativeAppearance ? <>{simpleApp && (!isLoaded || !isSignedIn) && <div data-native-public-auth className="mb-3 grid grid-cols-2 gap-2">
            <Link href="/sign-in" prefetch={false} onClick={dismiss} className={`${linkClass} justify-center border border-border`}>{t("signIn")}</Link>
            <Link href="/sign-up" prefetch={false} onClick={dismiss} className={`${linkClass} justify-center bg-gold font-semibold text-bg-primary hover:bg-gold/90 hover:text-bg-primary`}>{t("signUp")}</Link>
          </div>}<nav aria-label={t("more")} className="flex flex-col gap-1">
            {NATIVE_APP_MENU_ITEMS.filter(item => !simpleApp || item.id !== "jobs").map(item => <Link key={item.id} href={item.href} prefetch={false} onClick={dismiss}
              aria-current={routeMatches(pathname, item.href) ? "page" : undefined}
              className={`${linkClass} ${routeMatches(pathname, item.href) ? "bg-gold/10 text-gold" : ""}`}>
              <NavigationIcon name={item.icon} className="shrink-0 text-gold" /><span className="min-w-0 break-words">{uiText(item.labelKey)}</span>
            </Link>)}
          </nav><div className="mt-3 border-t border-border pt-3" data-native-language-choice><LanguageSwitcher inline /></div></> : <>
          <div className="site-menu-search">
            <Search size={19} aria-hidden="true" className="shrink-0 text-text-muted" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={labels("search")} placeholder={labels("search")} maxLength={80} />
            {query && <button type="button" onClick={() => setQuery("")} aria-label={labels("clearSearch")}><X size={17} aria-hidden="true" /></button>}
          </div>
          <nav aria-label={t("discover")} className="site-menu-groups">
            {showCrew && <Link href={crew.href} prefetch={false} onClick={dismiss} aria-current={routeMatches(pathname, crew.href) ? "page" : undefined} className="site-menu-crew"><NavigationIcon name={crew.icon} className="shrink-0 text-gold" /><span>{t(crew.key)}</span><ChevronRight size={17} aria-hidden="true" /></Link>}
            {groups.map(group => {
              const expanded = searching || openGroup === group.id;
              return <section key={group.id} className="site-menu-group">
                <h3><button type="button" aria-expanded={expanded} aria-controls={`site-menu-group-${group.id}`} onClick={() => { if (!searching) setOpenGroup(expanded ? null : group.id); }} aria-disabled={searching || undefined}>
                  <span>{t(group.key)}</span><ChevronDown size={18} aria-hidden="true" />
                </button></h3>
                <div id={`site-menu-group-${group.id}`} className="site-menu-group-items" hidden={!expanded}>
                  {group.items.map(item => <Link key={item.id} href={item.href} prefetch={false} onClick={dismiss} aria-current={routeMatches(pathname, item.href) ? "page" : undefined} className="site-group-link"><NavigationIcon name={item.icon} className="shrink-0 text-gold" size={21} /><span><strong>{t(item.key)}</strong><small>{labels(`${item.id}Description`)}</small></span><ChevronRight size={15} aria-hidden="true" className="shrink-0 text-text-muted" /></Link>)}
                </div>
              </section>;
            })}
            {!showCrew && groups.length === 0 && <p role="status" className="py-5 text-sm text-text-secondary">{labels("noResults")}</p>}
          </nav>
          <button type="button" onClick={() => { dismiss(); document.dispatchEvent(new Event("cg:opensearch")); }} className={`${linkClass} mt-4 w-full`}><Search size={20} aria-hidden="true" />{uiText("Ui.text_9f6d74e0a12b67")}</button>
          <div className="mt-3 border-t border-border pt-3" data-guest-language-choice={!isSignedIn || undefined}><LanguageSwitcher inline /></div>
          {!isSignedIn && <nav aria-label={t("personalArea")} className="mt-5 grid grid-cols-1 gap-2 border-t border-border pt-4 sm:grid-cols-2 lg:hidden">
            <Link href="/sign-in" prefetch onClick={dismiss} className={`${linkClass} justify-center border border-border`}>{t("signIn")}</Link>
            <Link href="/sign-up" prefetch onClick={dismiss} className={`${linkClass} justify-center bg-gold font-semibold text-bg-primary hover:bg-gold/90 hover:text-bg-primary`}>{t("signUp")}</Link>
          </nav>}
          <nav aria-label={t("helpAndInfo")} className="mt-5 border-t border-border pt-4">
            <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("helpAndInfo")}</h3>
            <div className="grid grid-cols-2 gap-1">
              <Link href="/" prefetch={false} onClick={dismiss} className={linkClass}><NavigationIcon name="home" className="shrink-0" />{t("home")}</Link>
              <Link href="/help" prefetch={false} onClick={dismiss} className={linkClass}><NavigationIcon name="help" className="shrink-0" />{t("help")}</Link>
              <Link href="/support" prefetch={false} onClick={dismiss} className={linkClass}><NavigationIcon name="support" className="shrink-0" />{t("support")}</Link>
            </div>
          </nav>
          </>}
        </div>
        {!nativeAppearance && <div ref={setMenuBottomTarget} className="site-navigation-bottom-slot shrink-0 lg:hidden" />}
      </div>
    </dialog>
  );
}

export default function SiteNavigationMenu() {
  return <Suspense fallback={null}><MenuContent /></Suspense>;
}
