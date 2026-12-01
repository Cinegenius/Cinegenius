"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { Languages, RotateCw } from "lucide-react";
import { createContentTranslationClient } from "@/lib/content-translation-client";
import { isAppLocale } from "@/lib/i18n/locales";
import type { ContentReference, ContentTranslation } from "@/lib/content-translation";

type Client = ReturnType<typeof createContentTranslationClient>;
type TranslationContext = {client: Client | null; original: boolean; setOriginal: (value: boolean) => void; enabled: boolean};
export type ContentTranslationObservation = ContentReference & {field: string; instance: object};
const Context = createContext<TranslationContext>({client: null, original: false, setOriginal: () => {}, enabled: false});
const noSubscribe = () => () => {};
const noSnapshot = () => undefined;

const originalContent: TranslationContext = {client: null, original: true, setOriginal: () => {}, enabled: false};
/** A local product boundary, without changing the user's site-wide preference. */
export function OriginalContent({children}: {children: ReactNode}) {
  return <Context.Provider value={originalContent}>{children}</Context.Provider>;
}

export function ContentTranslationProvider({children, enabled, initialOriginal, initialUserId}: {children: ReactNode; enabled: boolean; initialOriginal: boolean; initialUserId: string | null}) {
  const locale = useLocale();
  const pathname = usePathname();
  const {userId, isLoaded} = useAuth();
  const account = isLoaded ? userId ?? null : initialUserId;
  const [original, setOriginalValue] = useState(initialOriginal);
  // Replacing only the service, not the component subtree, keeps editors/uploads mounted.
  const scope = useMemo(() => ({enabled, original, locale, account, pathname}), [enabled, original, locale, account, pathname]);
  // Construction is inert: only committed subscribers can start a request.
  const client = useMemo(() => scope.enabled && !scope.original && isAppLocale(scope.locale)
    ? createContentTranslationClient(scope.locale) : null, [scope]);
  const lifetimes = useRef(new Map<Client, object>());
  useEffect(() => {
    if (!client) return;
    const leases = lifetimes.current;
    const token = {};
    leases.set(client, token);
    const refresh = () => client.refresh();
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refresh); window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", visible);
      // Strict Mode reattaches the same service in this commit. A real scope
      // change already displays the new client; dispose the old one afterward.
      queueMicrotask(() => {
        if (leases.get(client) === token) { client.dispose(); leases.delete(client); }
      });
    };
  }, [client]);
  const setOriginal = useCallback((value: boolean) => {
    document.cookie = `cg_content_original=${value ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    setOriginalValue(value);
  }, []);
  const context = useMemo(() => ({client, original, setOriginal, enabled}), [client, original, setOriginal, enabled]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}

/** The source value binds display updates to the currently rendered revision. */
export function useTranslatedContent({kind, id, field, source, active = true}: ContentReference & {field: string; source: string | null | undefined; active?: boolean}) {
  const {client} = useContext(Context);
  const subscribe = useCallback((listener: () => void) => active && client && source ? client.subscribe({kind, id}, listener) : noSubscribe(), [client, active, source, kind, id]);
  const snapshot = useCallback(() => active && client ? client.get({kind, id}) : undefined, [client, active, kind, id]);
  const result = useSyncExternalStore(subscribe, snapshot, noSnapshot);
  const text = result?.status === "translated" && result.originals[field] === source && typeof result.fields[field] === "string" ? result.fields[field] : source;
  return {text, translated: text !== source, locale: result?.locale, status: result?.status};
}

/** Explicit public display fields only. Never wrap editors, private messages or legal documents. */
export function TranslatedText({kind, id, field, children, className, onStatusChange}: ContentReference & {field: string; children: string | null | undefined; className?: string; onStatusChange?: (reference: ContentTranslationObservation, status: ContentTranslation["status"] | undefined) => void}) {
  const {client} = useContext(Context);
  const t = useTranslations("contentTranslation");
  const element = useRef<HTMLSpanElement>(null);
  const instance = useRef<object>({});
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!client || !element.current) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    // A viewed field stays subscribed for this page/account/language. Scrolling
    // away must not restore its original or request the same article again.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, {rootMargin: "100px"});
    observer.observe(element.current); return () => observer.disconnect();
  }, [client]);
  const result = useTranslatedContent({kind, id, field, source: children, active: visible});
  useEffect(() => {
    if (!onStatusChange) return;
    const reference = {kind, id, field, instance: instance.current};
    onStatusChange(reference, result.status);
    return () => onStatusChange(reference, undefined);
  }, [onStatusChange, kind, id, field, result.status]);
  return <span ref={element} className={className} data-content-kind={kind} data-content-field={field}
    data-machine-translated={result.translated ? "true" : undefined} lang={result.translated ? result.locale : undefined} title={result.translated ? t("machineLabel") : undefined}>
    {result.text}
  </span>;
}

/** Compact native control using the same preference and only already-visible translation errors. */
export function ContentTranslationActions({unavailable = false, className}: {unavailable?: boolean; className?: string}) {
  const {enabled, original, setOriginal, client} = useContext(Context);
  const t = useTranslations("contentTranslation"), common = useTranslations("common");
  if (!enabled) return null;
  return <div className={className} data-content-translation-actions>
    <button type="button" aria-label={t(original ? "showTranslated" : "showOriginal")} aria-pressed={original}
      title={t(original ? "originalMode" : "notice")} onClick={() => setOriginal(!original)}><Languages size={18} aria-hidden="true" /></button>
    {!original && client && unavailable && <>
      <span className="sr-only" role="alert">{common("translationUnavailable")}</span>
      <button type="button" aria-label={t("retry")} title={t("retry")} onClick={() => client?.refresh()}><RotateCw size={18} aria-hidden="true" /></button>
    </>}
  </div>;
}

/** Shared website/app preference. Functional cookie only; never a new translation system. */
export function ContentTranslationChoice() {
  const {enabled, original, setOriginal} = useContext(Context);
  const t = useTranslations("contentTranslation");
  if (!enabled) return null;
  return <div className="border-t border-border px-3 py-2 text-left">
    <label className="flex min-h-11 items-center gap-3 text-xs text-text-secondary cursor-pointer">
      <input type="checkbox" checked={!original} onChange={event => setOriginal(!event.target.checked)} className="h-4 w-4 shrink-0 accent-gold" />
      <span className="min-w-0 break-words">{t("automatic")}</span>
    </label>
    <p className="text-xs leading-relaxed text-text-muted break-words">{t("explanation")}</p>
  </div>;
}

export function ContentTranslationNotice({ hideAutomaticNotice = false, hideStatusText = false }: { hideAutomaticNotice?: boolean; hideStatusText?: boolean } = {}) {
  const {enabled, original, setOriginal, client} = useContext(Context);
  const t = useTranslations("contentTranslation");
  const native = useNativeAppAppearance();
  if (!enabled) return null;
  if (native) return <div className="content-translation-notice native-translation-notice">
    {!hideStatusText && (!hideAutomaticNotice || original) && <span>{t(original ? "originalMode" : "notice")}</span>}
    <button type="button" aria-label={t(original ? "showTranslated" : "showOriginal")} title={t(original ? "showTranslated" : "showOriginal")} aria-pressed={original} onClick={() => setOriginal(!original)}><Languages size={18} aria-hidden="true" /></button>
    {!original && <button type="button" aria-label={t("retry")} title={t("retry")} onClick={() => client?.refresh()}><RotateCw size={18} aria-hidden="true" /></button>}
  </div>;
  return <div className="content-translation-notice flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
    <span className="min-w-0 break-words">{t(original ? "originalMode" : "notice")}</span>
    <button type="button" className="min-h-11 underline underline-offset-4 text-text-secondary" onClick={() => setOriginal(!original)}>{t(original ? "showTranslated" : "showOriginal")}</button>
    {!original && <button type="button" className="min-h-11 underline underline-offset-4 text-text-secondary" onClick={() => client?.refresh()}>{t("retry")}</button>}
  </div>;
}
