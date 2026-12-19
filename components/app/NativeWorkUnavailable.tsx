"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import styles from "./NativeAppSurface.module.css";

/** A reversible presentation pause. Never deletes, saves or redirects a draft. */
export default function NativeWorkUnavailable({ pending = false }: { pending?: boolean }) {
  const t = useTranslations();
  return <section data-native-work-unavailable={pending ? "pending" : "v1"} className={styles.paused}>
    <h1>{t("NativeAppChrome.work")}</h1>
    <p role={pending ? "status" : undefined}>{t(pending ? "common.loading" : "NativeAppChrome.workPaused")}</p>
    {!pending && <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-3 text-gold focus-visible:outline-2 focus-visible:outline-gold">{t("nav.home")}</Link>}
  </section>;
}
