"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import type { RegistrationStatus } from "@/lib/admin-registration-status";
import RegistrationDailyPanel from "./RegistrationDailyPanel";

const counters = ["unconfirmed", "input", "technical", "other"] as const;

export default function RegistrationStatusPanel({ setupCount, showOpen }: { setupCount: number; showOpen: () => void }) {
  const t = useTranslations("AdminRegistration");
  const format = useFormatter();
  const pending = useRef<AbortController | null>(null);
  const [result, setResult] = useState<RegistrationStatus | "loading" | "error" | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function check() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setResult("loading");
    try {
      const response = await fetch("/api/admin/registration-status", {
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
      });
      if (!response.ok) throw new Error("registration_status_failed");
      const data: RegistrationStatus = await response.json();
      if (!Number.isSafeInteger(data.checkedAt) || !counters.every(key => Number.isSafeInteger(data[key]) && data[key] >= 0)) {
        throw new Error("registration_status_incomplete");
      }
      if (!controller.signal.aborted) setResult(data);
    } catch {
      if (!controller.signal.aborted) setResult("error");
    } finally {
      pending.current = null;
    }
  }

  return <div className="space-y-3 rounded-xl border border-border bg-bg-secondary p-3 [overflow-wrap:anywhere]">
    <RegistrationDailyPanel />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" onClick={showOpen} className="min-h-11 text-start text-sm text-gold hover:underline">
        {t("open", { count: setupCount })}
      </button>
      <button type="button" disabled={result === "loading"} onClick={check} aria-busy={result === "loading"}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-text-primary hover:border-gold disabled:opacity-60">
        {result === "loading" && <Loader2 aria-hidden="true" size={16} className="shrink-0 animate-spin" />}
        {t("check")}
      </button>
    </div>
    <div aria-live="polite" aria-atomic="true" className="empty:hidden">
      {result === "error" && <p className="text-sm text-red-400">{t("unavailable")}</p>}
      {result && typeof result === "object" && <>
        <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {counters.map(key => <div key={key} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-bg-primary p-3">
            <dt className="text-xs text-text-secondary">{t(key)}</dt>
            <dd className={key === "technical" && result[key] > 0 ? "font-semibold text-red-400" : "font-semibold text-text-primary"}>
              {format.number(result[key])}
            </dd>
          </div>)}
        </dl>
        <p className="mt-2 text-xs leading-5 text-text-muted">{t("scope", { time: format.dateTime(result.checkedAt, { dateStyle: "short", timeStyle: "short" }) })}</p>
      </>}
    </div>
  </div>;
}
