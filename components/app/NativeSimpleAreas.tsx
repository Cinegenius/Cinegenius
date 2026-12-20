"use client";

import Link from "next/link";
import { Building2, LayoutGrid, Map, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { publicNavigationItem } from "@/lib/site-navigation";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import styles from "./NativeSimpleDiscovery.module.css";

const icons = { locations: Map, crew: UsersRound, marketplace: LayoutGrid, companies: Building2 };
const orders = {
  home: ["locations", "crew", "marketplace", "companies"],
  smart: ["marketplace", "locations", "crew", "companies"],
} as const;

/** Public destinations only. Opening a card neither runs Smart nor grants access. */
export default function NativeSimpleAreas({ variant }: { variant: "home" | "smart" }) {
  const journal = useNativeFilmjournal();
  const nav = useTranslations("nav"), t = useTranslations("NativeSimpleDiscovery");
  return <nav className={styles.areas} data-native-simple-areas={variant} aria-label={t("areasLabel")}>
    {(journal ? orders.home : orders[variant]).map(id => {
      const Icon = icons[id];
      const item = publicNavigationItem(id);
      return <Link key={id} href={item.href} prefetch={false} className={variant === "home" ? styles.shortcut : styles.area}>
        <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
        <strong>{nav(item.key)}</strong>
        {variant === "smart" && !journal && <span>{t(`${id}Description`)}</span>}
      </Link>;
    })}
  </nav>;
}
