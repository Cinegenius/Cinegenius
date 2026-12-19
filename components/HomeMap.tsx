"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { HomeMapPoint } from "@/lib/home-map";
import HomeMapLegend from "./HomeMapLegend";
import styles from "./HomeMap.module.css";

function LoadingMap() {
  const t = useTranslations("HomeMap");
  return <div className={styles.placeholder} aria-busy="true"><div className={styles.status} role="status">{t("loading")}</div><HomeMapLegend /></div>;
}
const Canvas = dynamic(() => import("./HomeMapCanvas"), { ssr: false, loading: LoadingMap });

export default function HomeMap({ heading }: { heading?: string } = {}) {
  const t = useTranslations("HomeMap"), common = useTranslations("notifications"), locale = useLocale();
  const root = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ locale: string; attempt: number; entries: HomeMapPoint[] | null; failed: boolean }>({ locale, attempt, entries: null, failed: false });
  useEffect(() => {
    if (!root.current) return;
    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "240px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    void fetch("/api/home/map", { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      if (!Array.isArray(data.entries)) throw new Error("unavailable");
      if (!controller.signal.aborted) setState({ locale, attempt, entries: data.entries, failed: false });
    }).catch(() => { if (!controller.signal.aborted) setState({ locale, attempt, entries: null, failed: true }); });
    return () => controller.abort();
  }, [visible, locale, attempt]);
  const current = state.locale === locale && state.attempt === attempt ? state : { entries: null, failed: false };
  return <section ref={root} className={styles.section} aria-label={t("label")}>
    {current.entries ? <Canvas entries={current.entries} heading={heading} /> : <>{heading && <div className={styles.heading}><h2>{heading}</h2></div>}<div className={styles.placeholder} aria-busy={!current.failed}>
      <div className={styles.status} role={current.failed ? "alert" : "status"}>
        <p>{current.failed ? t("error") : t("loading")}</p>
        {current.failed && <button type="button" onClick={() => setAttempt(value => value + 1)}>{common("retry")}</button>}
      </div>
      <HomeMapLegend />
    </div></>}
  </section>;
}
