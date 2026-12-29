"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, Pencil, Plus, Search } from "lucide-react";
import MediaImage from "@/components/MediaImage";
import { sections } from "@/components/fundus/FundusSections";
import FundusEditor from "@/components/fundus/FundusEditor";
import { FUNDUS_KINDS, newFundusDraft, type FundusDraft, type FundusKind, type ManagedFundusItem } from "@/lib/fundus";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";

type Inventory = {account: string; items: ManagedFundusItem[]; profile: {slug: string; label: string} | null};
const link = "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold hover:underline";
const field = "min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-secondary px-3 text-base text-text-primary sm:text-sm";

export default function FundusPage() {
  const {userId} = useAuth();
  const ui = useTranslations();
  return <div className="site-container min-h-screen min-w-0 pb-32 pt-20 text-text-primary [overflow-wrap:anywhere] sm:pt-24">
    {userId ? <InventoryManager key={userId} account={userId}/> : <p role="status">{ui("common.loading")}</p>}
  </div>;
}

function InventoryManager({account}: {account: string}) {
  const ui = useTranslations(), t = useTranslations("Fundus");
  const [inventory, setInventory] = useState<Inventory>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [kind, setKind] = useState<FundusKind | "">("");
  const [suggested, setSuggested] = useState<FundusKind[]>([]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<FundusDraft>();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/fundus", {cache:"no-store", signal:controller.signal, redirect:"error"})
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data?.account !== account || !Array.isArray(data.items)) throw new Error();
        if (controller.signal.aborted) return;
        setInventory(data);
        const url = new URL(window.location.href);
        if (!version) {
          const areas = [...new Set(url.searchParams.getAll("area"))].filter((key): key is FundusKind =>
            FUNDUS_KINDS.some(kind => kind === key));
          if (areas.length) {
            setSuggested(areas);
            setKind(areas[0]);
          }
        }
        const target = url.searchParams.get("item");
        if (target) {
          const match = (data as Inventory).items.find(item => item.id===target);
          if (match) { setKind(match.kind); setEditing(match); }
          url.searchParams.delete("item");
          window.history.replaceState(window.history.state,"",url);
        }
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [account,version]);

  function reload() {
    setInventory(undefined);
    setFailed(false);
    setVersion(n => n+1);
  }
  function choose(area: FundusKind | "") {
    setKind(area);
    setAdding(false);
    setSaved(false);
    const url = new URL(window.location.href);
    if (area) url.searchParams.set("area", area);
    else url.searchParams.delete("area");
    for (const key of suggested) if (key !== area && area) url.searchParams.append("area", key);
    window.history.replaceState(window.history.state,"",url);
  }
  function edit(item: FundusDraft) {
    setEditing(item);
    setSaved(false);
    window.scrollTo(0,0);
  }
  if (editing && inventory) return <FundusEditor key={editing.id} account={account} initial={editing}
    profile={inventory.profile} items={inventory.items} close={(changed,success) => {
      setEditing(undefined);
      setSaved(success);
      if (changed) reload();
      window.scrollTo(0,0);
    }}/>;
  const items = inventory?.items ?? [];
  const used = FUNDUS_KINDS.filter(key => items.some(item => item.kind===key));
  const current = kind || (used.length===1 ? used[0] : "");
  const available = !current && !used.length ? FUNDUS_KINDS : FUNDUS_KINDS.filter(key => key===current || used.includes(key) || suggested.includes(key));
  const extra = FUNDUS_KINDS.filter(key => !available.includes(key));
  const preview = inventory?.profile && items.some(item => (!current || current===item.kind) && (item.visibility==="profile" || item.published));
  const anchor = current ? "#fundus-"+current : "#fundus";
  return <div className="mx-auto max-w-6xl space-y-6">
    <header>
      <Link href="/dashboard" className={link}><ArrowLeft size={16} className="rtl:rotate-180"/>{ui("nav.personalArea")}</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{ui("FundusEntry.name")}</h1>
        <div className="flex flex-wrap items-center gap-x-5">
          <Link href="/spotlight/einreichen" prefetch={false} className={link}>
            {ui("Focus.title")} · {ui("FocusInvitation.submit")} <ArrowUpRight size={17} aria-hidden/>
          </Link>
          {items.some(item => item.visibility==="profile" || item.published) &&
            <Link href="/dashboard/inventory-review?personal=1" prefetch={false} className={link}>
              <Check size={17} aria-hidden="true"/>{ui("InventoryReview.checkNow")}
            </Link>}
          {preview && <Link href={"/profile/"+encodeURIComponent(inventory.profile!.slug)+anchor} className={link}>
            {t("preview")} <ArrowUpRight size={17}/>
          </Link>}
        </div>
      </div>
      <p className="mt-2 text-sm leading-6 text-text-secondary sm:text-base">{t("intro")}</p>
    </header>
    {failed ? <div role="alert">{t("failed")} <button onClick={reload} className={link}>{ui("Apps.retry")}</button></div> :
      !inventory ? <p role="status">{ui("common.loading")}</p> : <>
        {available.length>1 && <div className={"grid gap-3 "+(available.length===2 ? "md:grid-cols-2" : "md:grid-cols-3")} role="group" aria-label={t("group")}>
          {available.map(key => {
            const {Icon, color, selected} = sections[key];
            const count = items.filter(item => item.kind === key).length;
            return <button key={key} aria-pressed={current===key} onClick={() => choose(key)}
              className={"flex min-w-0 items-center gap-3 rounded-2xl border p-4 text-start transition-colors md:items-start md:p-5 " +
                (current===key ? selected : "border-border bg-bg-secondary hover:border-text-muted")}>
              <Icon size={25} className={"shrink-0 "+color} aria-hidden/>
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2 font-semibold">
                <span>{t("kind."+key)}</span><span className={"text-sm tabular-nums "+color}>{count}</span></span>
                <span className="mt-1 block text-sm leading-5 text-text-secondary">{t("hint."+key)}</span>
              </span>
            </button>;
          })}
        </div>}
        {saved && <p role="status" className="flex items-center gap-2 text-sm text-gold"><Check size={18}/>{t("saved")}</p>}
        {(current || items.length>0) && <Shelf key={current} items={items} kind={current} edit={edit}
          reset={used.length>1 || (used.length===1 && current!==used[0]) || !used.length ? () => choose("") : undefined}/>}
        {!!extra.length && <div>
          <button className={link} aria-expanded={adding} onClick={() => setAdding(open => !open)}>
            <Plus size={16} className={adding ? "rotate-45" : ""}/>{t("addArea")}
          </button>
          {adding && <div className="flex flex-wrap gap-3">{extra.map(key => {
            const {Icon,color} = sections[key];
            return <button key={key} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-bg-secondary px-4 text-start text-sm font-medium"
              onClick={() => {choose(key);window.scrollTo(0,0);}}>
              <Icon size={18} className={color}/>{t("kind."+key)}
            </button>;
          })}</div>}
        </div>}
        <aside className="border-t border-border pt-4 text-sm leading-6 text-text-muted">
          <p>{t("existing")}</p><Link className={link} href="/dashboard?tab=listings">{ui("nav.myOffers")} <ArrowUpRight size={16}/></Link>
        </aside>
      </>}
  </div>;
}

function Shelf({items, kind, edit, reset}: {items: ManagedFundusItem[]; kind: FundusKind | ""; edit: (item: FundusDraft) => void; reset?: () => void}) {
  const t = useTranslations("Fundus"), taxonomy = useTranslations("MarketplaceCatalog");
  const [q,setQ] = useState("");
  const [filters,setFilters] = useState<Record<string,string>>({});
  const [count,setCount] = useState(24);
  const AreaIcon = kind ? sections[kind].Icon : null;
  const stock = useMemo(() => items.filter(item => !kind || item.kind === kind), [kind,items]);
  const choices = ["collection", "access", ...(kind ? sections[kind].fields : [])];
  const get = (item: ManagedFundusItem,key:string) => key === "collection" ? item.collection : key === "access" ? t("visibility."+item.visibility)
    : item.specs[key as keyof typeof item.specs] ?? "";
  const matches = stock.filter(item =>
    Object.entries(filters).every(([key,value]) => !value || get(item,key)===value) &&
    [item.title,item.description,item.collection,item.storage,marketplaceCategoryLabel(item.category,taxonomy),...Object.values(item.specs)]
      .join(" ").toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()));
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-3 text-xl font-semibold">
        {kind && reset && <button onClick={reset} className="grid size-11 shrink-0 place-items-center rounded-xl border border-border" aria-label={t("back")}>
          <ArrowLeft size={19} className="rtl:rotate-180"/></button>}
        {kind && AreaIcon && <AreaIcon size={23} className={"shrink-0 "+sections[kind].color}/>}
        {kind ? t("kind."+kind) : t("all")}
      </h2>
      {kind && <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-bold text-bg-primary"
        onClick={() => edit(newFundusDraft(kind,crypto.randomUUID()))}><Plus size={18}/>{t("new")}</button>}
    </div>
    {kind && !stock.length && <p className="text-sm leading-6 text-text-secondary">{t("hint."+kind)}</p>}
    {!!stock.length && <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-0 basis-full sm:flex-1 sm:basis-56">
        <Search size={17} className="absolute start-3 top-3.5 text-text-muted" aria-hidden/>
        <input type="search" aria-label={t("find")} placeholder={t("find")} className={field+" ps-10"} value={q}
          onChange={e => {setQ(e.target.value);setCount(24);}}/>
      </label>
      {choices.map(key => {
        const values = [...new Set(stock.map(item => get(item,key)).filter(Boolean))].sort((a,b) => a.localeCompare(b,undefined,{numeric:true}));
        if (!values.length || (values.length===1 && stock.every(item => get(item,key)))) return null;
        const caption = t(key==="collection"||key==="access" ? key : "spec."+key);
        return <select key={key} aria-label={caption} className={field+" max-w-full sm:w-auto sm:max-w-52"} value={filters[key]||""}
          onChange={e => {setFilters({...filters,[key]:e.target.value});setCount(24);}}>
          <option value="">{caption}</option>{values.map(v => <option key={v} value={v}>{v}</option>)}
        </select>;
      })}
      {(q || Object.values(filters).some(Boolean)) && <button className={link} onClick={() => {setQ("");setFilters({});}}>{t("reset")}</button>}
    </div>}
    {!matches.length && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-text-secondary">{t("empty")}</p>}
    <div className={"grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 "+(kind ? sections[kind].grid : "lg:grid-cols-4")}>
      {matches.slice(0,count).map(item => {
        const section = sections[item.kind], Icon = section.Icon;
        const paused = item.visibility==="marketplace" && !item.published;
        return <button key={item.id} onClick={() => edit(item)}
          className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-bg-secondary text-start hover:border-gold">
          <span className={"relative block w-full bg-bg-elevated "+(kind ? section.aspect : "aspect-square")}>
            <MediaImage src={item.images[0]} alt="" width={480} height={640} className="absolute inset-0 size-full object-contain"/>
            <span className="absolute end-2 top-2 rounded-full bg-bg-primary/90 p-2 text-text-primary"><Pencil size={14}/></span>
          </span>
          <span className="flex min-w-0 flex-col gap-1.5 p-3 text-xs leading-5 text-text-secondary sm:p-4">
            <span className={"flex items-center gap-1 "+section.color}>
              <Icon size={14} className="shrink-0"/>{item.collection || t("kind."+item.kind)}
            </span>
            <strong className="text-sm text-text-primary sm:text-base">{item.title}</strong>
            <span>{section.fields.map(k => item.specs[k]).filter(Boolean).slice(0,3).join(" · ")}</span>
            {item.storage && <span className="flex items-center gap-1"><LockKeyhole className="shrink-0" size={12}/>{item.storage}</span>}
            <span className={paused ? "text-amber-400" : "text-text-secondary"}>{paused ? t("paused") : t("visibility."+item.visibility)}</span>
          </span>
        </button>;
      })}
    </div>
    {matches.length>count && <button className={link} onClick={() => setCount(n => n+24)}>{t("loadMore")}</button>}
  </section>;
}
