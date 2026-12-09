"use client";
import { useLocale, useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { placeDisplay } from "@/lib/places/core";
import { discoveryLocations } from "@/lib/profile-locations";

export default function ProfileLocations({ row }: { row: object }) {
  const t = useTranslations("ProfileLocations"), locale = useLocale();
  const locations = discoveryLocations(row);
  if (locations.length < 2) return null;
  return <section className="min-w-0 space-y-3" aria-label={t("title")}>
    <h2 className="text-sm font-semibold text-text-primary">{t("title")}</h2>
    <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
      {locations.map((location, i) => <li key={String(location.id ?? "primary")} className="min-w-0 rounded-xl border border-border bg-bg-secondary p-3 text-sm [overflow-wrap:anywhere]">
        <p className="flex items-center gap-2 font-medium text-text-primary"><MapPin size={16} className="shrink-0 text-gold" aria-hidden="true" />{i === 0 ? t("primary") : t(location.kind === "work_area" ? "work_area" : location.kind === "branch" ? "branch" : "base")}</p>
        {!!(i === 0 ? location.primary_location_label : location.label) && <p className="mt-1 text-text-primary">{String(i === 0 ? location.primary_location_label : location.label)}</p>}
        <p className="mt-1 text-text-secondary">{placeDisplay(location, String(location.location ?? location.city ?? ""), locale)}</p>
      </li>)}
    </ul>
  </section>;
}
