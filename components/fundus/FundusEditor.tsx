"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowLeft, Check, Images, LockKeyhole, Star, Trash2, X } from "lucide-react";
import CurrencySelect from "@/components/CurrencySelect";
import FormDraftStatus from "@/components/FormDraftStatus";
import MediaImage from "@/components/MediaImage";
import PlaceField from "@/components/PlaceField";
import { hasMarketplacePlace } from "@/lib/places/marketplace";
import { compressImage, MAX_FUNCTION_UPLOAD_BYTES } from "@/lib/compressImage";
import { FUNDUS_ACCESS, FUNDUS_CATEGORIES, FUNDUS_MODES, MAX_FUNDUS_BATCH, parseFundusDraft, type FundusDraft } from "@/lib/fundus";
import { pendingItems, restoreFundusWork, type FundusWork } from "@/lib/fundus-editor";
import { uploadFundusImage } from "@/lib/fundus-upload";
import { DEPARTMENTS, marketplaceOptionSections } from "@/lib/marketplaceCategories";
import { isOwnedProtectedMedia } from "@/lib/protected-media";
import { useFormDraft } from "@/lib/use-form-draft";
import { sections } from "./FundusSections";

const field = "min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-base text-text-primary";
const label = "grid min-w-0 content-start gap-1.5 text-sm font-medium text-text-secondary";
const button = "inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-center text-sm font-semibold disabled:opacity-50";
const box = "min-w-0 space-y-4 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-6";
type Props = {account: string; initial: FundusDraft & {published?: boolean}; profile: {label:string} | null; items: FundusDraft[];
  close: (changed:boolean, saved:boolean) => void};

export default function FundusEditor({account,initial,profile,items,close}: Props) {
  const t = useTranslations("Fundus"), ui = useTranslations();
  const {Icon,color,aspect,fields,selected} = sections[initial.kind];
  const [value,setValue] = useState<FundusWork>(() => ({item:initial,requestId:crypto.randomUUID(),separate:false,rows:[]}));
  const {item,separate,rows} = value;
  const [progress,setProgress] = useState(""), [error,setError] = useState("");
  const active = useRef<AbortController | null>(null), changed = useRef(false);
  const [uploading,setUploading] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  const draft = useFormDraft({
    formKey:"fundus:"+(initial.revision ? initial.id : "new-"+initial.kind), value, restore:setValue,
    merge:(base,saved) => restoreFundusWork(base,saved,account,new Set(items.map(i => i.id))), busy:!!progress,
  });
  const blocked = !draft.loaded || !!progress || draft.error==="conflict";
  const photos = separate ? rows.map(row => row.image) : item.images;
  const remaining = (separate ? MAX_FUNDUS_BATCH : 10) - photos.length;
  const market = item.visibility==="marketplace";
  const unchangedPlace = initial.published === true && initial.visibility === "marketplace" &&
    initial.city.trim() === item.city.trim() && initial.selectedCityId === item.selectedCityId;
  const pricing = !separate && item.mode!=="display" && item.mode!=="crew";
  function update(fields: Partial<FundusWork>) {
    if (active.current) return;
    setError("");
    setValue({...value,...fields,requestId:crypto.randomUUID()});
  }
  function patch(fields: Partial<FundusDraft>) {
    update({item:{...item,...fields}});
  }
  function cancel() {
    if (active.current) return;
    if (draft.loaded && draft.error!=="conflict" && (separate || JSON.stringify(initial)!==JSON.stringify(item))) {
      if (!window.confirm(t("discard"))) return;
      void draft.complete();
    }
    close(changed.current || !!error,false);
  }
  async function upload(files: File[]) {
    if (active.current || blocked || !files.length) return;
    if (files.length>remaining) { setError(ui("FundusCompany.limit",{count:remaining})); return; }
    const controller = new AbortController();
    active.current = controller;
    setUploading(true);
    setError("");
    try {
      for (const [i,file] of files.entries()) {
        setProgress(t("progress",{current:i+1,total:files.length}));
        const picture = await compressImage(file,{forceCompression:true,maxBytes:MAX_FUNCTION_UPLOAD_BYTES,translate:ui});
        const response = await uploadFundusImage(picture,controller.signal,() => setProgress(t("limit")));
        const result = await response.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!response.ok || typeof result?.url!=="string" || !isOwnedProtectedMedia(result.url,account)) {
          setError(t(response.status===429 ? "limit" : "photoError"));
          return;
        }
        const requestId = crypto.randomUUID();
        const row = {image:result.url,id:crypto.randomUUID(),requestId,title:file.name.replace(/\.[^.]+$/,"").trim().slice(0,120)};
        setValue(old => separate ? {...old,rows:[...old.rows,row]} :
          {...old,requestId,item:{...old.item,images:[...old.item.images,result.url]}});
      }
    } catch { if (!controller.signal.aborted) setError(t("photoError")); }
    finally { active.current=null; setUploading(false); setProgress(""); }
  }
  async function submit(remove = false) {
    if (blocked || active.current) return;
    if (remove && (!item.revision || !window.confirm(t("delete")))) return;
    const entries = pendingItems(value);
    if (!remove) {
      if (!entries.length || entries.some(e => !e.item.title.trim() || !e.item.images.length)) {setError(t("missing"));return;}
      if (!separate && market && !unchangedPlace && !hasMarketplacePlace(item.city)) {setError(ui("Places.marketplaceRequired"));return;}
      if (entries.some(e => !parseFundusDraft(e.item,account))) {setError(t("invalid"));return;}
    }
    const controller = new AbortController();
    active.current=controller;
    setError("");
    try {
      for (const [i,entry] of entries.entries()) {
        controller.signal.throwIfAborted();
        setProgress(separate ? ui("FundusCompany.saving",{current:i+1,total:entries.length}) : t("saving"));
        const response = await fetch("/api/fundus",{
          method:remove ? "DELETE" : "POST", headers:{"Content-Type":"application/json"},redirect:"error",
          body:JSON.stringify(remove ? {account,id:item.id,revision:item.revision} : {account,...entry}),
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30_000)]),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || (remove ? body?.ok!==true : body?.id!==entry.item.id)) {
          if (body?.code === "Places.marketplaceRequired") {setError(ui("Places.marketplaceRequired"));return;}
          const known = ["invalid","failed","profileNeeded","restricted","limit","conflict"];
          setError(t(known.includes(body?.code) ? body.code : response.status===429 ? "limit" : "failed"));
          return;
        }
        changed.current=true;
        if (separate) setValue(old => ({...old,rows:old.rows.filter(r => r.id!==entry.item.id)}));
      }
      if (!controller.signal.aborted) {
        await draft.complete();
        close(true,!remove);
      }
    } catch { if (!controller.signal.aborted) setError(t("failed")); }
    finally { active.current=null; setProgress(""); }
  }

  return <form className="mx-auto max-w-4xl space-y-5" onSubmit={event => {event.preventDefault();void submit();}}>
    <header>
      <button type="button" className={button+" text-gold"} onClick={cancel} disabled={!!progress}>
        <ArrowLeft size={17} className="rtl:rotate-180"/>{ui("FundusEntry.name")}
      </button>
      <h1 className="my-2 flex items-center gap-3 font-display text-2xl font-bold sm:text-3xl">
        <Icon className={color+" shrink-0"}/>{t("kind."+initial.kind)}
      </h1>
      <p className="text-sm text-text-secondary">{t(initial.revision ? "edit" : "new")}</p>
      <FormDraftStatus draft={draft}/>
    </header>
    <fieldset disabled={blocked} className="min-w-0 space-y-4">
      <section className={box}>
        {!initial.revision && <>
          <div className="grid gap-2 sm:grid-cols-2">
            {[false,true].map(batch => <button type="button" key={String(batch)} aria-pressed={batch===separate} disabled={!!photos.length && batch!==separate}
              onClick={() => update({separate:batch})} className={button+" border "+(batch===separate ? selected : "border-border")}>
              {batch===separate && <Check size={16} className="shrink-0"/>}{t(batch ? "each" : "single")}
            </button>)}
          </div>
          <p className="text-sm leading-6 text-text-secondary">{t("photoHelp")}</p>
        </>}
        {!!photos.length && <div className={"grid gap-3 "+(separate ? "sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-2 sm:grid-cols-4")}>
          {photos.map((url,index) => <div key={url} className="min-w-0 space-y-2">
            <div className={"relative w-full overflow-hidden rounded-xl bg-bg-primary "+aspect}>
              <MediaImage src={url} alt={separate ? rows[index].title : item.title} width={400} height={500} className="absolute inset-0 size-full object-contain"/>
              {!separate && <button type="button" aria-label={t("first")} aria-pressed={index===0}
                className={button+" absolute start-1 top-1 bg-bg-primary/90 text-gold"} onClick={() => patch({images:[url,...photos.filter(u => u!==url)]})}>
                <Star size={17} fill={index===0 ? "currentColor" : "none"}/>
              </button>}
              <button type="button" aria-label={ui("WorkTeams.remove")} className={button+" absolute end-1 top-1 bg-bg-primary/90"}
                onClick={() => separate ? update({rows:rows.filter(r => r.image!==url)}) : patch({images:photos.filter(u => u!==url)})}>
                <X size={18}/>
              </button>
            </div>
            {separate && <label className={label}>{t("name")}
              <input required className={field} maxLength={120} value={rows[index].title} onChange={e => update({
                rows:rows.map((r,i) => i===index ? {...r,title:e.target.value,requestId:crypto.randomUUID()} : r),
              })}/>
            </label>}
          </div>)}
        </div>}
        {remaining>0 && <label className={button+" relative w-full cursor-pointer border border-dashed border-border bg-bg-primary text-gold focus-within:ring-2 focus-within:ring-gold"}>
          <Images size={20}/>{t("upload")}
          <input className="absolute inset-0 w-full cursor-pointer opacity-0" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={e => {const files=Array.from(e.target.files??[]);e.target.value="";void upload(files);}}/>
        </label>}
      </section>
      <section className={box}>
        <div className="grid gap-4 sm:grid-cols-2">
          {!separate && <label className={label}>{t("name")}<input className={field} required maxLength={120} value={item.title} onChange={e => patch({title:e.target.value})}/></label>}
          <label className={label}>{ui("MarketplaceNavigation.category")}
            <select className={field} required value={item.category} onChange={e => patch({category:e.target.value})}>
              <option value="" disabled>{ui("MarketplaceOffer.choose")}</option>
              {DEPARTMENTS.flatMap(d => marketplaceOptionSections(d).map(section => {
                const groups=section.groups.filter(g => FUNDUS_CATEGORIES.get(g.id)===item.kind);
                const labelKey = section.id === d.id ? "categories." : "subcategories.";
                return groups.length ? <optgroup key={section.id} label={ui("MarketplaceCatalog."+labelKey+section.id)}>
                  {groups.map(g => <option key={g.id} value={g.id}>{ui("MarketplaceCatalog.subcategories."+g.id)}</option>)}
                </optgroup> : null;
              }))}
            </select>
          </label>
        </div>
        <label className={label}>{t("description")}
          <textarea rows={3} className={field} maxLength={1500} value={item.description} onChange={e => patch({description:e.target.value})}/>
        </label>
        <h2 className={"font-semibold "+color}>{t("details")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {fields.map(key => <label key={key} className={label}>{t("spec."+key)}
            <input className={field} inputMode={key==="quantity" ? "numeric" : "text"} maxLength={key==="quantity" ? 6 : 120}
              pattern={key==="quantity" ? "[1-9][0-9]{0,5}" : undefined}
              value={item.specs[key]??""} onChange={e => patch({specs:{...item.specs,[key]:e.target.value}})}/>
          </label>)}
        </div>
        <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <label className={label}>{t("collection")}
            <input className={field} list="collections" maxLength={80} value={item.collection} onChange={e => patch({collection:e.target.value})}/>
            <datalist id="collections">{[...new Set(items.filter(i => i.kind===item.kind && i.collection).map(i => i.collection))].map(name =>
              <option key={name} value={name}/>)}</datalist>
          </label>
          <label className={label}><span className="flex items-center gap-2"><LockKeyhole size={15}/>{t("storage")}</span>
            <input className={field} maxLength={180} value={item.storage} onChange={e => patch({storage:e.target.value})}/>
          </label>
        </div>
      </section>
      {!separate && <section className={box}>
        <h2 className="font-semibold">{t("access")}</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {FUNDUS_ACCESS.map(visibility => <button type="button" key={visibility} aria-pressed={item.visibility===visibility}
            className={button+" border "+(item.visibility===visibility ? "border-gold bg-gold/10 text-gold" : "border-border")}
            onClick={() => patch({visibility,mode:visibility==="marketplace" && !pricing ? "rent" : item.mode})}>
            {item.visibility===visibility && <Check size={16} className="shrink-0"/>}{t("visibility."+visibility)}
          </button>)}
        </div>
        {item.visibility!=="private" && <p className="text-sm leading-6 text-text-secondary">{profile
          ? <>{market && <strong>{profile.label} · </strong>}{t(market ? "marketHint" : "publicHint")}</>
          : <Link href="/profile" className="text-gold underline">{t("profileNeeded")}</Link>}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>{t("usage")}
            <select className={field} value={item.mode} onChange={e => patch({mode:e.target.value as FundusDraft["mode"]})}>
              {FUNDUS_MODES.filter(m => !market || (m!=="display" && m!=="crew")).map(m => <option key={m} value={m}>{t("mode."+m)}</option>)}
            </select>
          </label>
          {market && <PlaceField cityFirst required={!unchangedPlace} value={item.city} selectedCityId={item.selectedCityId}
            onChange={(city,selectedCityId) => patch({city,selectedCityId})}/>}
          {pricing && <>
            {(["rent","sale"] as const).filter(k => k===item.mode || item.mode==="both").map(k =>
              <label key={k} className={label}>{ui("MarketplaceOffer."+k+"Price")}{k==="rent" && " / "+ui("MarketplaceOffer.day")}
                <input className={field} inputMode="decimal" maxLength={10} value={item[k]} onChange={e => patch({[k]:e.target.value})}/>
              </label>)}
            <CurrencySelect value={item.currency} onChange={currency => patch({currency})}/>
          </>}
        </div>
      </section>}
    </fieldset>
    <footer className="space-y-3">
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {progress && <p role="status" className="text-sm text-gold">{progress}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!!item.revision && <button type="button" disabled={blocked} className={button+" me-auto text-red-400"} onClick={() => void submit(true)}>
          <Trash2 size={17}/>{ui("Apps.delete")}</button>}
        <button type="button" disabled={!!progress && !uploading} className={button+" border border-border"} onClick={() => uploading ? active.current?.abort() : cancel()}>
          {ui("Apps.cancel")}
        </button>
        <button disabled={blocked || (!separate && item.visibility!=="private" && !profile)} type="submit"
          className={button+" bg-gold text-bg-primary"}>
          {t(separate ? "batch" : market ? "marketSave" : item.visibility==="profile" ? "profileSave" : "privateSave")}
        </button>
      </div>
    </footer>
  </form>;
}
