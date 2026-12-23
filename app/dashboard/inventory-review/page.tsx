"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useAuth, useSession } from "@clerk/nextjs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Building2, Check, CircleCheck, EyeOff, MapPin, Package, Pencil, Search, Undo2 } from "lucide-react";
import ListingImage from "@/components/ListingImage";
import type { ReviewDetail, ReviewScope } from "@/lib/inventory-review";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";

const page = "/dashboard/inventory-review";
const endpoint = "/api/inventory-review";
const link = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 text-start text-sm font-semibold text-gold hover:underline";
const primary = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-center text-sm font-bold text-bg-primary disabled:opacity-60";
const batch = 24;

type Receipt = { confirmedAt: string; dueAt: string; removed: number };
type Result = { scopes: ReviewScope[] } | { review: ReviewDetail };

export default function InventoryReviewPage() {
  const { isLoaded, isSignedIn, userId, sessionId } = useAuth();
  const { session } = useSession();
  const active = isLoaded && isSignedIn && userId && sessionId && session?.status === "active"
    && session.id === sessionId && session.user.id === userId;
  const ui = useTranslations();
  const loading = <p role="status">{ui("common.loading")}</p>;
  return <div className="site-container min-h-screen min-w-0 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-20 text-text-primary [overflow-wrap:anywhere] sm:pt-24">
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={loading}>{active ? <ReviewRoute key={sessionId} account={userId}/> : loading}</Suspense>
    </div>
  </div>;
}

function ReviewRoute({ account }: { account: string }) {
  const params = useSearchParams();
  const t = useTranslations("InventoryReview"), ui = useTranslations();
  const [attempt, setAttempt] = useState(0);
  const query = new URLSearchParams();
  for (const field of ["company", "personal"]) {
    for (const value of params.getAll(field)) query.append(field, value);
  }
  const target = query.toString();
  return <>
    <Link href={target ? page : "/dashboard"} className={link}>
      <ArrowLeft size={16} className="shrink-0 rtl:rotate-180" aria-hidden/>
      {target ? t("overview") : ui("nav.personalArea")}
    </Link>
    <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{t("title")}</h1>
    <p className="mb-6 mt-2 text-sm leading-6 text-text-secondary sm:text-base">{t("intro")}</p>
    <ReviewData key={target + ":" + attempt} account={account} query={target} retry={() => setAttempt(n => n + 1)}/>
  </>;
}

function ReviewData({ account, query, retry }: { account: string; query: string; retry: () => void }) {
  const t = useTranslations("InventoryReview"), ui = useTranslations(), format = useFormatter();
  const [result, setResult] = useState<Result>();
  const [failure, setFailure] = useState<"error" | "conflict">();
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    fetch(query ? endpoint + "?" + query : endpoint, { cache: "no-store", signal, redirect: "error" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data?.account !== account) throw new Error();
        if (query) {
          const companyId = new URLSearchParams(query).get("company");
          if (data.review?.companyId !== companyId || !Array.isArray(data.review.items) ||
              data.review.count !== data.review.items.length || !data.review.version) throw new Error();
        } else if (!Array.isArray(data.scopes)) throw new Error();
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => { if (!controller.signal.aborted) setFailure("error"); });
    return () => controller.abort();
  }, [account, query]);

  if (failure) return <div role="alert" className="rounded-2xl border border-border bg-bg-secondary p-5">
    <p>{t(failure)}</p><button type="button" className={link} onClick={retry}>{t("retry")}</button>
  </div>;
  if (!result) return <p role="status">{ui("common.loading")}</p>;
  if ("review" in result) return <Checklist account={account} review={result.review} onError={setFailure}/>;
  if (!result.scopes.length) return <p role="status" className="text-text-secondary">{t("empty")}</p>;
  return <ul className="space-y-3">
    {result.scopes.map(scope => {
      const Icon = scope.companyId ? Building2 : Package;
      return <li key={scope.companyId ?? "personal"}>
        <Link href={page + (scope.companyId ? "?company=" + encodeURIComponent(scope.companyId) : "?personal=1")}
          className="group flex items-center gap-3 rounded-2xl border border-border bg-bg-secondary p-4 hover:border-gold sm:gap-5 sm:p-5">
          <Icon size={22} className="shrink-0 text-text-secondary" aria-hidden/>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span><strong className="block text-lg">{scope.companyId ? scope.name : ui("Fundus.personal")}</strong>
              <span className="text-sm text-text-secondary">{t("total", {count: format.number(scope.count)})}</span>
            </span>
            <ReviewDate scope={scope}/>
          </span>
          <ArrowRight size={18} className="shrink-0 text-gold rtl:rotate-180" aria-hidden/>
        </Link>
      </li>;
    })}
  </ul>;
}

function ReviewDate({ scope }: { scope: Pick<ReviewScope, "due" | "dueAt" | "confirmedAt"> }) {
  const t = useTranslations("InventoryReview"), format = useFormatter();
  const date = (value: string) => format.dateTime(new Date(value), {dateStyle: "medium"});
  return <span className="block text-sm leading-6 text-text-secondary">
    {scope.confirmedAt && <span className="block">{t("last", {date: date(scope.confirmedAt)})}</span>}
    {scope.due ? <strong className="text-gold">{t("due")}</strong> : t("next", {date: date(scope.dueAt)})}
  </span>;
}

function Checklist({ account, review, onError }: {
  account: string; review: ReviewDetail; onError: (error: "error" | "conflict") => void;
}) {
  const t = useTranslations("InventoryReview"), ui = useTranslations(), format = useFormatter();
  const taxonomy = useTranslations("MarketplaceCatalog"), locale = useLocale();
  const [term, setTerm] = useState("");
  const [limit, setLimit] = useState(batch);
  const [remove, setRemove] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const items = useMemo(() => review.items.map(item => ({...item, label: marketplaceCategoryLabel(item.category, taxonomy)})), [review.items, taxonomy]);
  const needle = term.trim().toLocaleLowerCase(locale);
  const matches = needle ? items.filter(item => (item.name + " " + item.label).toLocaleLowerCase(locale).includes(needle)) : items;
  const title = review.companyId ? review.name : ui("Fundus.personal");
  const company = review.company;
  const manager = review.companyId ? "/company-dashboard?company_id=" + encodeURIComponent(review.companyId) + "&tab=catalog" : "/dashboard/fundus";

  function toggle(id: string) {
    setRemove(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setSaveFailed(false);
    dialog.current?.close();
    try {
      const response = await fetch(endpoint, {
        method: "POST", cache: "no-store", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45_000)]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, companyId: review.companyId, version: review.version, remove: [...remove] }),
      });
      if (controller.signal.aborted) return;
      if (response.status === 409) return onError("conflict");
      if ([401, 403, 404].includes(response.status)) return onError("error");
      const result = await response.json();
      if (!response.ok || !result?.ok || !result.confirmedAt || !result.dueAt || result.removed !== remove.size) throw new Error();
      if (controller.signal.aborted) return;
      setReceipt(result);
      window.dispatchEvent(new CustomEvent("cg:inventory-reviewed"));
    } catch {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSaving(false);
        setSaveFailed(true);
      }
    }
  }

  if (receipt) return <section role="status" className="rounded-2xl border border-border bg-bg-secondary p-5 sm:p-6">
    <CircleCheck aria-hidden className="mb-3 text-gold" size={28}/>
    <h2 className="mb-1 text-xl font-bold">{t("success")}</h2>
    <p className="font-semibold">{title}</p>
    {receipt.removed > 0 && <p className="text-sm leading-6">{t("hidden", {count: format.number(receipt.removed)})}</p>}
    <ReviewDate scope={{...receipt, due: false}}/>
    <Link className={link} href={page}>{t("overview")}<ArrowRight className="shrink-0 rtl:rotate-180" size={16} aria-hidden/></Link>
  </section>;

  return <section className="min-w-0 space-y-4" aria-busy={saving}>
    <div className="rounded-2xl border border-border bg-bg-secondary p-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        <ReviewDate scope={review}/>
      </div>
      {company && <div className="mt-2 space-y-2 text-sm leading-6 text-text-secondary">
        <div className="flex flex-wrap gap-x-4">
          {company.city && <p className="inline-flex items-center gap-1.5"><MapPin aria-hidden size={15} className="shrink-0"/>{company.city}</p>}
          {company.website && <span dir="ltr">{company.website}</span>}
        </div>
        {company.description && <p className="max-w-prose whitespace-pre-line">{company.description}</p>}
      </div>}
      <div className="mt-1 flex flex-wrap gap-x-5">
        {review.companyId && <Link href={"/company-setup?company_id=" + encodeURIComponent(review.companyId)} className={link}>
          <Pencil size={15} aria-hidden className="shrink-0"/>{t("editCompany")}
        </Link>}
        <Link href={manager} className={link}>{review.companyId ? ui("CompanyCatalog.title") : t("manage")}</Link>
        {items.some(item => item.source === "listing") && <Link href="/dashboard?tab=listings" className={link}>{ui("nav.myOffers")}</Link>}
      </div>
    </div>

    <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-bg-primary py-3">
      <div className="min-w-0">
        <h3 className="font-semibold">{t("total", {count: format.number(items.length)})}</h3>
        <p role="status" className="text-sm text-text-secondary">{remove.size > 0 && t("selected", {count: format.number(remove.size)})}</p>
        {saveFailed && <p role="alert" className="text-sm">{t("error")}</p>}
      </div>
      <button type="button" disabled={saving} className={primary + " w-full sm:w-auto"}
        aria-haspopup={remove.size ? "dialog" : undefined} onClick={() => remove.size ? dialog.current?.showModal() : void save()}>
        {remove.size ? <EyeOff size={17} aria-hidden className="shrink-0"/> : <Check size={17} aria-hidden className="shrink-0"/>}
        {saving ? ui("Fundus.saving") : t(remove.size ? "apply" : "confirm")}
      </button>
    </div>

    {items.length > 0 && <p className="text-sm leading-6 text-text-secondary">{t("hint")}</p>}
    {items.length > 1 && <label className="relative block">
      <Search size={17} className="absolute start-3 top-3.5 text-text-muted" aria-hidden/>
      <input type="search" className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-secondary pe-3 ps-10 text-base sm:text-sm"
        disabled={saving} aria-label={t("search")} placeholder={t("search")} value={term}
        onChange={event => { setTerm(event.target.value); setLimit(batch); }}/>
    </label>}
    {items.length > 0 && !matches.length && <p className="text-text-secondary">{t("noMatches")}</p>}
    <ul className="divide-y divide-border">
      {matches.slice(0, limit).map(item => {
        const marked = remove.has(item.id);
        return <li key={item.id} className="flex min-w-0 flex-wrap items-center gap-2 py-3 sm:gap-4">
          <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
            {item.image ? <ListingImage src={item.image} alt="" width={56} height={56} loading="lazy"
              className="size-14 shrink-0 rounded-lg bg-bg-secondary object-contain"/>
              : <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-bg-secondary text-text-muted"><Package size={20} aria-hidden/></span>}
            <div className="min-w-0">
              <p className={marked ? "font-semibold text-text-secondary line-through" : "font-semibold"}>{item.name}</p>
              <p className="text-sm text-text-secondary">{item.label}</p>
            </div>
          </div>
          <button type="button" disabled={saving} onClick={() => toggle(item.id)}
            className={link + " ms-auto rounded-xl border border-border px-3 " + (marked ? "bg-bg-elevated" : "text-text-secondary")}>
            {marked ? <Undo2 size={16} className="shrink-0" aria-hidden/> : <EyeOff size={16} className="shrink-0" aria-hidden/>}
            {t(marked ? "keep" : "hide")}<span className="sr-only"> {item.name}</span>
          </button>
        </li>;
      })}
    </ul>
    {matches.length > limit && <button type="button" disabled={saving} className={link} onClick={() => setLimit(n => n + batch)}>{t("more")}</button>}

    <dialog ref={dialog} aria-labelledby="review-confirm" aria-describedby="review-hint"
      className="fixed inset-0 m-auto max-h-[80dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-bg-secondary p-5 text-text-primary backdrop:bg-black/60">
      <h2 id="review-confirm" className="text-lg font-bold">{t("question")}</h2>
      <p id="review-hint" className="mt-2 text-sm leading-6 text-text-secondary">{t("hint")}</p>
      <ul className="my-4 max-h-[25dvh] list-disc space-y-1 overflow-y-auto ps-5 text-sm">
        {items.filter(item => remove.has(item.id)).map(item => <li key={item.id}>{item.name}</li>)}
      </ul>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className={link} onClick={() => dialog.current?.close()}>{t("cancel")}</button>
        <button type="button" className={primary} disabled={saving} onClick={save}>{t("apply")}</button>
      </div>
    </dialog>
  </section>;
}
