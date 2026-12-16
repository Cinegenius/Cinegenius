import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./HomeCommunityNote.module.css";

export default async function HomeCommunityNote() {
  const t = await getTranslations("HomeCommunityNote");

  return (
    <section className={styles.note} aria-labelledby="home-community-note-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{t("eyebrow")}</p>
        <h2 id="home-community-note-title" className={styles.title}>{t("title")}</h2>
        <p className={`${styles.paragraph} ${styles.lead}`}>{t("thanks")}</p>
        <p className={styles.paragraph}>{t("story")}</p>
        <p className={`${styles.paragraph} ${styles.invitation}`}>{t("invitation")}</p>
        <p className={styles.signature}>{t("signature")}</p>
      </div>
      <a className={styles.action} href="mailto:hello@cinegenius.co">
        <span>{t("action")}</span>
        <ArrowUpRight size={20} aria-hidden="true" />
      </a>
    </section>
  );
}
