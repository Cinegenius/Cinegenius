"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ANALYTICS_SETTINGS_EVENT, analyticsChoice, readAnalyticsConsent,
  subscribeAnalyticsConsent, writeAnalyticsConsent, type AnalyticsChoice, type AnalyticsConsent,
} from "@/lib/analytics-consent";

const none = {pages: false, setup: false, apps: false};
const action = "min-h-11 min-w-11 max-w-full rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text-primary hover:border-gold [overflow-wrap:anywhere]";

export default function CookieBanner() {
  const t = useTranslations("AnalyticsPrivacy");
  const apps = useTranslations("Apps");
  const profile = useTranslations("profile");
  const consent = useSyncExternalStore(subscribeAnalyticsConsent, readAnalyticsConsent, () => "rejected" as AnalyticsConsent);
  const [editing, setEditing] = useState(false);
  const [choices, setChoices] = useState<AnalyticsChoice | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const open = () => { setChoices(analyticsChoice() ?? none); setEditing(true); };
    window.addEventListener(ANALYTICS_SETTINGS_EVENT, open);
    return () => window.removeEventListener(ANALYTICS_SETTINGS_EVENT, open);
  }, []);
  function close() {
    setEditing(false);
    setChoices(null);
    setError(false);
  }
  function choose(value: "accepted" | "rejected" | AnalyticsChoice) {
    if (!writeAnalyticsConsent(value)) { setError(true); return; }
    close();
  }
  if (consent !== null && !editing) return null;
  return (
    <section aria-label={t("settings")} className="fixed bottom-[var(--mobile-nav-offset)] left-0 right-0 z-[70] max-h-[60dvh] overflow-y-auto overscroll-contain border-t border-border bg-bg-elevated px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 xl:flex-row xl:items-center xl:gap-6">
        <div className="min-w-0 flex-1 text-sm leading-relaxed text-text-secondary [overflow-wrap:anywhere]">
          <p>{t("banner")} {apps("analyticsNotice")}</p>
          <div className="flex flex-wrap gap-x-5">
            <Link href="/datenschutz" className="inline-flex min-h-11 min-w-11 items-center text-gold underline">{t("privacy")}</Link>
            <button type="button" aria-expanded={!!choices} className="min-h-11 min-w-11 text-start underline" onClick={() => setChoices(choices ? null : analyticsChoice() ?? none)}>{t("settings")}</button>
          </div>
          {choices && <fieldset className="min-w-0">
            <legend className="sr-only">{t("settings")}</legend>
            {(["pages","setup","apps"] as const).map(key =>
              <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" className="size-5 shrink-0 accent-gold" checked={choices[key]}
                  onChange={e => setChoices({...choices, [key]: e.target.checked})} />
                {t(key)}
              </label>
            )}
            <button type="button" className={action} onClick={() => choose(choices)}>{profile("save")}</button>
          </fieldset>}
          {error && <p role="alert">{t("storageError")}</p>}
        </div>
        <div className="flex min-w-0 flex-wrap gap-2 xl:max-w-[44%]">
          <button type="button" onClick={() => choose("rejected")} className={action}>{t("reject")}</button>
          <button type="button" onClick={() => choose("accepted")} className={action}>{t("all")}</button>
          {editing && <button type="button" onClick={close} className={action}>{t("close")}</button>}
        </div>
      </div>
    </section>
  );
}
