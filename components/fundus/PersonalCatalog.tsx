"use client";

import styles from "@/components/OfferDetail.module.css";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check, ChevronUp, Expand, Link2, MessageSquare, Package, Pencil, Plus, Search } from "lucide-react";
import ListingImage from "@/components/ListingImage";
import { getAuthSwitchDestination } from "@/lib/auth-redirect";
import { FUNDUS_KINDS, type FundusKind, type FundusSpec, type PublicFundusItem } from "@/lib/fundus";
import { listingDetailPath } from "@/lib/listing-routes";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import { useViewState } from "@/lib/use-view-state";
import { fundusFilterChoices, sections } from "./FundusSections";

const Lightbox = dynamic(() => import("@/components/Lightbox"), { ssr: false });
const MessageComposer = dynamic(() => import("@/components/messaging/MessageComposer"));

type Props = {
  items: PublicFundusItem[] | null;
  ownerId: string;
  slug: string;
  viewerId: string | null;
  canInquire: boolean;
};

type Filters = { kind: FundusKind | ""; q: string; category: string; collection: string; specs: Partial<Record<FundusSpec, string>>; count: number };
const batch = 24;
const initial: Filters = { kind: "", q: "", category: "", collection: "", specs: {}, count: batch };
const action = "inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-center text-sm font-semibold text-gold hover:border-gold/60 hover:bg-bg-elevated";
const primary = "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-center text-sm font-semibold text-bg-primary hover:bg-gold-light";
const control = "min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary px-3 text-base text-text-primary sm:text-sm";
const label = "grid min-w-0 gap-1.5 text-xs font-medium text-text-secondary";
const options = (values: (string | undefined)[], locale: string) =>
  Array.from(new Set(values.filter((v): v is string => !!v))).sort(new Intl.Collator(locale, { numeric: true }).compare);

const sectionHash = (kind: FundusKind | "") => kind ? "#fundus-" + kind : "#fundus";

function catalogView(items: PublicFundusItem[], hash: string) {
  const available = FUNDUS_KINDS.filter(kind => items.some(item => item.kind === kind));
  const active = items.find(item => hash === "#fundus-" + item.id);
  const target = available.find(kind => hash === sectionHash(kind));
  const kind: Filters["kind"] = active?.kind ?? target ?? (available.length === 1 ? available[0] : "");
  return { available, active, kind, expanded: hash === "#fundus" || !!target || !!active };
}

function ItemMode({ item }: { item: PublicFundusItem }) {
  const t = useTranslations("Fundus");
  return <span className="text-xs font-medium text-gold">
    {t("mode." + item.mode)}
    {item.priceLabel && <> · {item.priceLabel}</>}
  </span>;
}

function CopyLink({ path }: { path: string }) {
  const t = useTranslations("Feedback");
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    const href = new URL(path, window.location.origin).href;
    try { await navigator.clipboard.writeText(href); setStatus("copied"); }
    catch { setUrl(href); setStatus("manual"); }
  }
  return status === "manual"
    ? <input aria-label={t("copy")} readOnly value={url} onFocus={event => event.target.select()} className={control} />
    : <button type="button" className={action} onClick={copy} aria-label={status === "copied" ? t("copied") : t("copy")}>
      {status === "copied" ? <><Check aria-hidden size={16} />{t("copied")}</> : <Link2 aria-hidden size={17} />}
    </button>;
}

function ItemDetail({ item, viewerId, ownerId, canInquire, href }: Pick<Props, "ownerId" | "viewerId" | "canInquire"> & { item: PublicFundusItem; href: string }) {
  const t = useTranslations("FundusProfile"), fundus = useTranslations("Fundus"), ui = useTranslations();
  const categories = useTranslations("MarketplaceCatalog");
  const [photo, setPhoto] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const [compose, setCompose] = useState(false);
  const [sent, setSent] = useState(false);
  const index = Math.min(photo, Math.max(0, item.images.length - 1));
  const { Icon, aspect, color, fields } = sections[item.kind];
  const listing = item.listingId && listingDetailPath("prop", item.listingId);
  const canAsk = viewerId !== ownerId && canInquire && item.mode !== "display";
  const values = fields.filter(field => item.specs[field]);
  const requestLabel = item.mode === "crew" ? t("crewRequest") : ui("CompanyCatalog.inquire");
  return <article data-fundus-item className={`grid min-w-0 items-start gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] ${styles.fundus}`}>
    <div className="min-w-0">
      {item.images.length ? <>
        <button type="button" className={"relative block max-h-[60svh] w-full overflow-hidden rounded-xl bg-bg-secondary " + aspect}
          aria-label={ui("MediaGallery.enlarge", { number: index + 1 })} onClick={() => setEnlarged(true)}>
          <ListingImage src={item.images[index]} alt={item.title} fill mediaSize="detail" sizes="(max-width:640px) 95vw, 520px" className="object-contain" />
          <span className="absolute end-2 top-2 rounded-lg bg-bg-primary/90 p-2"><Expand aria-hidden size={16} /></span>
        </button>
        {item.images.length > 1 && <div className="mt-2 flex flex-wrap gap-2">
          {item.images.map((src, number) => <button type="button" key={src} onClick={() => setPhoto(number)}
            aria-pressed={index === number} aria-label={ui("MediaGallery.select", { number: number + 1 })}
            className="relative size-14 overflow-hidden rounded-lg border border-border bg-bg-secondary aria-pressed:border-gold">
            <ListingImage src={src} alt="" fill sizes="56px" className="object-contain" mediaSize="thumbnail" />
          </button>)}
        </div>}
        {enlarged && <Lightbox manageFocus images={item.images} activeIndex={index} alt={item.title}
          onNext={() => setPhoto((index + 1) % item.images.length)}
          onPrev={() => setPhoto((index + item.images.length - 1) % item.images.length)}
          onClose={() => setEnlarged(false)} />}
      </> : <div className="grid min-h-24 place-items-center rounded-xl bg-bg-secondary"><Icon aria-hidden className={color} size={30} /></div>}
    </div>
    <div data-fundus-info className="min-w-0 space-y-3">
      <p className="flex items-center gap-2 text-xs text-text-secondary"><Icon aria-hidden className={"shrink-0 " + color} size={17} />
        {marketplaceCategoryLabel(item.category, categories)}{item.collection && " · " + item.collection}
      </p>
      <h3 className="text-xl font-semibold">{item.title}</h3>
      <ItemMode item={item} />
      {item.description && <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">{item.description}</p>}
      {values.length > 0 && <dl className="divide-y divide-border text-sm">
        {values.map(field => <div key={field} className="grid grid-cols-2 gap-3 py-2">
          <dt className="text-text-muted">{fundus("spec." + field)}</dt><dd>{item.specs[field]}</dd>
        </div>)}
      </dl>}
      <div className="flex min-w-0 flex-wrap gap-2">
        {canAsk && !compose && !sent && (viewerId
          ? <button type="button" className={primary} onClick={() => setCompose(true)}><MessageSquare aria-hidden size={16} />{requestLabel}</button>
          : <Link className={primary} href={getAuthSwitchDestination("sign-in", href)}>{ui("companyMessages.signIn")}</Link>)}
        {listing && <Link className={action} href={listing}>{ui("nav.marketplace")}<ArrowRight size={15} aria-hidden className="shrink-0 rtl:rotate-180" /></Link>}
        <CopyLink path={href} />
      </div>
      {canAsk && viewerId && compose && <MessageComposer accountId={viewerId} destination={{ recipientId: ownerId }}
        inquiryItem={{ id: item.id, name: item.title, href }}
        onSent={() => { setSent(true); setCompose(false); }} />}
      {sent && <p role="status" className="text-sm text-text-secondary">{ui("MarketplaceNavigation.inquirySentDescription")}</p>}
    </div>
  </article>;
}

function Inventory({ items, view, filters, update, open }: {
  items: PublicFundusItem[]; view: ReturnType<typeof catalogView>; filters: Filters; update: (value: Filters) => void; open: (hash: string) => void;
}) {
  const t = useTranslations("FundusProfile"), ui = useTranslations(), fundus = useTranslations("Fundus");
  const categories = useTranslations("MarketplaceCatalog"), locale = useLocale();
  const { available, kind, expanded } = view;
  const scope = kind ? items.filter(item => item.kind === kind) : items;
  const fields = kind ? sections[kind].fields : [];
  const allGroups = options(scope.map(item => item.category), locale);
  const allCollections = options(scope.map(item => item.collection), locale);

  // A history entry can outlive the public section or individual filter values.
  const saved = expanded && filters.kind === kind ? filters : initial;
  const current: Filters = {
    ...saved, kind,
    category: allGroups.length > 1 && allGroups.includes(saved.category) ? saved.category : "",
    collection: allCollections.includes(saved.collection) ? saved.collection : "",
    specs: Object.fromEntries(fields.flatMap(field => {
      const value = saved.specs[field];
      return value && scope.some(item => item.specs[field] === value) ? [[field, value]] : [];
    })),
  };
  const query = current.q.trim().toLocaleLowerCase(locale);
  const searched = scope.filter(item => {
    if (!query) return true;
    return [item.title, item.description, item.collection, marketplaceCategoryLabel(item.category, categories), ...sections[item.kind].fields.map(key => item.specs[key])]
      .join(" ").toLocaleLowerCase(locale).includes(query);
  });
  const { matches, values } = fundusFilterChoices(
    searched, { category: current.category, collection: current.collection, ...current.specs },
    (item, key) => key === "category" || key === "collection" ? item[key] : item.specs[key as FundusSpec], locale,
  );
  const groups = values("category"), collections = values("collection");
  const choices = fields.map(field => ({ field, values: values(field) }));
  const shown = expanded ? matches.slice(0, current.count) : items.slice(0, 3);
  const change = (values: Partial<Filters>) => update({ ...current, count: batch, ...values });
  return <>
    {expanded && <>
      {available.length > 1 && <div className="flex min-w-0 flex-wrap gap-2">
        {[null, ...available].map(value => {
          const Icon = value ? sections[value].Icon : Package;
          const selected = (value || "") === kind;
          const accent = value ? sections[value].selected : "border-gold bg-gold/10";
          return <button type="button" key={value || "all"} aria-pressed={selected}
            onClick={() => open(sectionHash(value || ""))}
            className={"inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-sm " +
              (selected ? accent + " text-text-primary" : "border-border text-text-secondary hover:border-gold/60")}>
            <Icon aria-hidden className={value ? "shrink-0 " + sections[value].color : "shrink-0"} size={16} />
            {value ? fundus("kind." + value) : ui("common.all")}
            <span className="tabular-nums">{value ? items.filter(item => item.kind === value).length : items.length}</span>
          </button>;
        })}
      </div>}
      {kind && <p className="text-sm text-text-secondary">{t(kind + "Hint")}</p>}
      <div className="grid min-w-0 grid-cols-2 items-end gap-3 lg:grid-cols-3">
        <label className={label + " col-span-2 lg:col-span-1"}>{ui("CompanyCatalog.searchLabel")}
          <span className="relative min-w-0">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden size={16} />
            <input type="search" className={control + " ps-10"} value={current.q} onChange={e => change({ q: e.target.value })} />
          </span>
        </label>
        {(groups.length > 1 || current.category) && <label className={label}>{ui("MarketplaceNavigation.category")}
          <select value={current.category} className={control} onChange={e => change({ category: e.target.value })}>
            <option value="">{ui("common.all")}</option>
            {groups.map(id => <option key={id} value={id}>{marketplaceCategoryLabel(id, categories)}</option>)}
          </select>
        </label>}
        {collections.length > 0 && <label className={label}>{fundus("collection")}
          <select className={control} value={current.collection} onChange={e => change({ collection: e.target.value })}>
            <option value="">{ui("common.all")}</option>
            {collections.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>}
        {choices.map(({ field, values }) => {
          return values.length > 0 && <label key={field} className={label}>{fundus("spec." + field)}
            <select className={control} value={current.specs[field] || ""}
              onChange={e => change({ specs: { ...current.specs, [field]: e.target.value } })}>
              <option value="">{ui("common.all")}</option>
              {values.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>;
        })}
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="text-text-secondary">{ui("props.results", { count: matches.length })}</p>
        {(current.q || current.category || current.collection || Object.values(current.specs).some(Boolean)) &&
          <button className="min-h-11 text-gold underline" type="button" onClick={() => update({ ...initial, kind })}>{ui("common.resetFilters")}</button>}
      </div>
    </>}
    <div className={"grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 " + (expanded ? (kind ? sections[kind].grid : "lg:grid-cols-4") : "max-sm:[&>:nth-child(n+3)]:hidden")}>
      {shown.map(item => {
        const { Icon, aspect, color, fields: itemFields } = sections[item.kind];
        const specs = itemFields.map(field => item.specs[field]).filter(Boolean).slice(0, 3);
        return <a key={item.id} href={"#fundus-" + item.id} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          open(event.currentTarget.hash);
        }} className="browse-card flex min-w-0 flex-col transition-colors hover:border-gold/60">
          <div className={"relative min-w-0 overflow-hidden bg-bg-elevated " + (kind ? aspect : "aspect-[6/5]")}>
            {item.images[0] ? <ListingImage src={item.images[0]} alt="" fill loading="lazy" mediaSize="thumbnail" sizes="(max-width:640px) 46vw, 340px" className="object-contain" />
              : <Icon aria-hidden size={30} className={"absolute start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 " + color} />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-text-muted"><Icon aria-hidden size={14} className={"shrink-0 " + color} />{fundus("kind." + item.kind)}</span>
            <span className="line-clamp-2 text-sm font-semibold leading-snug text-text-primary sm:text-base">{item.title}</span>
            <span className="line-clamp-2 text-xs leading-relaxed text-text-secondary">{specs.join(" · ") || item.description || marketplaceCategoryLabel(item.category, categories)}</span>
            <span className="mt-auto pt-1"><ItemMode item={item} /></span>
          </div>
        </a>;
      })}
    </div>
    {expanded && matches.length > current.count &&
      <button className={action} type="button" onClick={() => update({ ...current, count: current.count + batch })}>
        {ui("props.loadMore", { count: matches.length - current.count })}
      </button>}
  </>;
}

export default function PersonalCatalog({ items, ownerId, viewerId, slug, canInquire }: Props) {
  const t = useTranslations("FundusProfile"), ui = useTranslations("CompanyCatalog");
  const fundus = useTranslations("Fundus");
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const owner = ownerId === viewerId;
  const [hash, setHash] = useState("");
  const [filters, setFilters] = useViewState("personalCatalog.filters", initial);
  const section = useRef<HTMLElement>(null);
  const path = "/profile/" + encodeURIComponent(slug);
  const view = catalogView(items ?? [], hash);
  const { active, expanded, kind } = view;
  const sharePath = path + sectionHash(kind);
  const { Icon, color } = kind ? sections[kind] : { Icon: Package, color: "text-gold" };
  const title = kind ? fundus("kind." + kind) : t("title");
  useEffect(() => {
    function sync() {
      const current = window.location.hash;
      setHash(current);
      if (current === "#fundus" || current.startsWith("#fundus-")) {
        section.current?.focus({ preventScroll: true });
        section.current?.scrollIntoView({ block: "start" });
      }
    }
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  function navigate(next: string) {
    const url = new URL(window.location.href);
    url.hash = next;
    // Native fragment navigation discards the entry containing the current filters.
    if (items?.some(item => next === "#fundus-" + item.id)) {
      window.history.pushState({ ...window.history.state, fundusParent: path + "#fundus" }, "", url);
    } else if (active && window.history.state?.fundusParent === path + "#fundus") {
      window.history.back();
      return;
    } else {
      window.history.replaceState(window.history.state, "", url);
      setFilters(initial);
    }
    setHash(next);
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }
  if (isLoaded && (user?.id ?? null) !== viewerId) return null;
  if (!items?.length && !owner) return null;
  return <section id="fundus" ref={section} tabIndex={-1} aria-label={title}
    className="mb-6 min-w-0 scroll-mt-24 space-y-4 border-y border-border py-5 text-text-primary outline-none [overflow-wrap:anywhere]">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <h2 className="flex min-w-0 items-center gap-2 text-xl font-semibold tracking-tight">
        <Icon aria-hidden className={"shrink-0 " + color} size={21} />{title}
      </h2>
      <div className="flex min-w-0 max-w-full flex-wrap gap-2">
        {owner && <Link href="/dashboard/fundus" className={action}>
          {items?.length ? <Pencil aria-hidden size={16} /> : <Plus aria-hidden size={16} />}
          {items?.length ? t("manage") : t("setup")}
        </Link>}
        {items && items.length > 0 && (active
          ? <button type="button" className={action} onClick={() => navigate(sectionHash(active.kind))}><ArrowLeft aria-hidden size={16} className="shrink-0 rtl:rotate-180" />{ui("previous")}</button>
          : <>
            <CopyLink key={sharePath} path={sharePath} />
            <button type="button" className={action} aria-expanded={expanded} aria-controls="fundus-grid" onClick={() => navigate(expanded ? "" : "#fundus")}>
              {expanded ? ui("showLess") : t("showAll", { count: items.length })}
              {expanded ? <ChevronUp aria-hidden className="shrink-0" size={16} /> : <ArrowRight aria-hidden size={16} className="shrink-0 rtl:rotate-180" />}
            </button>
          </>)}
      </div>
    </div>
    {items === null && <div role="alert" className="text-sm text-text-secondary">{ui("unavailable")} <button type="button" className={action} onClick={() => router.refresh()}>{ui("retry")}</button></div>}
    {items && items.length > 0 && (active
      ? <ItemDetail key={active.id} item={active} href={path + "#fundus-" + active.id} ownerId={ownerId} viewerId={viewerId} canInquire={canInquire} />
      : <div id="fundus-grid" className="min-w-0 space-y-4"><Inventory items={items} view={view} filters={filters} update={setFilters} open={navigate} /></div>)}
  </section>;
}
