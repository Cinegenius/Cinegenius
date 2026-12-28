"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/public-session";
import styles from "./NewsDirectoryContent.module.css";

export default function NewsMemberInvitation() {
  const { isSignedIn, userId } = useAuth();
  const t = useTranslations("FocusInvitation");
  if (!isSignedIn || !userId) return null;

  return <aside className={styles.invitation}>
    <Link href="/spotlight" prefetch={false}>
      <span><strong>{t("name")}</strong> · {t("title")}</span>
      <ArrowRight size={16} aria-hidden className="shrink-0 rtl:rotate-180" />
    </Link>
  </aside>;
}
