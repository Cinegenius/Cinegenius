"use client";

import { useClerk, useUser, useReverification } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { useRef, useState } from "react";
import { browserAuthOptions, type SocialStrategy } from "@/lib/auth-options";

const optionClass = "inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-bg-secondary px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-gold disabled:opacity-60";

export function AuthOptions({ busy, onProvider, onPasskey }: {
  busy: boolean;
  onProvider: (strategy: SocialStrategy) => void;
  onPasskey?: () => void;
}) {
  const clerk = useClerk();
  const t = useTranslations("auth");
  const { providers, passkey } = browserAuthOptions(clerk);
  if (!providers.length && !(passkey && onPasskey)) return null;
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
    {passkey && onPasskey && <button type="button" className={optionClass} disabled={busy} onClick={onPasskey}><KeyRound size={18} aria-hidden />{t("usePasskey")}</button>}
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
