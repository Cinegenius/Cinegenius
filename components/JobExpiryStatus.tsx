"use client";
import { useLocale, useTranslations } from "next-intl";
import { jobExpiry, jobHasExpired } from "@/lib/job-expiry";

export default function JobExpiryStatus({ metadata }: { metadata?: Record<string, unknown> | null }) {
  const t = useTranslations("JobExpiry"), locale = useLocale(), expiry = jobExpiry(metadata?.job_expiry);
  const expired = jobHasExpired(metadata);
  return <p className={`mt-2 break-words text-xs leading-5 ${expired ? "text-amber-400" : "text-text-muted"}`}>
    {expiry ? t(expired ? "expired" : "until", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${expiry.date}T00:00:00Z`)) }) : t("legacy")}
  </p>;
}
