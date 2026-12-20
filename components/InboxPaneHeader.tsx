"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import InboxNavigation from "@/components/InboxNavigation";
import WebInboxContacts from "@/components/WebInboxContacts";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";

/** One conversation inbox; secondary utilities retain a clear return route. */
export default function InboxPaneHeader({ active, action, children }: {
  active: "chats" | "groups" | "notices" | "friends";
  action?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations("nav");
  const contacts = useTranslations("Contacts");
  const inbox = useTranslations("InboxNavigation");
  const nativeAppearance = useNativeAppAppearance();
  const filmjournal = useNativeFilmjournal();
  const title = active === "friends" ? contacts("title") : active === "notices" ? inbox("notices") : nativeAppearance && active === "groups" ? inbox("groups") : t("messages");
  if (filmjournal) return <header className="shrink-0 space-y-2 px-3 py-2" data-native-inbox-header="v1">
    <h1 className="sr-only">{title}</h1>
    <InboxNavigation active={active} part="shortcuts" />
    {(children || action) && <div className="flex min-h-11 min-w-0 items-center gap-1">
      <div className="min-w-0 flex-1 [&>label]:mt-0">{children}</div>
      {action}
    </div>}
  </header>;
  if (nativeAppearance) return <header className="shrink-0 space-y-2 border-b border-border px-3 py-2" data-native-inbox-header="v1">
    <h1 className="sr-only">{title}</h1>
    <div className="flex min-h-11 min-w-0 items-center gap-1">
      <InboxNavigation active={active} part="back" />
      <div className="min-w-0 flex-1 [&>label]:mt-0">{children}</div>
      {action}
    </div>
    <InboxNavigation active={active} part="shortcuts" />
  </header>;
  return <header className="shrink-0 border-b border-border px-4 py-3">
    <InboxNavigation active={active} />
    <div className="flex min-h-11 min-w-0 items-center justify-between gap-3">
      <h1 className="min-w-0 break-words text-xl font-semibold text-text-primary">{title}</h1>
      {action && <div className="flex min-h-11 shrink-0 items-center justify-center">{action}</div>}
    </div>
    <WebInboxContacts active={active} />
    {children}
  </header>;
}
