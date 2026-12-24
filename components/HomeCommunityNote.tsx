import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./HomeCommunityNote.module.css";

export default async function HomeCommunityNote() {
  const [t, metadata] = await Promise.all([getTranslations("HomeCommunityNote"), getTranslations("Metadata")]);

  return (
    <section className={styles.note} aria-labelledby="home-community-note-title">
      <h2 id="home-community-note-title" className={styles.title}>{t("title").replace(/[.。]$/, "")}</h2>
      <p>{t("thanks")} {t("question")}</p>
      <p className={styles.signature}>{t("signature")}</p>
      <div className={styles.actions}>
        <a href="mailto:hello@cinegenius.co">
          <span>{t("action")}</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <Link href="/about" prefetch={false}>
          {metadata("m_b7defbf9cff0")}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
