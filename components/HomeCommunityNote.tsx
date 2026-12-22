import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./HomeCommunityNote.module.css";

export default async function HomeCommunityNote() {
  const [t, metadata] = await Promise.all([getTranslations("HomeCommunityNote"), getTranslations("Metadata")]);

  return (
    <section className={styles.note} aria-labelledby="home-community-note-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{t("eyebrow")}</p>
        <h2 id="home-community-note-title" className={styles.title}>{t("title")}</h2>
        <p className={styles.paragraph}>{t("thanks")} {t("story")}</p>
        <p className={styles.paragraph}><strong>{t("question")}</strong> {t("invitation")}</p>
        <p className={styles.signature}>{t("signature")}</p>
      </div>
      <div className={styles.actions}>
        <a className={styles.action} href="mailto:hello@cinegenius.co">
          <span>{t("action")}</span>
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <Link className={styles.about} href="/about" prefetch={false}>
          {metadata("m_b7defbf9cff0")}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
