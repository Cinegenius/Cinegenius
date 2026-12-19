"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Star, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { inboxHomies, navigateInboxView, type InboxView } from "@/lib/message-navigation";

/** Visible entry points to the existing private contacts, using normal inbox history. */
export default function WebInboxContacts({ active }: { active: InboxView }) {
  const contacts = useTranslations("Contacts"), app = useTranslations("NativeAppChrome");
  const homies = inboxHomies(useSearchParams()), { leave } = useFormNavigation();
  return <nav aria-label={contacts("title")} className="my-2 grid min-w-0 grid-cols-2 gap-2">
    {[{ homies: true, label: contacts("homies"), icon: Star }, { homies: false, label: app("colleagues"), icon: UsersRound }].map(item => {
      const selected = active === "friends" && item.homies === homies;
      return <Link key={item.label} href={`/messages?view=friends${item.homies ? "&homies=1" : ""}`} prefetch={false} scroll={false} aria-current={selected ? "page" : undefined}
        className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-sm font-medium ${selected ? "border-gold/40 bg-gold/10 text-gold" : "border-border bg-bg-secondary text-text-secondary hover:border-gold/40 hover:text-gold"}`}
        onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.location.pathname !== "/messages") return;
          event.preventDefault();
          leave(() => navigateInboxView(window, "friends", { homies: item.homies }));
        }}><item.icon size={17} aria-hidden="true" className="shrink-0" /><span className="break-words">{item.label}</span></Link>;
    })}
  </nav>;
}
