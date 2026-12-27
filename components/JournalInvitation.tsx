"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Newspaper } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { useSupportMessage } from "@/lib/use-support-message";
import FormDraftStatus from "@/components/FormDraftStatus";
import styles from "./JournalInvitation.module.css";

const questions = ["work", "project", "image"] as const;

export default function JournalInvitation({ accountId, collapsed = false }: { accountId: string; collapsed?: boolean }) {
  const t = useTranslations("JournalInvitation");
  const journal = useTranslations("HomeNews")("journal");
  const heading = useId();
  const [view, setView] = useState<"closed" | "invite" | "questions">(collapsed ? "closed" : "invite");
  const container = useRef<HTMLDivElement>(null);

  function show(next: typeof view) {
    setView(next);
    requestAnimationFrame(() => container.current?.querySelector<HTMLElement>("[data-focus]")?.focus());
  }

  return <div ref={container} data-no-draft>
    {view === "closed" ? (
      <button type="button" className={styles.reopen} data-focus onClick={() => show("invite")}>
        <Newspaper size={17} aria-hidden="true" />{t("invite")}<ArrowRight size={16} aria-hidden="true" />
      </button>
    ) : (
      <section className={styles.paper} aria-labelledby={heading}>
        <p className={styles.masthead}>{journal}</p>
        <h2 id={heading} tabIndex={-1} data-focus>{t("title")}</h2>
        {view === "invite" ? <>
          <p>{t("intro")}</p>
          <p className={styles.question}>{t("invite")}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => show("questions")}>
              {t("yes")}<ArrowRight size={17} aria-hidden="true" />
            </button>
            <button type="button" className={styles.later} onClick={() => show("closed")}>{t("later")}</button>
          </div>
        </> : <JournalQuestions accountId={accountId} onLater={() => show("closed")} />}
      </section>
    )}
  </div>;
}

function JournalQuestions({ accountId, onLater }: { accountId: string; onLater: () => void }) {
  const t = useTranslations("JournalInvitation");
  const support = useTranslations("SupportContact");
  const journal = useTranslations("HomeNews")("journal");
  const { leave } = useFormNavigation();
  const { sameAccount, isLoaded, value, edit, submit, sending, draft, conversationId, error } =
    useSupportMessage(accountId, "journal:portrait", { work: "", project: "", image: "", requestKey: "" },
      fields => [
        journal,
        t("interest"),
        ...questions.flatMap(key => fields[key].trim() ? [t(key) + "\n" + fields[key].trim()] : []),
      ].join("\n\n"));

  if (!sameAccount) return <p role="status">{support(isLoaded ? "accountChanged" : "loading")}</p>;
  if (conversationId) return <>
    <p role="status">{t("sent")}</p>
    <Link className={styles.later} href={`/messages?conv=${encodeURIComponent(conversationId)}`}>{support("openConversation")}</Link>
  </>;

  return <form onSubmit={submit}>
    <p>{t("note")}</p>
    {questions.map(key => <label key={key}>
      {t(key)}
      <textarea disabled={!draft.loaded || sending} rows={2} maxLength={1000}
        value={value[key]} onChange={event => edit({ [key]: event.target.value })} />
    </label>)}
    <FormDraftStatus draft={draft} />
    {error && <p role="alert">{error}</p>}
    <div className={styles.actions}>
      <button type="submit" disabled={!draft.loaded || sending} className={styles.primary}>
        {support(sending ? "sending" : error ? "retry" : "send")}<ArrowRight size={17} aria-hidden="true" />
      </button>
      <button type="button" disabled={sending} className={styles.later}
        onClick={() => leave(onLater, { withinSurface: true })}>{t("later")}</button>
    </div>
  </form>;
}
