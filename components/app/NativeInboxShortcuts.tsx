"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bell, Ellipsis, MessageSquare, Star, Users, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { inboxHomies, navigateInboxView, type InboxView } from "@/lib/message-navigation";
import { useNativeSegmentDrag } from "@/lib/use-native-segment-drag";
import styles from "./NativeInboxShortcuts.module.css";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import MessagingDialog from "@/components/messaging/MessagingDialog";

/** Shortcuts expose existing account-scoped inbox data, never a second contact source. */
export default function NativeInboxShortcuts({ active, selectedHomies, onSelect }: { active: InboxView; selectedHomies?: boolean; onSelect?: (view: InboxView, homies: boolean) => void }) {
  const params = useSearchParams(), homies = selectedHomies ?? inboxHomies(params);
  const t = useTranslations("InboxNavigation"), contacts = useTranslations("Contacts"), app = useTranslations("NativeAppChrome");
  const { leave } = useFormNavigation();
  const filmjournal = useNativeFilmjournal(), nav = useTranslations("nav");
  const [moreOpen, setMoreOpen] = useState(false);
  const items = filmjournal ? [
    { id: "chats", view: "chats", label: nav("messages"), href: "/messages", icon: MessageSquare, selected: active === "chats" },
    { id: "colleagues", view: "friends", label: app("colleagues"), href: "/messages?view=friends", icon: UsersRound, selected: active === "friends" && !homies },
    { id: "homies", view: "friends", label: contacts("homies"), href: "/messages?view=friends&homies=1", icon: Star, selected: active === "friends" && homies },
  ] as const : [
    { id: "homies", view: "friends", label: contacts("homies"), href: "/messages?view=friends&homies=1", icon: Star, selected: active === "friends" && homies },
    { id: "colleagues", view: "friends", label: app("colleagues"), href: "/messages?view=friends", icon: UsersRound, selected: active === "friends" && !homies },
    { id: "groups", view: "groups", label: t("groups"), href: "/messages?view=groups", icon: Users, selected: active === "groups" },
    { id: "notices", view: "notices", label: t("notices"), href: "/messages?view=notices", icon: Bell, selected: active === "notices" },
  ] as const;
  const select = (view: InboxView, homies: boolean) => {
    if (onSelect) { onSelect(view, homies); return; }
    if (window.location.pathname === "/messages") leave(() => navigateInboxView(window, view, { homies, nativeGroups: true }));
  };
  const choose = (index: number) => {
    const item = items[index];
    if (item) select(item.view, item.id === "homies");
  };
  const drag = useNativeSegmentDrag<HTMLElement>(`${active}:${homies}`, choose);
  const shortcuts = <nav {...drag} className={styles.shortcuts} aria-label={t("chats")} data-native-inbox-shortcuts="v1">
    <span className={styles.indicator} aria-hidden="true" />
    {items.map((item, index) => onSelect ? <button type="button" data-native-segment="true" data-native-header-initial-focus={item.selected ? "true" : undefined} key={item.id} aria-label={item.label} aria-pressed={item.selected}
      onClick={() => choose(index)}>{!filmjournal && <item.icon size={17} aria-hidden="true" />}{item.id !== "notices" && <span>{item.label}</span>}</button> : <Link data-native-segment="true" key={item.id} href={item.href} prefetch={false} scroll={false} aria-label={item.label} aria-current={item.selected ? "page" : undefined}
      onClick={event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.location.pathname !== "/messages") return;
        event.preventDefault(); choose(index);
      }}>{!filmjournal && <item.icon size={17} aria-hidden="true" />}{item.id !== "notices" && <span>{item.label}</span>}</Link>)}
  </nav>;
  if (!filmjournal) return shortcuts;
  return <div className={styles.filmjournal}>
    {shortcuts}
    <>
      <button type="button" className={styles.more} aria-label={nav("more")} aria-haspopup="dialog" onClick={() => setMoreOpen(true)}><Ellipsis size={20} aria-hidden="true" /></button>
      <MessagingDialog open={moreOpen} compact title={nav("more")} onClose={() => setMoreOpen(false)} className={styles.moreDialog}>
        {([{ view: "groups", label: t("groups"), icon: Users }, { view: "notices", label: t("notices"), icon: Bell }] as const).map(item =>
          onSelect ? <button type="button" key={item.view} className={styles.utility} aria-pressed={active === item.view} onClick={() => { setMoreOpen(false); select(item.view, false); }}><item.icon size={20} aria-hidden="true" />{item.label}</button>
            : <Link key={item.view} className={styles.utility} href={`/messages?view=${item.view}`} prefetch={false} scroll={false} aria-current={active === item.view ? "page" : undefined} onClick={event => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.location.pathname !== "/messages") return;
              event.preventDefault(); setMoreOpen(false); select(item.view, false);
            }}><item.icon size={20} aria-hidden="true" />{item.label}</Link>)}
      </MessagingDialog>
    </>
  </div>;
}
