"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { browserJobTimeZone, jobExpiryToday, type JobExpiry } from "@/lib/job-expiry";

export default function JobExpiryField({ value, onChange }: { value?: JobExpiry | null; onChange: (value: JobExpiry | null) => void }) {
  const t = useTranslations("JobExpiry"), id = useId();
  return <div className="min-w-0 space-y-2 sm:col-span-2">
    <label htmlFor={id} className="block text-sm font-semibold text-text-primary">{t("label")} *</label>
    <input id={id} type="date" required aria-describedby={`${id}-help`} value={value?.date ?? ""}
      min={value ? jobExpiryToday(value.timeZone) : undefined} max="9998-12-31"
      onChange={event => onChange(event.target.value ? { date: event.target.value, timeZone: value?.timeZone ?? browserJobTimeZone() } : null)}
      className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-elevated px-3 text-base text-text-primary" />
    <p id={`${id}-help`} className="text-xs leading-relaxed text-text-muted">{t("help")}{value?.timeZone && <> {t("zone", { zone: value.timeZone })}</>}</p>
  </div>;
}
