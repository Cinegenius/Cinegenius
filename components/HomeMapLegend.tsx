"use client";

import { useTranslations } from "next-intl";
import { HOME_MAP_AREAS } from "@/lib/home-map";
import { NATIVE_SMART_MAP_COLORS } from "@/lib/native-smart-colors";
import styles from "./HomeMap.module.css";

export default function HomeMapLegend() {
  const t = useTranslations("UnifiedSearch"), home = useTranslations("HomeMap");
  return <ul className={styles.legend} aria-label={home("legend")}>
    {HOME_MAP_AREAS.map(area => <li key={area}><span aria-hidden="true" style={{ backgroundColor: NATIVE_SMART_MAP_COLORS[area] }} />{area === "organizations" ? home("educationOrganizations") : t(`areas.${area}`)}</li>)}
  </ul>;
}
