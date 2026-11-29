"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import Link from "next/link";

type Suggestion = { credit_id: string; project_id: string; title: string; year: number | null; role: string; own_name: string; project_revision: string | null };

/** Account-keyed mount: a pending response can never populate another account's UI. */
export default function ProjectCreditSuggestions() {
  const { isLoaded, userId } = useAuth();
  return isLoaded && userId ? <OwnSuggestions key={userId} /> : null;
}

function OwnSuggestions() {
  const t = useTranslations("ProjectCreditConsent");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<"error" | "changed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const responsePending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    pending.current = controller;
    fetch("/api/project-credit-suggestions", { cache: "no-store", signal: controller.signal })
      .then(async res => { if (!res.ok) throw new Error(); return res.json(); })
      .then(body => { if (!controller.signal.aborted) { setSuggestions(body.suggestions); setFailure(null); } })
      .catch(() => { if (!controller.signal.aborted) setFailure("error"); });
    return () => { controller.abort(); pending.current?.abort(); };
  }, [attempt]);

  async function respond(item: Suggestion, response: "accepted" | "declined") {
    if (responsePending.current) return;
    responsePending.current = true;
    setBusy(true); setFailure(null);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const res = await fetch("/api/project-credit-suggestions", { method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...item, response }) });
      if (controller.signal.aborted) return;
      if (!res.ok) { setFailure(res.status === 409 ? "changed" : "error"); return; }
      setSuggestions(current => current.filter(candidate => candidate.credit_id !== item.credit_id && (response !== "accepted" || candidate.project_id !== item.project_id)));
      if (response === "accepted") setAccepted(item.project_id);
    } catch { if (!controller.signal.aborted) setFailure("error"); }
    finally { if (!controller.signal.aborted) { setBusy(false); responsePending.current = false; } }
  }

  const item = suggestions[0];
  if (!item && !failure && !accepted) return null;
  const button = "min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-medium disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-gold";
  return <section className="rounded-2xl border border-border bg-bg-secondary p-4 text-left text-text-primary sm:p-5" aria-label={t("title")}>
    {item && <>
      <h2 className="text-base font-semibold">{t("title")}</h2>
      <p className="mt-2 break-words text-sm">{t("question", { project: item.title, role: item.role })}</p>
      {item.year && <p className="mt-1 text-xs text-text-muted">{item.year}</p>}
      <p className="mt-2 text-xs leading-5 text-text-muted">{t("privacy")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void respond(item, "accepted")} className={`${button} bg-gold text-bg-primary`}>{t("yes")}</button>
        <button type="button" disabled={busy} onClick={() => void respond(item, "declined")} className={button}>{t("no")}</button>
        <button type="button" disabled={busy} onClick={() => { setSuggestions(current => current.filter(candidate => candidate.credit_id !== item.credit_id)); setFailure(null); }} className={button}>{t("later")}</button>
      </div>
    </>}
    {failure && <div className="mt-2"><p role="alert" className="text-sm text-text-secondary">{t(failure)}</p><button type="button" disabled={busy} className={`${button} mt-2`} onClick={() => setAttempt(value => value + 1)}>{t("retry")}</button></div>}
    {accepted && <p role="status" className="mt-2 text-sm"><Link className="inline-flex min-h-11 items-center text-gold underline" prefetch={false} href={`/projects/${accepted}`}>{t("saved")}</Link></p>}
  </section>;
}
