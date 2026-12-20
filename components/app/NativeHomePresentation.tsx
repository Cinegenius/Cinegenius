"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronRight, Clapperboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNativeSimpleApp, useNativeFilmjournal } from "@/lib/use-native-simple-app";
import HomeMap from "@/components/HomeMap";
import NativeSimpleAreas from "./NativeSimpleAreas";
import styles from "./NativeSimpleDiscovery.module.css";

type Props = { backdrop: ReactNode; intro: ReactNode; discovery: ReactNode; note: ReactNode; news: ReactNode; recommendations: ReactNode; apps: ReactNode; photos: ReactNode; partners: ReactNode; board: ReactNode; projects: ReactNode };

/** One set of server reader slots, one mounted map. No native boot/auth mutations. */
export default function NativeHomePresentation(slots: Props) {
  const simple = useNativeSimpleApp();
  const journal = useNativeFilmjournal();
  const t = useTranslations("NativeSimpleDiscovery");
  return <main className={simple ? `${styles.page} ${styles.home} ${journal ? styles.filmjournal : ""}` : "home-page relative isolate min-h-screen"} data-native-simple-home={simple ? "v1" : undefined}>
    {!simple && slots.backdrop}
    <section className={simple ? styles.homeTop : "relative isolate pt-16"}>
      <div className={simple ? styles.homeGrid : "site-container grid items-start gap-5 py-6 sm:py-8 lg:gap-9"}>
        {simple ? <div className={styles.homeIntro}>
          {!journal && <p className={styles.eyebrow}>{t("homeEyebrow")}</p>}
          <h1>{t(journal ? "homeEyebrow" : "homeTitle")}</h1>
          <p className={styles.intro}>{t("homeIntro")}</p>
          <NativeSimpleAreas variant="home" />
        </div> : slots.intro}
        {!simple && slots.discovery}
        {!journal && <HomeMap heading={simple ? t("mapTitle") : undefined} />}
      </div>
    </section>
    {simple ? <>
      {slots.photos}
      {!journal && <section className={styles.production} aria-labelledby="native-home-production-title">
        <h2 id="native-home-production-title">{t("productionTitle")}</h2>
        <Link href="/projects/alle" prefetch={false} className={styles.productionLink}>
          <Clapperboard size={27} aria-hidden="true" /><span><strong>{t("projectsTitle")}</strong><span>{t("projectsDescription")}</span></span><ChevronRight size={18} aria-hidden="true" />
        </Link>
        <Link href="/jobs" prefetch={false} className={styles.productionLink}>
          <BriefcaseBusiness size={27} aria-hidden="true" /><span><strong>{t("jobsTitle")}</strong><span>{t("jobsDescription")}</span></span><ChevronRight size={18} aria-hidden="true" />
        </Link>
      </section>}
      <div className={styles.news}>{slots.news}</div>
    </> : <>
      {slots.news}{slots.recommendations}{slots.apps}{slots.photos}{slots.partners}{slots.board}{slots.projects}
      <div className="site-container py-8">{slots.note}</div>
    </>}
  </main>;
}
