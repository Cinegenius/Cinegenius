"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { confirmDialog } from "@/lib/native-dialog";
import { LANGUAGE_OPTIONS, type AppLocale } from "@/lib/i18n/locales";
import type { NewsEdition, NewsEditions } from "@/lib/news-editions";

const field = "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 py-2 text-text-primary focus:border-gold";

// An empty object explicitly removes the last saved language. The original
// title, summary and article always stay in the main entry fields.
function editions(original: AppLocale | undefined, variants: NewsEditions["variants"]): NewsEditions {
  return {
    ...(original && { original }),
    ...(variants && Object.keys(variants).length && { variants }),
  };
}

export default function NewsEditionEditor({ value, onChange }: {
  value: NewsEditions;
  onChange: (next: NewsEditions) => void;
}) {
  const t = useTranslations("PublisherNews");
  const org = useTranslations("Organizations");
  const ui = useTranslations();
  const [selection, setSelection] = useState<AppLocale | "">("");
  const focusNew = useRef<AppLocale | null>(null);
  const revealing = useRef(false);
  const picker = useRef<HTMLSelectElement>(null);
  const { original, variants = {} } = value;
  const available = LANGUAGE_OPTIONS.filter(({ code }) => code !== original && !variants[code]);
  const selected = available.find(({ code }) => code === selection)?.code;

  function update(code: AppLocale, text: NewsEdition) {
    onChange(editions(original, { ...variants, [code]: text }));
  }

  async function remove(code: AppLocale, label: string) {
    if (!await confirmDialog({
      message: t("removeEditionConfirm", { language: label }),
      confirmLabel: t("removeEdition", { language: label }),
      cancelLabel: ui("home.boardCancel"),
    })) return;
    const remaining = { ...variants };
    delete remaining[code];
    onChange(editions(original, remaining));
    picker.current?.focus();
  }

  // Also validate restored private drafts, where the browser has not seen a keystroke.
  function validate(node: HTMLInputElement | HTMLTextAreaElement | null) {
    if (node) node.setCustomValidity(node.value.trim().length < node.minLength || node.value.length > node.maxLength ? t("incompleteEdition") : "");
  }

  return <fieldset className="min-w-0 space-y-3 rounded-xl border border-border p-4 text-sm text-text-primary"
    onInvalidCapture={event => {
      const input = event.target as HTMLInputElement | HTMLTextAreaElement;
      const section = input.closest("details");
      if (!section || (section.open && !revealing.current)) return;
      // WebKit cannot focus fields inside a newly opened disclosure until layout.
      event.preventDefault();
      section.open = true;
      if (revealing.current) return;
      revealing.current = true;
      requestAnimationFrame(() => {
        revealing.current = false;
        if (input.isConnected && input.form?.querySelector("input:invalid, select:invalid, textarea:invalid") === input) {
          input.focus();
          input.reportValidity();
        }
      });
    }}>
    <legend className="max-w-full px-1 font-semibold">{t("editions")}</legend>
    <p className="text-sm leading-6 text-text-secondary">{t("editionsHelp")}</p>
    <label className="block min-w-0">{t("originalLanguage")}
      <select className={field} value={original ?? ""} onChange={event => {
        const code = LANGUAGE_OPTIONS.find(option => option.code === event.target.value)?.code;
        if (!code || !variants[code]) {
          onChange(editions(code, variants));
          if (code === selection) setSelection("");
        }
      }}>
        <option value="">{t("unspecifiedLanguage")}</option>
        {LANGUAGE_OPTIONS.filter(({ code }) => !variants[code]).map(({ code, label }) =>
          <option key={code} lang={code} value={code}>{label}</option>)}
      </select>
    </label>
    {LANGUAGE_OPTIONS.map(({ code, label }) => {
      const text = variants[code];
      if (!text) return null;
      return <details key={code} className="min-w-0 border-t border-border" ref={node => {
        if (node && focusNew.current === code) {
          focusNew.current = null;
          node.open = true;
          node.querySelector("input")?.focus();
        }
      }}>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold"><bdi lang={code}>{label}</bdi></summary>
        <fieldset className="min-w-0 space-y-3">
          <legend className="sr-only" lang={code}>{label}</legend>
          <label className="block">{org("title")} *
            <input className={field} lang={code} dir="auto" ref={validate} required minLength={2} maxLength={180}
              value={text.title} onChange={event => update(code, { ...text, title: event.target.value })} />
          </label>
          <label className="block">{org("summary")} *
            <textarea className={`${field} min-h-24`} lang={code} dir="auto" ref={validate} required minLength={1} maxLength={500}
              value={text.summary} onChange={event => update(code, { ...text, summary: event.target.value })} />
          </label>
          <label className="block">{org("description")} *
            <textarea className={`${field} min-h-40`} lang={code} dir="auto" ref={validate} required minLength={1} maxLength={12000}
              value={text.description} onChange={event => update(code, { ...text, description: event.target.value })} />
          </label>
          <button type="button" className="min-h-11 text-start text-text-secondary underline" onClick={() => void remove(code, label)}>
            {t("removeEdition", { language: label })}
          </button>
        </fieldset>
      </details>;
    })}
    <div className="flex min-w-0 flex-wrap items-end gap-3 border-t border-border pt-3">
      <label className="min-w-0 flex-[1_1_14rem]">{t("editionLanguage")}
        <select ref={picker} className={field} value={selected ?? ""} disabled={!available.length}
          onChange={event => setSelection(available.find(option => option.code === event.target.value)?.code ?? "")}>
          <option value="">{org("choose")}</option>
          {available.map(({ code, label }) => <option key={code} lang={code} value={code}>{label}</option>)}
        </select>
      </label>
      <button type="button" disabled={!selected} className="min-h-11 max-w-full rounded-xl border border-border px-3 py-2 font-semibold text-gold disabled:opacity-50" onClick={() => {
        if (!selected) return;
        focusNew.current = selected;
        update(selected, { title: "", summary: "", description: "" });
        setSelection("");
      }}>{t("addEdition")}</button>
    </div>
  </fieldset>;
}

export function NewsEditionReview({ value }: { value: NewsEditions }) {
  const t = useTranslations("PublisherNews");
  const original = LANGUAGE_OPTIONS.find(({ code }) => code === value.original);
  const languages = LANGUAGE_OPTIONS.filter(({ code }) => value.variants?.[code]);
  if (!original && !languages.length) return null;
  return <section className="mt-4 min-w-0 border-t border-border pt-3 text-sm">
    <h4 className="font-semibold text-text-primary">{t("editions")}</h4>
    {original && <p className="my-2 text-text-secondary">{t("originalLanguage")} · <bdi lang={original.code}>{original.label}</bdi></p>}
    {languages.map(({ code, label }) => {
      const text = value.variants![code]!;
      return <details key={code} className="border-b border-border">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-gold"><bdi lang={code}>{label}</bdi></summary>
        <div lang={code} dir="auto" className="space-y-3 whitespace-pre-wrap pb-4 leading-6 text-text-secondary [overflow-wrap:anywhere]">
          <h5 className="font-semibold text-text-primary">{text.title}</h5>
          <p>{text.summary}</p>
          <p>{text.description}</p>
        </div>
      </details>;
    })}
  </section>;
}
