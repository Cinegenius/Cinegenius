"use client";
import { useLocale, useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { profileLocationRows } from "@/lib/profile-location-display";
import styles from "./ProfileLocations.module.css";

export default function ProfileLocations({ row }: { row: object }) {
  const t = useTranslations("ProfileLocations"), locale = useLocale();
  const locations = profileLocationRows(row, locale);
  if (!locations.some(location => !location.primary)) return null;
  return <section className={styles.section} aria-label={t("title")}>
    <h2 className={styles.heading}>{t("title")}</h2>
    <ul className={styles.list}>
      {locations.map(({ place, primary, display }, index) => {
        const label = String((primary ? place.primary_location_label : place.label) ?? "").trim();
        return <li key={primary ? "primary" : `${String(place.id ?? "place")}-${index}`} className={styles.item}>
          <MapPin size={17} className={styles.icon} aria-hidden="true" />
          <div className={styles.body}>
            <p className={styles.kind}>{primary ? t("primary") : t(place.kind === "work_area" ? "work_area" : place.kind === "branch" ? "branch" : "base")}</p>
            <p className={styles.place}>{display}</p>
            {label && <p className={styles.label}>{label}</p>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
