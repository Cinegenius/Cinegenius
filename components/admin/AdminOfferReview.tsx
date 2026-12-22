"use client";

import { useRef, useState, useEffect } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Building2, Check, ChevronLeft, ChevronRight, CircleAlert, ImageOff, List, Loader2, SkipForward } from "lucide-react";
import MediaImage from "@/components/MediaImage";
import { formatOfferAmount, storedCurrency } from "@/lib/currency";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import { queueDecision, savedDecision, type PendingRow, type QueueAction, type QueueKind } from "@/lib/admin-queue-decision";
import { useUnsavedForm } from "@/lib/use-form-draft";
import { uiErrorMessage } from "@/lib/ui-error-message";
import AdminReviewLink from "./AdminReviewLink";

type Props = {
  kind: QueueKind;
  rows: PendingRow[];
  page: number;
  pageSize: number;
  total: number;
  focus: string;
  company: string;
  onFocusRow: (id: string) => void;
  onNextPage: () => void;
  onCompany: (id: string) => void;
  onSaved: (id: string, message: string) => void;
  locked: boolean;
  filling: boolean;
  onLock: (locked: boolean) => void;
  onReload: () => void;
};
const button = "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-secondary hover:border-gold hover:text-gold disabled:pointer-events-none disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-bg-primary disabled:cursor-not-allowed disabled:opacity-50";

function Photo({ src, alt, small = false }: { src?: string; alt: string; small?: boolean }) {
  const t = useTranslations("AdminReview");
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-xs text-text-muted">
    <ImageOff size={small ? 17 : 25} aria-hidden />
    <span className={small ? "sr-only" : ""}>{t(failed ? "mediaError" : "noPhotos")}</span>
  </span>;
  return <MediaImage src={src} alt={alt} fill mediaSize="thumbnail" className="object-contain" onError={() => setFailed(true)} />;
}

function Gallery({ row }: { row: PendingRow }) {
  const t = useTranslations("AdminReview.quick");
  const [index, setIndex] = useState(0);
  const { images } = row.offer;
  const count = images.length;
  return <div className="min-w-0">
    <div className="relative h-44 overflow-hidden rounded-xl bg-bg-primary sm:h-52">
      <Photo key={images[index]} src={images[index]} alt={row.title} />
    </div>
    {count > 1 && <div className="mt-1 flex items-center justify-between">
      <button type="button" className={button} aria-label={t("previousPhoto")} onClick={() => setIndex((index + count - 1) % count)}><ChevronLeft className="rtl:rotate-180" size={17} /></button>
      <span className="px-1 text-center text-xs text-text-secondary" aria-live="polite">{t("photo", { current: index + 1, total: count })}</span>
      <button type="button" className={button} aria-label={t("nextPhoto")} onClick={() => setIndex((index + 1) % count)}><ChevronRight className="rtl:rotate-180" size={17} /></button>
    </div>}
  </div>;
}

function OfferInfo({ row }: { row: PendingRow }) {
  const t = useTranslations("AdminReview");
  const market = useTranslations("MarketplaceOffer");
  const common = useTranslations("common");
  const taxonomy = useTranslations("MarketplaceCatalog");
  const format = useFormatter();
  const o = row.offer;
  const locale = useLocale();
  const price = (value: number) => formatOfferAmount(value, storedCurrency(o.currency), locale);
  const unit = o.unit && ["day", "hour", "week", "month", "project"].includes(o.unit) ? market(o.unit) : null;
  return <div className="min-w-0 space-y-2 text-sm text-text-secondary [overflow-wrap:anywhere]">
    <h3 className="text-xl font-semibold leading-tight text-text-primary" aria-live="polite">{row.title || t("untitled")}</h3>
    <p className="text-xs text-text-muted">{[o.reference, o.category && marketplaceCategoryLabel(o.category, taxonomy)].filter(Boolean).join(" · ")}</p>
    <div className="flex flex-wrap gap-x-4 gap-y-1 font-medium text-text-primary">
      {o.priceDay !== null && <span>{price(o.priceDay)}{unit && " / " + unit}</span>}
      {o.salePrice !== null && <span>{market("sale")} · {price(o.salePrice)}</span>}
      {o.quantity !== null && <span>{t("quick.quantity")} {format.number(o.quantity)}</span>}
      {o.available === false && <span className="text-gold">{common("unavailable")}</span>}
    </div>
    {o.description && <p className="max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">{o.description}</p>}
    {o.issues.length > 0 && <p className="text-xs leading-5 text-gold">{o.issues.map(issue => t("issues." + issue)).join(" · ")}</p>}
    {o.blockingIssues.length > 0 && <p role="alert" className="text-sm text-crimson-light">{o.blockingIssues.map(issue => t("issues." + issue)).join(" · ")}</p>}
  </div>;
}

function Decision({ row, kind, onSaved, onLock, onReload }: Pick<Props, "kind" | "onSaved" | "onLock" | "onReload"> & { row: PendingRow }) {
  const t = useTranslations("AdminReview");
  const m = useTranslations("OfferModeration");
  const [action, setAction] = useState<QueueAction>("approve");
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const changing = action !== "approve";
  useUnsavedForm(saving || Boolean(reason));
  const decision = queueDecision(row, action, reason, acknowledged);

  function choose(next: QueueAction) {
    setAction(next);
    setReason("");
    setAcknowledged(false);
    onLock(next !== "approve");
  }
  async function decide() {
    if (lock.current || !decision || error) return;
    lock.current = true;
    setSaving(true);
    onLock(true);
    try {
      const response = await fetch(`/api/admin/reviews/${kind}/${encodeURIComponent(row.id)}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(decision),
      });
      const result = await response.json();
      if (!mounted.current) return;
      if (!response.ok || !savedDecision(action, result)) throw new Error(result?.error || t("saveError"));
      const notes = [t("quick.saved", { title: row.title || t("untitled") })];
      if (Array.isArray(result.warnings)) {
        const warnings = result.warnings.filter((k: unknown) => typeof k === "string" && t.has("issues." + k));
        if (warnings.length) notes.push(t("approvedWithWarnings", { details: warnings.map((k: string) => t("issues." + k)).join(" · ") }));
      }
      if (result.cacheRefreshed === false) notes.push(t("cacheWarning"));
      onSaved(row.id, notes.join(" "));
    } catch (cause) {
      if (!mounted.current) return;
      // Even a lost acknowledgement can follow a successful write. Refresh before another decision.
      setError(uiErrorMessage(cause, t("saveError")));
      setAcknowledged(false);
      setSaving(false);
      onLock(false);
    }
  }
  if (error) return <div role="alert" className="space-y-2">
    <p className="text-sm text-crimson-light">{error}</p>
    {reason && <p className="whitespace-pre-wrap break-words text-sm text-text-muted">{reason}</p>}
    <button type="button" className={button} onClick={onReload}>{t("reload")}</button>
  </div>;
  return <div className="space-y-3">
    {changing && <label className="block text-sm text-text-secondary">
      <span className="mb-2 block font-medium text-text-primary">{m(action === "reject" ? "reject" : "requestChanges")}</span>
      {t("reason")}
      <textarea rows={3} value={reason} disabled={saving} maxLength={500} onChange={event => setReason(event.target.value)}
        className="mt-1 block w-full rounded-lg border border-border bg-bg-primary p-3 text-text-primary" />
    </label>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex min-h-11 min-w-0 flex-1 basis-56 cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" disabled={saving || (!changing && !row.offer.canPublish)} checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-gold" />
        <span className="font-medium text-text-primary">{t("quick.confirmation")}
          <span className="mt-1 block text-xs font-normal leading-relaxed text-text-secondary">{changing ? t("acknowledge") : t("quick.publishHint")}</span>
        </span>
      </label>
      <button type="button" disabled={!decision || saving} className={primary + " w-full sm:w-auto"} onClick={() => void decide()}>
        {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
        {saving ? t("saving") : changing ? t("quick.send") : t("quick.approveNext")}
      </button>
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary">
      {changing ? <button type="button" disabled={saving} className={button} onClick={() => choose("approve")}>{t("quick.cancel")}</button> : <>
        <button type="button" disabled={saving} className="min-h-11 text-start hover:text-gold" onClick={() => choose("changes_requested")}>{m("requestChanges")}</button>
        <button type="button" disabled={saving} className="min-h-11 hover:text-crimson-light" onClick={() => choose("reject")}>{m("reject")}</button>
      </>}
      {!saving && !changing && <span className="ms-auto"><AdminReviewLink kind={kind} id={row.id} /></span>}
    </div>
  </div>;
}

export default function AdminOfferReview(props: Props) {
  const { rows, focus, company, onCompany, onFocusRow, onNextPage, total, page, pageSize } = props;
  const t = useTranslations("AdminReview");
  const [showList, setShowList] = useState(false);
  const index = Math.max(0, rows.findIndex(row => row.id === focus));
  const active = rows[index];
  const o = active.offer;
  const locked = props.locked;
  const rail = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLElement>(null);

  useEffect(() => {
    const list = rail.current, current = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !current) return;
    const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset + current.offsetHeight > list.clientHeight) list.scrollTop += offset;
  }, [active.id, showList]);

  function select(id: string) {
    if (locked) return;
    onFocusRow(id);
    setShowList(false);
    if (showList) requestAnimationFrame(() => preview.current?.scrollIntoView({ block: "start" }));
  }
  function advance() {
    if (rows[index + 1]) select(rows[index + 1].id);
    else if (total > rows.length) onNextPage();
    else select(rows[0].id);
  }
  return <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.6fr)]">
    <div ref={rail} className={`${showList ? "" : "hidden"} max-h-[65vh] min-w-0 overflow-y-auto rounded-xl border border-border bg-bg-secondary lg:block`}>
      {rows.map(row => <button type="button" key={row.id} data-review-id={row.id} disabled={locked}
        aria-current={row.id === active.id} tabIndex={row.id === active.id ? 0 : -1} onClick={() => select(row.id)}
        onKeyDown={event => {
          if (locked || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
          const next = event.key === "ArrowDown" ? index + 1 : event.key === "ArrowUp" ? index - 1
            : event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : null;
          if (next === null) return;
          event.preventDefault();
          if (!rows[next]) return;
          onFocusRow(rows[next].id);
          rail.current?.querySelectorAll<HTMLButtonElement>("[data-review-id]")[next]?.focus({ preventScroll: true });
        }}
        className="flex min-h-20 w-full items-center gap-3 border-b border-border px-3 py-2.5 text-start last:border-0 hover:bg-bg-tertiary aria-[current=true]:bg-gold/10 aria-[current=true]:shadow-[inset_3px_0_0_var(--color-gold)] disabled:opacity-70">
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-bg-primary"><Photo key={row.offer.images[0]} small src={row.offer.images[0]} alt="" /></span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-sm font-semibold text-text-primary">{row.title || t("untitled")}</span>
          <span className="mt-1 block truncate text-xs text-text-muted">{[row.offer.provider, row.offer.reference].filter(Boolean).join(" · ")}</span>
        </span>
        {(!row.offer.canPublish || row.offer.issues.length > 0 || row.offer.available === false) && <CircleAlert size={16} className="shrink-0 text-gold" aria-label={t("missing")} />}
      </button>)}
    </div>
    <article ref={preview} data-review-preview={active.id} className={`${showList ? "hidden" : ""} min-w-0 scroll-mt-24 space-y-4 rounded-xl border border-border bg-bg-secondary p-4 lg:block sm:p-5`}>
      <header className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button + " lg:hidden"} disabled={locked} onClick={() => setShowList(true)}><List size={16} />{t("quick.openQueue")}</button>
          <span>{t("quick.position", { current: (page - 1) * pageSize + index + 1, total })}</span>
        </div>
        <button type="button" className={button} disabled={locked || total < 2} onClick={advance}>{t("quick.skip")}<SkipForward size={16} className="rtl:rotate-180" /></button>
      </header>
      {o.companyId && o.provider && !company ? <button type="button" disabled={locked} onClick={() => onCompany(o.companyId!)}
        title={t("quick.filterCompany", { company: o.provider })} aria-label={t("quick.filterCompany", { company: o.provider })}
        className="inline-flex min-h-11 max-w-full items-center gap-2 text-start text-sm font-semibold text-gold hover:underline [overflow-wrap:anywhere]">
        <Building2 size={16} className="shrink-0" />{o.provider}
      </button> : <p className="text-sm font-medium text-text-secondary [overflow-wrap:anywhere]">{o.provider || t("unassigned")}</p>}
      <div key={active.id + o.revision} className="grid min-w-0 items-start gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Gallery row={active} />
        <OfferInfo row={active} />
      </div>
      <fieldset disabled={props.filling} className="min-w-0 border-t border-border pt-4">
        <Decision key={active.id + o.revision} kind={props.kind} row={active} onReload={props.onReload}
          onLock={props.onLock} onSaved={props.onSaved} />
      </fieldset>
    </article>
  </div>;
}
