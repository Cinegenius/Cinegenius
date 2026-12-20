"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpenText, BriefcaseBusiness, ChevronRight, Network } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNativeSimpleApp, useNativeFilmjournal } from "@/lib/use-native-simple-app";
import { NATIVE_NETWORK_ITEMS } from "@/lib/native-app-navigation";
import styles from "./NativeSimpleDiscovery.module.css";

const icons = { jobs: BriefcaseBusiness, organizations: Network, schools: BookOpenText };

export default function NativeNetworkPresentation({ children }: { children: ReactNode }) {
  const simple = useNativeSimpleApp();
  const journal = useNativeFilmjournal();
  const nav = useTranslations("nav"), groups = useTranslations("NavigationGroups"), t = useTranslations("NativeSimpleDiscovery");
  if (!simple) return children;
  return <section className={`${styles.page} ${styles.network} ${journal ? styles.filmjournal : ""}`} data-native-simple-network="v1" aria-labelledby="native-simple-network-title">
    <h1 id="native-simple-network-title">{nav("network")}</h1>
    <p className={styles.intro}>{t("networkIntro")}</p>
    <nav aria-label={nav("network")} className={styles.networkLinks}>
      {NATIVE_NETWORK_ITEMS.map(item => {
        const Icon = icons[item.id];
        return <Link key={item.id} href={item.href} prefetch={false} className={styles.networkLink}>
          <span className={styles.networkIcon}><Icon size={27} aria-hidden="true" /></span>
          <span className={styles.networkCopy}><strong>{nav(item.id)}</strong><span>{groups(`${item.id}Description`)}</span></span>
          <ChevronRight size={20} aria-hidden="true" />
        </Link>;
      })}
    </nav>
    <p className={styles.footnote}>{t("favoritesHint")}</p>
  </section>;
}
