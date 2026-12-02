"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { fetchSetup } from "@/lib/setup-fetch";

type CompanyOption = { id: string; name: string };
const EMPTY: CompanyOption[] = [];

export function useCompanyOfferOptions(userId: string | null | undefined) {
  const [attempt, setAttempt] = useState(0);
  const scope = useMemo(() => ({ userId, attempt }), [userId, attempt]);
  const [result, setResult] = useState<{ scope: typeof scope; data: CompanyOption[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    let current = true;
    void fetchSetup("/api/companies/offer-options", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("company_options_unavailable");
        const body = await response.json();
        if (!Array.isArray(body.data) || !body.data.every((row: CompanyOption) => row && typeof row.id === "string" && typeof row.name === "string")) throw new Error("company_options_invalid");
        if (current) setResult({ scope, data: body.data, error: false });
      })
      .catch(() => { if (current) setResult({ scope, data: EMPTY, error: true }); });
    return () => { current = false; controller.abort(); };
  }, [userId, scope]);
  const matching = Boolean(userId) && result?.scope === scope;
  return {
    companies: matching ? result!.data : EMPTY,
    loading: Boolean(userId) && !matching,
    error: matching && result!.error,
    retry: () => setAttempt(value => value + 1),
  };
}

export default function CompanyOfferSelect({ value, onChange, options }: {
  value: string; onChange: (value: string) => void; options: ReturnType<typeof useCompanyOfferOptions>;
}) {
  const t = useTranslations("CompanyOffers"), ui = useTranslations();
  const id = useId();
  if (!options.loading && !options.error && !options.companies.length && !value) return null;
  const unavailable = Boolean(value) && !options.companies.some(company => company.id === value);
  return <div className="min-w-0 space-y-2">
    <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-widest text-text-muted">{ui("Ui.text_98adb5e20049e3")}</label>
    <div className="relative">
    <select id={id} value={value} onChange={event => onChange(event.target.value)} disabled={options.loading}
      aria-describedby={`${id}-status`}
      className="min-h-11 w-full min-w-0 max-w-full appearance-none rounded-xl border border-border bg-bg-secondary pl-3 pr-10 py-3 text-sm text-text-primary focus:border-gold focus:outline-none disabled:opacity-60">
      <option value="">{ui("Ui.text_3b20455a1a02b3")}</option>
      {unavailable && <option value={value} disabled>{options.loading ? t("loading") : t("unavailable")}</option>}
      {options.companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
    </select>
    <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-primary" />
    </div>
    <div id={`${id}-status`} className="text-sm text-text-muted">
      {options.loading ? <p role="status">{t("loading")}</p> : options.error
        ? <p role="alert">{t("error")}</p> : unavailable
          ? <p role="alert">{t("unavailable")}</p> : value
            ? <p>{ui("Ui.text_51b377742d420e")}</p> : null}
    </div>
    {(options.error || (!options.loading && unavailable)) && <button type="button" onClick={options.retry} className="min-h-11 rounded-lg border border-border px-3 text-sm text-gold">{t("retry")}</button>}
  </div>;
}
