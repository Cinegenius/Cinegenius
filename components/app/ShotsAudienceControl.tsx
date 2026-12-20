"use client";

import { useTranslations } from "next-intl";
import type { ShotFeedScope } from "@/lib/shots-client";
import { useNativeSegmentDrag } from "@/lib/use-native-segment-drag";
import styles from "./ShotsExperience.module.css";

const allAudiences = ["community", "homies", "archive"] as const;

export default function ShotsAudienceControl({ value, onChange, hideArchive = false }: { value: ShotFeedScope; onChange: (value: ShotFeedScope) => void; hideArchive?: boolean }) {
  const audiences = hideArchive ? allAudiences.slice(0, 2) : allAudiences;
  const t = useTranslations("AppShots");
  const drag = useNativeSegmentDrag(`${hideArchive}:${value}:${t("community")}:${t("homies")}`, index => onChange(audiences[index]));
  return <div {...drag} className={styles.audiences} role="group" aria-label={t("showShots")}>
    <span className={styles.audienceGlass} aria-hidden="true" />
    {audiences.map(audience => <button type="button" key={audience} data-native-segment={audience} aria-pressed={value === audience} onClick={() => onChange(audience)}>{t(audience)}</button>)}
  </div>;
}
