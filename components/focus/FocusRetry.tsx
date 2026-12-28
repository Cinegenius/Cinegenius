"use client";
import {useRouter} from "next/navigation";
import {useTranslations} from "next-intl";
import styles from "./Focus.module.css";

export default function FocusRetry() {
  const router=useRouter();
  const t=useTranslations("FormDraft");
  return <button type="button" className={styles.action} onClick={()=>router.refresh()}>{t("reload")}</button>;
}
