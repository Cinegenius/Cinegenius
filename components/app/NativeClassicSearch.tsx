"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAuth, useSession } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUp, Loader2 } from "lucide-react";
import DirectoryPage from "@/components/DirectoryPage";
import SmartSearchExplorer, { type SmartSearchControls } from "@/components/SmartSearchExplorer";
import SmartSearchWishes from "@/components/SmartSearchWishes";
import { decodeSearchPlan, unifiedSearchHref, type SearchPlan, type SearchGroup, type SearchWish } from "@/lib/unified-search";
import { classicSearchFailure, readClassicGroups, readClassicResolution } from "@/lib/classic-search-client";
import type { ClassicSearchRequest } from "@/lib/classic-search-resolver";
import { emptyDiscoveryFilters } from "@/lib/smart-discovery";
import { NATIVE_SMART_PRIMARY, nativeSmartBrowseFilters } from "@/lib/native-smart-controls";
import { nativeViewScroll, viewRecord } from "@/lib/navigation-context";
import { useViewState } from "@/lib/use-view-state";
import { useFormRouter } from "@/lib/use-form-router";

type Selection = "choose_terms" | "choose_place" | "choose_scope";
type Result = { scope: string; plan: SearchPlan; groups: SearchGroup[]; mapGroups?: SearchGroup[]; browseKey: string };
const field = "min-h-11 min-w-0 w-full rounded-lg border border-border bg-bg-elevated px-3 text-base text-text-primary";
const subscribeHistoryHeight = (notify: () => void) => {
  window.addEventListener("popstate", notify); window.addEventListener("resize", notify);
  return () => { window.removeEventListener("popstate", notify); window.removeEventListener("resize", notify); };
};
const noHistoryHeight = () => 0;
const supported = (plan: SearchPlan) => plan.searches.every(wish => wish.area === "all" || NATIVE_SMART_PRIMARY.some(area => area === wish.area));

/** Existing Clerk session binding, not a new native credential or permission. */
export default function NativeClassicSearch({ onUnavailable }: {onUnavailable: () => void}) {
  const auth = useAuth(), { session, isLoaded } = useSession(), t = useTranslations("UnifiedSearch");
  const verified = auth.isLoaded && isLoaded && auth.isSignedIn && !!auth.userId && !!auth.sessionId
    && session?.status === "active" && session.id === auth.sessionId && session.user.id === auth.userId;
  if (!verified) return <p role="status" className="site-container py-6">{isLoaded && auth.isLoaded ? t("signInRequired") : t("loading")}</p>;
  return <AccountSearch key={`${auth.userId}:${auth.sessionId}`} accountId={auth.userId!} sessionId={auth.sessionId!} onUnavailable={onUnavailable} />;
}

function AccountSearch({ accountId, sessionId, onUnavailable }: {accountId: string; sessionId: string; onUnavailable: () => void}) {
  const t = useTranslations("UnifiedSearch"), locale = useLocale(), router = useFormRouter(), params = useSearchParams();
  const encoded = params.get("plan"), query = params.get("q") ?? "";
  const source = JSON.stringify([encoded, query]);
  const scope = JSON.stringify([source, accountId, sessionId, locale]);
  const decoded = useMemo(() => decodeSearchPlan(encoded), [encoded]);
  const [draft, setDraft] = useViewState("native.smart.query", {source, text: query});
  const input = draft.source === source ? draft.text : query;
  const [controls, setControls] = useViewState<SmartSearchControls>("smart.controls", {scope: "", filters: emptyDiscoveryFilters(), mapOpen: false, view: "grid", limits: {}});
  const [choice, setChoice] = useViewState<{source: string; terms: string; area: SearchWish["area"] | ""}>("native.smart.choice", {source, terms: "", area: ""});
  const terms = choice.source === source ? choice.terms : "", area = choice.source === source ? choice.area : "";
  const [explicit, setExplicit] = useViewState<{source: string; input: ClassicSearchRequest} | null>("native.smart.explicit", null);
  const [selection, setSelection] = useState<{scope: string; reason: Selection} | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [failure, setFailure] = useState<{scope: string; code: string} | null>(null);
  const [busy, setBusy] = useState("");
  const [retry, setRetry] = useState(0);
  const active = useRef<AbortController | null>(null), generation = useRef(0);
  const live = useRef(scope), saved = useRef(controls), deny = useRef(onUnavailable);
  const paused = useRef(false), editing = useRef(false);
  useLayoutEffect(() => { editing.current = false; }, [source]);
  const resultFrame = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<{scope: string; value: number} | null>(null);
  const readHistoryHeight = useCallback(() => {
    const y = nativeViewScroll(viewRecord(window.history.state, "/search", accountId), sessionId) ?? 0;
    return y > 0 ? Math.min(100_000, y + window.innerHeight) : 0;
  }, [accountId, sessionId]);
  const restoredHeight = useSyncExternalStore(subscribeHistoryHeight, readHistoryHeight, noHistoryHeight);
  useLayoutEffect(() => { live.current = scope; saved.current = controls; deny.current = onUnavailable; }, [scope, controls, onUnavailable]);
  const cancel = useCallback(() => { generation.current++; active.current?.abort(); active.current = null; }, []);
  useEffect(() => () => { live.current = ""; cancel(); }, [cancel]);
  useEffect(() => {
    const suspend = () => {
      const frame = resultFrame.current;
      if (frame?.isConnected) setHeight({scope: live.current, value: Math.min(100_000, Math.ceil(frame.getBoundingClientRect().height))});
      paused.current = true; cancel(); setResult(null); setBusy("");
    };
    const resume = () => { if (paused.current && document.visibilityState !== "hidden") { paused.current = false; setRetry(value => value + 1); } };
    const visibility = () => document.visibilityState === "hidden" ? suspend() : resume();
    window.addEventListener("pagehide", suspend); window.addEventListener("blur", suspend);
    window.addEventListener("pageshow", resume); window.addEventListener("focus", resume); window.addEventListener("cinegenius:app-resume", resume);
    document.addEventListener("visibilitychange", visibility); window.addEventListener("cinegenius:native-workspace-presented", suspend);
    return () => {
      window.removeEventListener("pagehide", suspend); window.removeEventListener("blur", suspend);
      window.removeEventListener("pageshow", resume); window.removeEventListener("focus", resume); window.removeEventListener("cinegenius:app-resume", resume);
      document.removeEventListener("visibilitychange", visibility); window.removeEventListener("cinegenius:native-workspace-presented", suspend);
    };
  }, [cancel]);

  useEffect(() => {
    const controller = new AbortController(), revision = ++generation.current;
    active.current = controller;
    const current = () => !controller.signal.aborted && live.current === scope && generation.current === revision && !paused.current;
    const timer = setTimeout(async () => {
      if (!current() || editing.current) return;
      setResult(null); setSelection(null); setFailure(null); setBusy(scope);
      const post = async (url: string, body: unknown) => {
        const response = await fetch(url, {method: "POST", credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(35_000)])});
        // Proxy errors may be non-JSON; HTTP status is authoritative.
        if (!response.ok) throw new Error(classicSearchFailure(response.status));
        return response.json();
      };
      try {
        let plan = explicit?.source === source ? null : decoded;
        if (encoded && !decoded) throw new Error("invalid");
        if (!plan) {
          const request: ClassicSearchRequest = explicit?.source === source ? explicit.input : {version: 1, mode: "catalogue", text: query.trim()};
          if (!request.text || request.text.length > (request.mode === "terms" ? 120 : 500)) throw new Error("invalid");
          const raw = await post("/api/search/resolve", request);
          if (!current()) return;
          const resolution = readClassicResolution(raw, accountId, locale, request);
          if (!resolution) throw new Error("unavailable");
          if (resolution.status === "needs_selection") { setSelection({scope, reason: resolution.reason}); return; }
          plan = resolution.plan;
        }
        if (!supported(plan)) { setSelection({scope, reason: "choose_scope"}); return; }
        const existing = saved.current, planScope = JSON.stringify(plan);
        // Keep deliberate browse choices. Limits and a viewport belong to one plan.
        const next = existing.scope === planScope ? existing : {...existing, scope: planScope, filters: {...existing.filters, bounds: null}, limits: {}};
        const browse = nativeSmartBrowseFilters({...next.filters.browse, version: 1, departments: next.filters.browse?.departments ?? next.filters.departments, marketplace: next.filters.browse?.marketplace ?? next.filters.marketplace});
        const data = await post("/api/search/unified", {plan, ...(plan.version === 2 ? {view: "combined"} : {}), browseFilters: browse});
        if (!current()) return;
        const rows = readClassicGroups(data);
        if (!rows) throw new Error("unavailable");
        setControls(next);
        setResult({scope, plan, ...rows, browseKey: JSON.stringify(browse)});
      } catch (error) {
        if (!current()) return;
        const code = error instanceof Error ? error.message : "unavailable";
        setFailure({scope, code});
        if (explicit?.source === source) setSelection({scope, reason: "choose_terms"});
        if (code === "unauthorized") deny.current();
      } finally { if (current()) { setBusy(""); active.current = null; } }
    }, 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [scope, source, encoded, query, decoded, accountId, locale, retry, explicit, setControls]);

  const shown = result?.scope === scope ? result : null;
  const error = failure?.scope === scope ? failure.code : "";
  const reason = selection?.scope === scope ? selection.reason : null;
  const edit = (text: string) => { editing.current = true; cancel(); setBusy(""); setFailure(null); setSelection(null); setDraft({source, text}); };
  const submit = () => {
    if (!input.trim()) return;
    editing.current = false; cancel();
    if (!encoded && input.trim() === query) { setExplicit(null); setRetry(value => value + 1); }
    else router.push(`/search?${new URLSearchParams({smart: "1", q: input.trim()})}`, {scroll: false});
  };
  const changePlan = (plan: SearchPlan) => {
    cancel();
    // This structured edit changes only the selected wish. Other wishes survive.
    setControls(previous => ({...previous, scope: JSON.stringify(plan), filters: {...previous.filters, bounds: null}, limits: {}}));
    router.replace(`${unifiedSearchHref(plan)}&${new URLSearchParams({q: query})}`, {scroll: false});
  };
  return <DirectoryPage area="crew"><main className="smart-search-page min-h-screen pt-16 pb-28 xl:pb-12" data-native-classic-smart="v1" style={{overflowAnchor: "none"}} data-native-route-ready={shown || reason || error ? "v1" : undefined}>
    <div className="site-container py-4 sm:py-5">
      <div className="flex items-center justify-between gap-3"><h1 className="font-serif text-3xl text-text-primary sm:text-4xl">{t("tab")}</h1>
        {(shown?.plan || decoded) && <SmartSearchWishes key={source} plan={shown?.plan || decoded!} onUnauthorized={onUnavailable} compact classic={{onPlanChange: changePlan}} />}
      </div>
      <form className="smart-search-input mt-4 flex min-h-[52px] items-center gap-2 rounded-xl border p-1" onSubmit={event => {event.preventDefault(); submit();}}>
        <input aria-label={t("title")} value={input} maxLength={500} placeholder={t("classic.placeholder")} onChange={event => edit(event.target.value)} className="min-h-11 min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-text-primary focus:outline-none" />
        <button type="submit" aria-label={t("submit")} disabled={!input.trim()} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-gold px-3 text-bg-primary disabled:opacity-50"><ArrowUp size={20} aria-hidden="true" /></button>
      </form>
      {busy === scope && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-text-secondary"><Loader2 size={18} className="animate-spin text-gold" aria-hidden="true" />{t("loading")}</p>}
      {reason && <form className="mt-3 space-y-3 rounded-xl border border-border bg-bg-secondary/70 p-3" data-native-classic-selection={reason} onSubmit={event => {
        event.preventDefault(); if (!area || !terms.trim()) return; cancel(); setExplicit({source, input: {version: 1, mode: "terms", text: terms.trim(), area}});
      }}><p role="status" className="text-sm text-text-secondary">{t(`classic.${reason}`)}</p>
        <label className="block text-sm">{t("editQuery")}<input className={field} value={terms} maxLength={120} onChange={event => { cancel(); setBusy(""); setFailure(null); setChoice({source, terms: event.target.value, area}); }} /></label>
        <label className="block text-sm">{t("editArea")}<select className={field} value={area} onChange={event => { cancel(); setBusy(""); setFailure(null); setChoice({source, terms, area: event.target.value as SearchWish["area"]}); }}>
          <option value="" disabled>{t("editArea")}</option><option value="all">{t("allAreas")}</option>{NATIVE_SMART_PRIMARY.map(value => <option key={value} value={value}>{t(`areas.${value}`)}</option>)}
        </select></label>
        <p className="text-xs text-text-muted">{t("classic.limits")}</p>
        <button type="submit" disabled={!area || !terms.trim()} className="min-h-11 rounded-lg border border-border px-4 text-sm text-gold disabled:opacity-50">{t("submit")}</button>
      </form>}

    </div>
    <div ref={resultFrame} className="site-container pb-5" style={!shown ? {minHeight: Math.max(restoredHeight, height?.scope === scope ? height.value : 0)} : undefined}>
      {error && <div role="alert" className="sticky z-10 rounded-xl border border-border bg-bg-secondary/95 p-3 text-sm text-text-secondary" style={{top: "var(--cg-app-content-controls-top, 96px)"}}><p>{error === "invalid" ? t("editInvalid") : error === "rate_limited" ? t("classic.rateLimited") : t("error")}</p><button type="button" className="min-h-11 text-gold" onClick={() => setRetry(value => value + 1)}>{t("retry")}</button></div>}
      {shown && <SmartSearchExplorer key={`${scope}:${retry}:${JSON.stringify(shown.plan)}`} plan={shown.plan} initialGroups={shown.groups} initialMapGroups={shown.mapGroups} initialBrowseKey={shown.browseKey} onUnavailable={onUnavailable} stored={controls} setStored={setControls} />}
    </div>
  </main></DirectoryPage>;
}
