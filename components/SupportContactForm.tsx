"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { useSupportMessage } from "@/lib/use-support-message";
import FormDraftStatus from "@/components/FormDraftStatus";

export default function SupportContactForm({ accountId }: { accountId: string }) {
  const t = useTranslations("SupportContact");
  const { sameAccount, isLoaded, value, edit, submit, sending, draft, conversationId, error } =
    useSupportMessage(accountId, "support:contact", { content: "", requestKey: "" }, fields => fields.content);

  if (!sameAccount) return <p role="status" className="text-sm text-text-muted">{t(isLoaded ? "accountChanged" : "loading")}</p>;
  return <section className="mx-auto min-w-0 max-w-2xl rounded-2xl border border-border bg-bg-secondary p-4 sm:p-6">
    {conversationId ? <div className="space-y-4">
      <p role="status" className="text-sm leading-6 text-text-primary">{t("sent")}</p>
      <Link href={`/messages?conv=${encodeURIComponent(conversationId)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-bg-primary">{t("openConversation")}</Link>
    </div> : <form onSubmit={event => void submit(event)} className="space-y-4">
      <label htmlFor="support-message" className="block text-sm font-medium text-text-primary">{t("messageLabel")}</label>
      <textarea id="support-message" value={value.content} maxLength={5000} rows={7}
        disabled={sending || !draft.loaded} required aria-describedby="support-message-help"
        onChange={event => edit({ content: event.target.value })}
        className="block min-h-40 w-full min-w-0 resize-y rounded-xl border border-border bg-bg-primary p-3 text-base leading-6 text-text-primary focus:border-gold focus:outline-none disabled:opacity-60" />
      <p id="support-message-help" className="text-xs leading-5 text-text-muted">{t("messageHelp")}</p>
      <FormDraftStatus draft={draft} />
      {error && <p role="alert" className="break-words rounded-xl border border-crimson/30 bg-crimson/10 p-3 text-sm text-crimson-light">{error}</p>}
      <button type="submit" disabled={sending || !draft.loaded || !value.content.trim()}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-bg-primary disabled:opacity-50 sm:w-auto">
        {sending ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
        {t(sending ? "sending" : error ? "retry" : "send")}
      </button>
    </form>}
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3">
      <Link href="/messages" className="inline-flex min-h-11 items-center text-sm text-gold hover:underline">{t("messages")}</Link>
      <Link href="/help" className="inline-flex min-h-11 items-center text-sm text-text-secondary hover:underline">{t("help")}</Link>
    </div>
  </section>;
}
