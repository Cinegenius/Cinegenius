import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { publicNavigationItem } from "@/lib/site-navigation";
import styles from "./HomeDiscovery.module.css";

const mainAreas = ["crew", "companies", "locations", "marketplace"] as const;
const moreAreas = ["jobs", "schools", "news", "projects", "organizations", "apps"] as const;

export default async function HomeDiscovery() {
  const [t, nav] = await Promise.all([getTranslations("home"), getTranslations("nav")]);
  return (
    <nav className={styles.discovery} aria-label={t("findTitle")}>
      <div className={styles.links}>
        {mainAreas.map(id => {
          const { href, key } = publicNavigationItem(id);
          return <Link key={id} href={href} className={styles.link}>
            <Image src={`/fresh-frames/${id}.webp`} alt="" fill unoptimized />
            <span>{nav(key)}</span><ArrowUpRight size={22} aria-hidden="true" />
          </Link>;
        })}
      </div>
      <div className={styles.more}>
        {moreAreas.map(id => {
          const { href, key } = publicNavigationItem(id);
          return <Link key={id} href={href}>{nav(key)}<ArrowUpRight size={15} aria-hidden="true" /></Link>;
        })}
      </div>
    </nav>
  );
}
