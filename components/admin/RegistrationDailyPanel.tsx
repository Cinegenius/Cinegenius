"use client";

import { useEffect, useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import {
  parseRegistrationDays, registrationDays, REGISTRATION_STEPS, REGISTRATION_ZONE, type RegistrationDay,
} from "@/lib/registration-daily";

type Report = { days: string[]; rows: RegistrationDay[] };

export default function RegistrationDailyPanel() {
  const t = useTranslations("AdminRegistrationDaily");
  const format = useFormatter();
  const titleId = useId();
  const [report, setReport] = useState<Report | "loading" | "error">("loading");
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/admin/registration-daily", {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
        });
        if (!response.ok) throw new Error("registration_daily_failed");
        const data = await response.json();
        if (!Number.isSafeInteger(data.checkedAt)) throw new Error("missing_registration_date");
        const days = registrationDays(new Date(data.checkedAt));
        const rows = parseRegistrationDays(data.rows, days);
        if (!controller.signal.aborted) setReport({ days, rows });
      } catch {
        if (!controller.signal.aborted) setReport("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [refresh]);

  const selected = typeof report === "object" && report.rows.find(row => row.day === report.days[offset]);
  return <section aria-labelledby={titleId} className="space-y-3 border-b border-border pb-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id={titleId} className="text-base font-semibold text-text-primary">{t("title")}</h3>
      <div className="flex min-w-0 max-w-full items-center gap-2">
        {typeof report === "object" && <select
          aria-label={t("date")} value={offset} onChange={event => setOffset(Number(event.target.value))}
          className="cg-form-select min-h-11 min-w-0 rounded-lg border border-border px-2 text-sm">
          {report.days.map((day, index) => {
            const label = format.dateTime(new Date(day + "T12:00:00Z"), {
              timeZone: REGISTRATION_ZONE, weekday: index > 1 ? "short" : undefined, day: "numeric", month: "short",
            });
            return <option value={index} key={day}>
              {index < 2 ? (index === 0 ? t("today") : t("yesterday")) + " · " : ""}{label}
            </option>;
          })}
        </select>}
        <button type="button" aria-label={t("refresh")} title={t("refresh")} disabled={report === "loading"}
          onClick={() => { setReport("loading"); setRefresh(value => value + 1); }}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-border text-text-primary hover:border-gold disabled:opacity-60">
          <RefreshCw aria-hidden="true" size={16} className={report === "loading" ? "motion-safe:animate-spin" : ""} />
        </button>
      </div>
    </div>
    <div aria-live="polite" aria-atomic="true">
      {report === "loading" ? <p className="text-sm text-text-secondary">{t("loading")}</p>
        : report === "error" ? <p className="text-sm text-red-400">{t("unavailable")}</p>
        : !selected ? <p className="text-sm text-text-secondary">{t("empty")}</p>
        : <dl className="grid divide-y divide-border rounded-lg bg-bg-primary px-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0 lg:px-0 lg:py-3">
          {REGISTRATION_STEPS.map(key => <div key={key} className="flex min-w-0 items-center justify-between gap-2 py-2 lg:flex-col lg:items-start lg:px-3 lg:py-0">
            <dt className="text-sm text-text-secondary">{t(key)}</dt>
            <dd className={`text-xl font-semibold tabular-nums ${key === "completed" ? "text-gold" : "text-text-primary"}`}>
              {format.number(selected[key])}
            </dd>
          </div>)}
        </dl>}
    </div>
    <p className="text-xs leading-5 text-text-muted"><strong>{t("timezone")}</strong> · {t("note")}</p>
  </section>;
}
