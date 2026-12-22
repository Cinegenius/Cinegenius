import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import PageHeader, { SiteBackdrop } from "@/components/PageHeader";
import { SupportServiceNotice } from "@/components/SupportServiceNotice";
import markus from "./portraits/markus.webp";
import mathias from "./portraits/mathias.webp";
import molo from "./portraits/molo.webp";
import styles from "./about.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  const canonical = "https://www.cinegenius.co/about";
  const description = t("m_5df5561d6f2f");
  const title = t("m_d2408f28b29b");
  return {
    alternates: { canonical },
    title: t("m_b7defbf9cff0"),
    description,
    openGraph: { title, description, url: canonical, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function AboutPage() {
  const t = await getTranslations();
  const team = [
    { name: t("SiteContacts.markusName"), role: t("about.markusRole"), bio: t("about.markusBio"), portrait: markus },
    { name: t("SiteContacts.mathiasName"), role: t("about.mathiasRole"), bio: t("about.mathiasBio"), portrait: mathias },
    { name: t("about.moloName"), role: t("about.moloRole"), bio: t("about.moloBio"), portrait: molo },
  ];

  return (
    <div className={styles.page}>
      <SiteBackdrop className="fixed inset-0 z-[-1]" />
      <PageHeader
        badge={t("Metadata.m_b7defbf9cff0")}
        title={t("about.title")}
        description={t("about.intro")}
        withBackdrop={false}
      />
      <div className="site-container">
        <div className={styles.team}>
          {team.map(({ name, role, bio, portrait }) => (
            <article key={name}>
              <Image
                src={portrait}
                alt=""
                className={styles.portrait}
                sizes="(min-width: 1280px) 384px, (min-width: 768px) 31vw, (min-width: 560px) 34vw, calc(100vw - 32px)"
              />
              <div>
                <h2>{name}</h2>
                <p className={styles.role}>{role}</p>
                <p className={styles.bio}>{bio}</p>
              </div>
            </article>
          ))}
        </div>

        <div className={styles.story}>
          <section>
            <h2>{t("about.whyTitle")}</h2>
            <p>{t("about.whyBody")}</p>
            <p>{t("about.howBody")}</p>
            <div className={styles.links}>
              {[
                { href: "/creators", label: t("nav.crew") },
                { href: "/companies", label: t("nav.companies") },
                { href: "/locations", label: t("nav.locations") },
                { href: "/props", label: t("nav.marketplace") },
              ].map(({ href, label }) => (
                <Link key={href} href={href} prefetch={false}>
                  {label}<ArrowRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
          <section className={styles.contact}>
            <h2>{t("about.contactTitle")}</h2>
            <p>{t("about.contactBody")}</p>
            <a href="mailto:hello@cinegenius.co">
              <bdi>hello@cinegenius.co</bdi><ArrowUpRight size={19} aria-hidden="true" />
            </a>
            <Link className={styles.join} href="/sign-up">
              {t("about.join")}<ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
      <SupportServiceNotice />
    </div>
  );
}
