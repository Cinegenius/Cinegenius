"use client";

import dynamic from "next/dynamic";
import { useAuth } from "@/lib/public-session";
import styles from "./NewsDirectoryContent.module.css";

const JournalInvitation = dynamic(() => import("@/components/JournalInvitation"));

export default function NewsMemberInvitation() {
  const { isSignedIn, userId } = useAuth();
  if (!isSignedIn || !userId) return null;

  return <aside className={styles.invitation}>
    <JournalInvitation key={userId} accountId={userId} collapsed />
  </aside>;
}
