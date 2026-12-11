"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { HOME_MAP_AREAS, HOME_MAP_COLORS } from "@/lib/home-map";
import styles from "./HomeMap.module.css";

export default function HomeMapLegend() {
  const t = useTranslations("UnifiedSearch"), home = useTranslations("HomeMap");
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  return <div className={styles.legendWrap} data-expanded={expanded}>
    <button type="button" className={styles.legendToggle} aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(value => !value)}>
      <span>{home("legendToggle")}</span>
      <span className={styles.legendSwatches} aria-hidden="true">
        {HOME_MAP_AREAS.map(area => <span key={area} style={{ backgroundColor: HOME_MAP_COLORS[area] }} />)}
      </span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    <ul id={listId} className={styles.legend} aria-label={home("legend")}>
      {HOME_MAP_AREAS.map(area => <li key={area}><span aria-hidden="true" style={{ backgroundColor: HOME_MAP_COLORS[area] }} />{area === "organizations" ? home("educationOrganizations") : t(`areas.${area}`)}</li>)}
    </ul>
  </div>;
}
