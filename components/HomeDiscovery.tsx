import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { publicNavigationItem } from "@/lib/site-navigation";
import jobsImage from "./home-jobs.webp";
import styles from "./HomeDiscovery.module.css";

const mainAreas = ["crew", "companies", "locations", "jobs", "projects"] as const;

export default async function HomeDiscovery() {
  const [t, nav] = await Promise.all([getTranslations("home"), getTranslations("nav")]);
  return (
    <nav className={styles.discovery} aria-label={t("findTitle")}>
      <div className={styles.links}>
        {mainAreas.map(id => {
          const { href, key } = publicNavigationItem(id);
          const wideOnly = id === "jobs" || id === "projects";
          const project = id === "projects";
          const image = id === "jobs" ? jobsImage.src : `/fresh-frames/${project ? "editorial" : id}.webp`;
          return <Link key={id} href={href} className={wideOnly ? `${styles.link} ${styles.wideOnly}` : styles.link}>
            <Image src={image} alt="" fill unoptimized
              className={project ? styles.projectImage : undefined} />
            <span>{nav(project ? "projects" : key)}</span><ArrowUpRight size={22} aria-hidden="true" />
          </Link>;
        })}
      </div>
    </nav>
  );
}
