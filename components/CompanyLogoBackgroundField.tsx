"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { COMPANY_LOGO_BACKGROUNDS, companyLogoBackground, type CompanyLogoBackground } from "@/lib/company-logo-background";

export default function CompanyLogoBackgroundField({ value, onChange }: {
  value: CompanyLogoBackground;
  onChange: (value: CompanyLogoBackground) => void;
}) {
  const t = useTranslations("CompanyLogoBackground");
  const id = useId();
  return <div className="w-full max-w-sm space-y-2" data-logo-background-field>
    <label htmlFor={id} className="block text-sm font-medium text-text-primary">{t("label")}</label>
    <div className="relative">
    <select id={id} value={value} onChange={event => onChange(companyLogoBackground(event.target.value))}
      aria-describedby={`${id}-hint`} className="min-h-11 w-full appearance-none rounded-xl border border-border bg-bg-secondary py-2 pl-3 pr-10 text-sm text-text-primary focus:border-gold focus:outline-none">
      {COMPANY_LOGO_BACKGROUNDS.map(option => <option key={option} value={option}>{t(option)}</option>)}
    </select>
    <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-primary" />
    </div>
    <p id={`${id}-hint`} className="text-xs leading-relaxed text-text-muted">{t("hint")}</p>
  </div>;
}
