"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useFormDraft } from "@/lib/use-form-draft";
import { uiErrorMessage } from "@/lib/ui-error-message";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Share account checks, private recovery and duplicate-safe delivery across member contact forms. */
export function useSupportMessage<T extends { requestKey: string }>(
  accountId: string,
  formKey: "support:contact" | "journal:portrait",
  initialValue: T,
  compose: (fields: T) => string,
) {
  const t = useTranslations("SupportContact");
  const { user, isLoaded } = useUser();
  const [value, setValue] = useState(initialValue);
  const [sendPhase, setSendPhase] = useState<"idle" | "saving" | "posting">("idle");
  const sending = sendPhase !== "idle";
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const pending = useRef(false);
  const currentAccount = useRef(user?.id);
  useLayoutEffect(() => {
    currentAccount.current = user?.id;
    return () => { currentAccount.current = undefined; };
  }, [user?.id]);
  const sameAccount = isLoaded && user?.id === accountId;
  const draft = useFormDraft({ formKey, value, restore: setValue, enabled: sameAccount, busy: sendPhase === "posting" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !sameAccount || !draft.loaded) return;
    const content = compose(value).trim();
    if (!content) return;
    pending.current = true;
    setSendPhase("saving"); setError("");
    const idempotencyKey = uuid.test(value.requestKey) ? value.requestKey : crypto.randomUUID();
    let timer: number | undefined;
    try {
      // The exact text and retry key must survive a reload before the send can
      // reach the server. This also upgrades recovery copies without a key.
      if (idempotencyKey !== value.requestKey) flushSync(() => setValue(previous => ({ ...previous, requestKey: idempotencyKey })));
      const saved = await draft.flush();
      if (currentAccount.current !== accountId) return;
      if (!saved) throw new Error(t("recoveryError"));
      setSendPhase("posting");
      const controller = new AbortController();
      timer = window.setTimeout(() => controller.abort(), 20_000);
      const response = await fetch("/api/support", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        signal: controller.signal, body: JSON.stringify({ content, idempotencyKey, accountId }),
      });
      const payload = await response.json().catch(() => ({}));
      if (currentAccount.current !== accountId) return;
      if (!response.ok) throw new Error(payload.error || t("sendError"));
      if (!uuid.test(payload.conversationId ?? "") || !uuid.test(payload.messageId ?? "")) throw new Error(t("sendError"));
      await draft.complete();
      if (currentAccount.current !== accountId) return;
      setConversationId(payload.conversationId);
      setValue(initialValue);
    } catch (cause) {
      if (currentAccount.current === accountId) setError(uiErrorMessage(cause, t("sendError")));
    } finally {
      if (timer !== undefined) window.clearTimeout(timer);
      pending.current = false;
      if (currentAccount.current === accountId) setSendPhase("idle");
    }
  }

  function edit(fields: Partial<Omit<T, "requestKey">>) {
    draft.resume();
    setValue(previous => ({ ...previous, ...fields, requestKey: crypto.randomUUID() }));
    setError("");
  }

  return { sameAccount, isLoaded, value, edit, submit, sending, draft, conversationId, error };
}
