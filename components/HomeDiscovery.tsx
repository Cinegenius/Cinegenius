import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AppWindow, Briefcase, Building2, Clapperboard, GraduationCap, MapPin, Network, Newspaper, Package2, UsersRound } from "lucide-react";
import { publicNavigationItem } from "@/lib/site-navigation";
import { HOME_MAP_COLORS } from "@/lib/home-map";
import styles from "./HomeDiscovery.module.css";

const areas = [
  { id: "crew", icon: UsersRound, color: HOME_MAP_COLORS.crew },
  { id: "locations", icon: MapPin, color: HOME_MAP_COLORS.locations },
  { id: "marketplace", icon: Package2, color: HOME_MAP_COLORS.marketplace },
  { id: "companies", icon: Building2, color: HOME_MAP_COLORS.companies },
  { id: "jobs", icon: Briefcase, color: HOME_MAP_COLORS.jobs },
  { id: "schools", icon: GraduationCap, color: HOME_MAP_COLORS.organizations },
  { id: "news", icon: Newspaper, color: HOME_MAP_COLORS.news },
  { id: "projects", icon: Clapperboard, color: HOME_MAP_COLORS.projects },
  { id: "organizations", icon: Network, color: HOME_MAP_COLORS.organizations },
  { id: "apps", icon: AppWindow, color: "var(--color-text-muted)" },
] as const;

export default async function HomeDiscovery() {
  const [t, nav] = await Promise.all([getTranslations("home"), getTranslations("nav")]);
  return (
    <section className="home-section-divider home-section-divider--intro min-w-0" aria-labelledby="home-find-title">
      <div className={styles.heading}>
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-gold">{t("findLabel")}</p>
        <h2 id="home-find-title" className="font-display text-2xl font-bold text-text-primary lg:text-3xl">{t("findTitle")}</h2>
      </div>
      <nav className={styles.links} aria-labelledby="home-find-title">
        {areas.map(({ id, icon: Icon, color }) => {
          const { href, key } = publicNavigationItem(id);
          return (
          <Link key={id} href={href} className={styles.link}>
            <Icon size={19} style={{ color }} aria-hidden="true" />
            <span>{id === "crew" ? t("findCrewTitle") : nav(key)}</span>
          </Link>
          );
        })}
      </nav>
    </section>
  );
}
