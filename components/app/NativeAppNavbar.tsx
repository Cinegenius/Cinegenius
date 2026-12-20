"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode, RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import { Bell, House, ChevronRight, Loader2, LogOut, Menu, MessageSquare, Search, Star, User } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import NavigationIcon from "@/components/NavigationIcon";
import type { SiteNavigationIcon } from "@/lib/site-navigation";
import { announceNativeHeaderAction, useNativeHeaderUtilityKind } from "@/lib/native-header-utility";
import styles from "./NativeAppNavbar.module.css";
import NativeInboxPanel from "./NativeInboxPanel";
import NativeAppBackgroundPicker from "./NativeAppBackgroundPicker";
import NativeProfileContract from "./NativeProfileContract";
import { nativeProfilePresentation, type NativeProfileIdentity } from "@/lib/native-profile-contract";

type ProfileLink = { id: string; href: string; label: string; icon: SiteNavigationIcon };

export type NativeAppNavbarProps = {
  navigationLabel: string;
  simpleNavigation?: { homeLabel: string; favoritesLabel: string; contactsLabel: string };
  accountButtonRef: RefObject<HTMLButtonElement | null>;
  accountMenuRef: RefObject<HTMLDivElement | null>;
  account: {
    signedIn: boolean;
    ready: boolean;
    identity?: NativeProfileIdentity;
    open: boolean;
    label: string;
    title: string;
    loadingLabel: string;
    displayName: string;
    email: string;
    avatar: ReactNode;
    supportBadge: ReactNode;
    links: readonly ProfileLink[];
    onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
    onClose: () => void;
    onSignOut: () => void;
    signingOut: boolean;
    signOutLabel: string;
  };
  messages: { label: string; count: number; noticeCount: number; failed: boolean; active: boolean; scopeKey?: string };
  search: { label: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void };
  menu: { label: string; open: boolean; controls: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void };
  signInLabel: string;
  appearance: { lightLabel: string; darkLabel: string };
};

/** App presentation of the existing Navbar controller; no identity, request or preference store. */
export default function NativeAppNavbar({ navigationLabel, simpleNavigation, accountButtonRef, accountMenuRef, account, messages, search, menu, signInLabel }: NativeAppNavbarProps) {
  const { open, ready } = account;
  const filmjournal = useNativeFilmjournal() && !!simpleNavigation;
  const pathname = usePathname();
  const t = useTranslations();
  const titleKey = account.open || menu.open ? "Filmjournal.account" :
    pathname === "/" ? "Filmjournal.home" : pathname.startsWith("/app/shots") ? "NativeAppChrome.shots" :
    pathname.startsWith("/app/network") ? "nav.network" : pathname.startsWith("/messages") ? "nav.contacts" :
    pathname.startsWith("/favorites") ? "Filmjournal.favorites" : pathname.startsWith("/search") ? "UnifiedSearch.tab" :
    pathname.startsWith("/projects") ? "nav.productions" : pathname.startsWith("/creators") ? "nav.crew" :
    pathname.startsWith("/locations") ? "nav.locations" : /\/(props|marketplace|vehicles|tiere)(\/|$)/.test(pathname) ? "nav.marketplace" :
    pathname.startsWith("/companies") ? "nav.companies" : pathname.startsWith("/news") ? "nav.news" :
    pathname.startsWith("/organizations") ? "nav.organizations" : pathname.startsWith("/schools") ? "nav.schools" :
    pathname.startsWith("/jobs") ? "nav.jobs" : "Filmjournal.account";
  const profilePresentation = nativeProfilePresentation(account);
  const utility = useNativeHeaderUtilityKind();
  const header = useRef<HTMLElement>(null);
  const [messagePanel, setMessagePanel] = useState({ scope: "", open: false });
  const messageScope = messages.scopeKey ?? account.email;
  const messagesOpen = account.signedIn && account.ready && messagePanel.scope === messageScope && messagePanel.open;
  const closeMessages = useCallback(() => setMessagePanel(current => current.open ? { ...current, open: false } : current), []);
  useLayoutEffect(() => {
    const root = document.documentElement, element = header.current, bubble = element?.querySelector("nav");
    if (!element || !bubble) return;
    const previous = root.style.getPropertyValue("--cg-app-header-height");
    const measure = () => {
      const height = `${Math.ceil(bubble.getBoundingClientRect().height)}px`;
      if (root.style.getPropertyValue("--cg-app-header-height") !== height) root.style.setProperty("--cg-app-header-height", height);
    };
    const observer = new ResizeObserver(measure); observer.observe(bubble); measure();
    return () => { observer.disconnect(); if (previous) root.style.setProperty("--cg-app-header-height", previous); else root.style.removeProperty("--cg-app-header-height"); };
  }, []);
  useEffect(() => {
    if (!open || !ready) return;
    const frame = window.requestAnimationFrame(() => accountMenuRef.current?.querySelector<HTMLAnchorElement>("[data-native-profile-link]")?.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(frame);
  }, [open, ready, accountMenuRef]);

  const publicProfileMenu = !!simpleNavigation && (!account.signedIn || !account.ready);
  const profileAction = (publicProfileMenu ? <button ref={accountButtonRef} type="button" className={styles.action}
        data-native-app-action="profile" aria-label={menu.label} title={menu.label}
        aria-expanded={menu.open} aria-controls={menu.controls} aria-haspopup="dialog" onClick={menu.onClick}
      ><User size={22} aria-hidden="true" /></button> : account.signedIn ? <button
        ref={accountButtonRef} type="button" className={styles.action}
        data-native-app-action="profile" aria-label={account.ready ? account.label : account.loadingLabel}
        title={account.ready ? account.label : account.loadingLabel}
        aria-expanded={account.ready && account.open} aria-controls="header-account-menu" aria-haspopup="dialog"
        disabled={!account.ready} aria-busy={!account.ready || account.signingOut}
        onClick={account.onToggle}
      >{filmjournal ? <User size={23} aria-hidden="true" /> : <span className={styles.avatar}>{account.avatar}</span>}{account.supportBadge && <span className={styles.support}>{account.supportBadge}</span>}</button>
        : <Link href="/sign-in" prefetch={false} className={styles.action} data-native-app-action="profile" aria-label={signInLabel} title={signInLabel}><User size={22} aria-hidden="true" /></Link>);
  const searchAction = (<button type="button" className={styles.action} data-native-app-action="search" aria-label={search.label} title={search.label} aria-expanded={utility === "search"} aria-haspopup="dialog" onClick={search.onClick}><Search size={22} aria-hidden="true" /></button>);

  return <header ref={header} data-native-app-navbar={filmjournal ? "v3" : simpleNavigation ? "v2" : "v1"} className={styles.header}>
    {profilePresentation && <NativeProfileContract key={profilePresentation.scope} value={profilePresentation.value} />}
    <nav className={styles.bubble} aria-label={navigationLabel}>
      {filmjournal && simpleNavigation ? <>
        <Link href="/" prefetch={false} className={styles.action} data-native-app-action="home" aria-label={simpleNavigation.homeLabel} title={simpleNavigation.homeLabel} aria-current={pathname === "/" ? "page" : undefined} onClick={account.onClose}><House size={23} aria-hidden="true" /></Link>
        <Link href="/favorites" prefetch={false} className={styles.action} data-native-app-action="favorites" aria-label={simpleNavigation.favoritesLabel} title={simpleNavigation.favoritesLabel} aria-current={pathname.startsWith("/favorites") ? "page" : undefined} onClick={account.onClose}><Star size={23} aria-hidden="true" /></Link>
        <Link href="/messages" prefetch={false} className={styles.action} data-native-app-action="contacts" aria-label={simpleNavigation.contactsLabel} title={simpleNavigation.contactsLabel} aria-current={pathname.startsWith("/messages") ? "page" : undefined} onClick={account.onClose}><MessageSquare size={23} aria-hidden="true" /></Link>
        {profileAction}
      </> : simpleNavigation ? <>
        <Link href="/" prefetch={false} className={`${styles.action} ${styles.homeWordmark}`} data-native-app-action="home" aria-label={simpleNavigation.homeLabel} title={simpleNavigation.homeLabel} onClick={account.onClose}>
          {/* eslint-disable-next-line @next/next/no-img-element -- exact supplied wordmark; no optimizer transformation */}
          <img src="/app/cinegenius-start-wordmark.png" width={642} height={88} alt="CineGenius" className={styles.wordmark} /></Link>
        {searchAction}
        <Link href="/favorites" prefetch={false} className={styles.action} data-native-app-action="favorites" aria-label={simpleNavigation.favoritesLabel} title={simpleNavigation.favoritesLabel} onClick={account.onClose}><Star size={22} aria-hidden="true" /></Link>
        <Link href="/messages?view=friends" prefetch={false} className={styles.action} data-native-app-action="contacts" aria-label={simpleNavigation.contactsLabel} title={simpleNavigation.contactsLabel} onClick={account.onClose}><MessageSquare size={22} aria-hidden="true" /></Link>
        {profileAction}
      </> : <>{profileAction}
      <Link href="/messages" prefetch={false} className={styles.action} data-native-app-action="messages"
        data-native-app-unread-count={account.signedIn && account.ready ? Math.min(9999, Math.max(0, Math.floor(messages.count))) : 0}
        aria-label={messages.label} title={messages.label} aria-current={messages.active ? "page" : undefined} aria-expanded={account.signedIn && account.ready ? messagesOpen : undefined} aria-haspopup={account.signedIn && account.ready ? "dialog" : undefined} aria-controls={messagesOpen ? "native-inbox-panel" : undefined}
        onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          const commit = () => { account.onClose(); if (account.signedIn && account.ready) setMessagePanel({ scope: messageScope, open: !messagesOpen }); };
          if (!announceNativeHeaderAction(messagesOpen ? "close" : "messages", commit)) { event.preventDefault(); return; }
          if (account.signedIn && account.ready) event.preventDefault();
          commit();
        }}>
        <MessageSquare size={22} aria-hidden="true" />
        {messages.failed && <span aria-hidden="true" className={styles.failed} />}
        {messages.count > 0 && <span aria-hidden="true" data-native-unread="messages" className={styles.messageBadge}>{messages.count > 9 ? "9+" : messages.count}</span>}
        {messages.noticeCount > 0 && <span aria-hidden="true" data-native-unread="notices" className={styles.noticeBadge}><Bell size={8} />{messages.noticeCount > 9 ? "9+" : messages.noticeCount}</span>}
      </Link>
      {searchAction}
      <button type="button" className={styles.action} data-native-app-action="menu" aria-label={menu.label} title={menu.label}
        aria-expanded={menu.open} aria-controls={menu.controls} aria-haspopup="dialog" onClick={menu.onClick}><Menu size={22} aria-hidden="true" /></button></>}
    </nav>
    {filmjournal && <span data-native-app-page-title="v1" className={styles.pageTitle}>{t(titleKey)}</span>}
    {messagesOpen && <NativeInboxPanel onClose={closeMessages} />}
    {account.signedIn && account.ready && account.open && <div ref={accountMenuRef} id="header-account-menu" className={styles.profileMenu}
      role="dialog" aria-labelledby="native-profile-menu-title"
      onBlur={event => {
        const next = event.relatedTarget;
        if (next instanceof Node && !event.currentTarget.contains(next) && !accountButtonRef.current?.contains(next)) account.onClose();
      }}>
      <h2 id="native-profile-menu-title" className={styles.srOnly}>{account.title}</h2>
      {filmjournal ? <>
        <div className={styles.journalIdentity}>
          <Link href={account.identity ? `/profile/${encodeURIComponent(account.identity.accountId)}` : "/profile"} prefetch={false} data-native-profile-link="identity" className={styles.identity} onClick={account.onClose}>
            <span className={styles.identityAvatar}>{account.avatar}</span>
            <span className={styles.identityCopy}><strong>{account.displayName}</strong><span>{t("PersonalArea.profileView")}</span></span>
          </Link>
          <Link href="/profile" prefetch={false} className={styles.editProfile} onClick={account.onClose} aria-label={t("PersonalArea.editProfile")}>{t("Apps.edit")}</Link>
        </div>
        <h3 className={styles.journalGroup}>{t("PersonalArea.content")}</h3>
        <Link href="/dashboard" prefetch={false} data-native-profile-link="content" className={styles.profileLink} onClick={account.onClose}><span>{t("Filmjournal.manageContent")}</span><ChevronRight size={15} aria-hidden="true" /></Link>
        <h3 className={styles.journalGroup}>{t("nav.helpAndInfo")}</h3>
        <Link href={account.links.find(link => link.id === "settings")?.href ?? "/dashboard?tab=settings"} prefetch={false} data-native-profile-link="settings" className={styles.profileLink} onClick={account.onClose}><span>{t("PersonalArea.settings")}</span><ChevronRight size={15} aria-hidden="true" /></Link>
        <div className={styles.journalLanguage}><LanguageSwitcher inline /></div>
        <Link href="/help" prefetch={false} data-native-profile-link="help" className={styles.profileLink} onClick={account.onClose}><span>{t("Genie.destinations.help")}</span><ChevronRight size={15} aria-hidden="true" /></Link>
        {account.links.filter(link => !["home", "messages", "profile", "saved", "colleagues", "homies", "settings"].includes(link.id)).map(link => <Link key={link.id} href={link.href} prefetch={false} data-native-profile-link={link.id} className={styles.profileLink} onClick={account.onClose}><span>{link.label}</span><ChevronRight size={15} aria-hidden="true" /></Link>)}
        <button type="button" data-native-profile-action="menu" className={styles.profileLink} aria-haspopup="dialog" aria-controls={menu.controls} onClick={menu.onClick}><span>{menu.label}</span><ChevronRight size={15} aria-hidden="true" /></button>
      </> : <>
      <Link href="/dashboard" prefetch={false} data-native-profile-link="identity" className={styles.identity} onClick={account.onClose}>
        <span className={styles.identityAvatar}>{account.avatar}</span>
        <span className={styles.identityCopy}><strong>{account.displayName}</strong><span>{account.email}</span></span>
        {account.supportBadge}<ChevronRight size={16} aria-hidden="true" />
      </Link>
      <div className={styles.links}>{account.links.map(link => <Link key={link.id} href={link.href} prefetch={false}
        data-native-profile-link={link.id} className={styles.profileLink} onClick={account.onClose}>
        <NavigationIcon name={link.icon} size={18} /><span>{link.label}</span><ChevronRight size={15} aria-hidden="true" />
      </Link>)}{simpleNavigation && <button type="button" data-native-profile-action="menu" className={styles.profileLink} aria-haspopup="dialog" aria-controls={menu.controls} onClick={menu.onClick}><Menu size={18} aria-hidden="true" /><span>{menu.label}</span><ChevronRight size={15} aria-hidden="true" /></button>}</div>
      </>}
      {!filmjournal && <NativeAppBackgroundPicker />}
      <div className={styles.signOut}><button type="button" data-native-profile-action="signOut" className={styles.profileLink} onClick={account.onSignOut} disabled={account.signingOut} aria-busy={account.signingOut}>
        {account.signingOut ? <Loader2 size={18} className={styles.spinner} aria-hidden="true" /> : <LogOut size={18} aria-hidden="true" />}<span>{account.signOutLabel}</span>
      </button></div>
    </div>}
  </header>;
}
