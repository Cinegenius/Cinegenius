"use client";

import { useClerk, useUser, useReverification } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, Copy, KeyRound } from "lucide-react";
import { useRef, useState } from "react";
import { browserAuthOptions, type SocialStrategy } from "@/lib/auth-options";

const optionClass = "inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-bg-secondary px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-gold disabled:opacity-60";

function InstagramBrowserHint({ entry, busy }: { entry: "/sign-in" | "/sign-up"; busy: boolean }) {
  const t = useTranslations();
  const [result, setResult] = useState<"copied" | "manual" | null>(null);
  const browser = /Android/i.test(navigator.userAgent) ? "Chrome" : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "Safari" : null;
  // Do not carry query parameters, provider state or a fragment into the clipboard.
  const url = window.location.origin + entry;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      setResult("manual");
    }
  }

  return <aside className="mb-5 rounded-xl border border-border bg-bg-secondary px-4 pt-3 pb-1 text-sm">
    <p className="font-semibold text-text-primary">{browser ? t("auth.instagramOpen", { browser }) : t("BrowserWorkspace.openInBrowser")}</p>
    <p className="mt-1 text-text-secondary">{t(entry === "/sign-in" ? "auth.instagramLoginHint" : "auth.instagramHint")}</p>
    <button type="button" disabled={busy} onClick={copy}
      className="inline-flex min-h-11 min-w-11 items-center gap-2 text-gold hover:underline disabled:opacity-60">
      {result === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{t(result === "copied" ? "Feedback.copied" : "Feedback.copy")}</span>
    </button>
    {result === "manual" && <textarea readOnly rows={2} dir="ltr" aria-label={t("Feedback.copy")} value={url}
      onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()}
      className="mb-2 w-full min-w-0 resize-none rounded-xl border border-border bg-bg-primary px-3 py-2 text-base break-all text-text-primary" />}
  </aside>;
}

export function AuthOptions({ busy, onProvider, onPasskey }: {
  busy: boolean;
  onProvider: (strategy: SocialStrategy) => void;
  onPasskey?: () => void;
}) {
  const clerk = useClerk();
  const t = useTranslations("auth");
  const { providers, passkey } = browserAuthOptions(clerk);
  if (!providers.length && !(passkey && onPasskey)) {
    if (typeof window !== "undefined" && /\bInstagram\b/i.test(navigator.userAgent)) {
      const entry = window.location.pathname.replace(/\/$/, "");
      if (entry === "/sign-in" || entry === "/sign-up") return <InstagramBrowserHint key={entry} entry={entry} busy={busy} />;
    }
    return null;
  }
  return <div className="mb-5 space-y-3">
    {providers.map(strategy => {
      const google = strategy === "oauth_google";
      return <button key={strategy} type="button" data-provider={strategy} disabled={busy} onClick={() => onProvider(strategy)}
        className={google ? "inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-neutral-400 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-60" : "inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-white bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"}>
        {/* Brand marks from the authentication provider, not profile media. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img width={20} height={20} alt="" referrerPolicy="no-referrer" src={google ? "https://img.clerk.com/static/google.png" : "https://img.clerk.com/static/apple.png"} className={google ? "size-5" : "size-5 brightness-0 invert"} />
        {t("continueWith", {provider: google ? "Google" : "Apple"})}
      </button>;
    })}
    {passkey && onPasskey && (
      <details className="group/passkey">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-medium text-text-secondary hover:text-gold focus-visible:outline-2 focus-visible:outline-gold [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 [overflow-wrap:anywhere]">{t("moreSignInOptions")}</span>
          <ChevronDown size={16} aria-hidden className="shrink-0 group-open/passkey:rotate-180" />
        </summary>
        <button type="button" className={optionClass} disabled={busy} onClick={onPasskey}>
          <KeyRound size={18} aria-hidden />{t("usePasskey")}
        </button>
      </details>
    )}
    <div className="flex items-center gap-3 pt-1 text-xs text-text-muted"><span className="flex-1 border-t border-border"/>{t("orEmail")}<span className="flex-1 border-t border-border"/></div>
  </div>;
}

export function PasskeySettings({ accountId }: { accountId: string }) {
  const clerk = useClerk();
  const { user } = useUser();
  const t = useTranslations("auth");
  const [result, setResult] = useState<"pending" | "failed" | "saved" | null>(null);
  const lock = useRef(false);
  const create = useReverification(async () => {
    if (!user || user.id !== accountId || clerk.user?.id !== accountId) throw new Error("Session changed");
    return user.createPasskey();
  });
  if (!user || user.id !== accountId || !browserAuthOptions(clerk).passkey) return null;
  async function enroll() {
    if (lock.current) return;
    lock.current = true;
    setResult("pending");
    try {
      const key = await create();
      setResult(key?.id ? "saved" : "failed");
    } catch { setResult("failed"); }
    finally { lock.current = false; }
  }
  return <div className="space-y-2">
    <button type="button" className={optionClass} disabled={result === "pending"} onClick={enroll}><KeyRound size={18} aria-hidden />{t("addPasskey")}</button>
    {result === "saved" && <p className="text-sm text-text-secondary" role="status">{t("passkeySaved")}</p>}
    {result === "failed" && <p className="text-sm text-text-secondary" role="alert">{t("passkeyFailed")}</p>}
  </div>;
}
