"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, FolderOpen } from "lucide-react";
import dynamic from "next/dynamic";
import FocusUploads from "./FocusUploads";
import MediaImage from "@/components/MediaImage";
import FocusMedia from "./FocusMedia";
import { FOCUS_KINDS, FOCUS_PAY, FOCUS_PHASES, type FocusContent, type FocusKind, type FocusSources } from "@/lib/focus";
import { parseFocusContent } from "@/lib/focus-server-validation";
import { focusCampaign, focusPayPal } from "@/lib/focus-links";
import { vimeoShowreel } from "@/lib/profile-reels";
import { ALL_ROLES, ROLE_BY_ID } from "@/lib/filmRoles";
import { taxonomyLabel } from "@/lib/departments";
import s from "./Desk.module.css";

const RoleDropdown = dynamic(() => import("@/components/RoleDropdown"));
const roleIds = new Map(ALL_ROLES.map(role => [role.label, role.id]));
const roleLabels = [...roleIds.keys()];

const empty = {
  photos: [] as string[], clip: "", kind: "", title: "", intro: "", body: "", image: "", vimeo: "", phase: "", need: "", pay: "",
  goal: "", raised: "", purpose: "", campaign: "", paypal: "", until: "", city: "", country: "",
  language: "", genre: "", year: "", minutes: "", credits: "", projectId: "", step: 1,
};
export type Proposal = typeof empty;
type Change = (patch: Partial<Proposal>) => void;
type TextField = Exclude<keyof Proposal, "step" | "photos">;

export function proposal(content?: Partial<FocusContent>, projectId = ""): Proposal {
  const result = {...empty, projectId};
  if (content) {
    for (const key of Object.keys(content) as (keyof FocusContent)[]) {
      if (key==="photos") result.photos=content.photos || [];
      else if (Object.hasOwn(empty, key)) result[key] = String(content[key] ?? "");
    }
  }
  return result;
}

export function chooseKind(kind: FocusKind): Partial<Proposal> {
  return {kind, phase:kind === "funding" ? "finanzierung" : kind === "script" ? "script" : kind === "idea" ? "idea" : kind === "project" ? "vorbereitung" : ""};
}

export function fromProject(project: FocusSources["projects"][number], kind: string): Partial<Proposal> {
  return {
    projectId: project.id, title: project.title.slice(0,120), intro: project.intro?.slice(0,320) ?? "",
    body: project.body?.slice(0,3000) ?? "", image: project.image ?? "",
    ...(kind !== "funding" && project.phase ? {phase: project.phase} : {}),
  };
}

export function availableImages(sources: FocusSources, projectId: string) {
  const image = sources.projects.find(item => item.id === projectId)?.image;
  return [...new Set(image ? [image, ...sources.images] : sources.images)];
}

const projectKinds = ["idea","script", "project", "funding"];
const required = (kind:string,key:string) => ["title","intro"].includes(key) || (key==="body" && !["script","idea"].includes(kind));
const numeric = ["year","minutes","goal","raised"];
const conditional = ["goal","raised","purpose","campaign","paypal","until"];

// Keep hidden answers in the private draft only, never in the review or approved copy.
export function toContent(row: Proposal): FocusContent {
  const film = projectKinds.includes(row.kind) || row.kind === "film";
  const allowed = Object.entries(row).filter(([key, value]) => {
    if (typeof value !== "string" || !value.trim() || key === "projectId") return false;
    if (conditional.includes(key)) return projectKinds.includes(row.kind);
    if (["genre","year","minutes"].includes(key)) return film;
    if (["phase","need","pay"].includes(key)) return projectKinds.includes(row.kind) && (key !== "pay" || !!row.need);
    return true;
  });
  const values:Record<string,unknown> = Object.fromEntries(allowed.map(([k,v]) => [k, numeric.includes(k) ? Number(v) : String(v).trim()]));
  if (row.photos.length) values.photos=row.photos;
  if (values.vimeo) values.vimeo = vimeoShowreel(values.vimeo)?.href ?? values.vimeo;
  if (values.paypal) values.paypal = focusPayPal(row.paypal) ?? values.paypal;
  if (values.campaign) values.campaign = focusCampaign(row.campaign) ?? values.campaign;
  return {...values, title:row.title.trim(), intro:row.intro.trim(), body:row.body.trim()} as FocusContent;
}

export function validProposal(row: Proposal) {
  return !!parseFocusContent(toContent(row));
}

export function DeskFields({row, change, sources, originalImage, accountId, onBusyChange}: {
  row: Proposal; change: Change; sources?: FocusSources; originalImage?: string; accountId?:string; onBusyChange?:(busy:boolean)=>void;
}) {
  const t = useTranslations("FocusDesk"), ui = useTranslations(), focus = useTranslations("Focus");
  const [source, setSource] = useState(row.projectId);
  const project = sources?.projects.find(item => item.id === source);
  const isProject = projectKinds.includes(row.kind);
  const images = sources ? availableImages(sources,row.projectId) : [...new Set([...(originalImage?[originalImage]:[]),...row.photos])];
  function field(key: TextField, label: string, attrs: {rows?: number; type?: string; maxLength?: number; min?: number; max?: number; placeholder?: string; list?: string} = {}) {
    const {rows, ...rest} = attrs;
    const props = {
      name:key, value:row[key], onChange:(event:React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({[key]:event.target.value}),
      required:required(row.kind,key) || (key==="vimeo" && row.kind==="film" && !row.clip), maxLength:120, ...rest,
    };
    return <label className={s.field}><span>{label}{props.required && " *"}</span>
      {rows ? <textarea rows={rows} {...props}/> : <input {...props}/>}
    </label>;
  }
  return <>
    {!sources && <label className={s.field}>{ui("props.categoryBtn")}
      <select value={row.kind} onChange={event=>change(chooseKind(event.target.value as FocusKind))}>
        {FOCUS_KINDS.map(kind=><option key={kind} value={kind}>{focus("kind."+kind)}</option>)}
      </select>
    </label>}
    {sources && (sources.projects.length > 0 || row.projectId) && (isProject || row.kind==="film" || row.kind==="set" || row.projectId) && <div className={s.importRow}>
      <label className={s.field}>{ui("profile.sectionMyProjects")}
        <select value={source} onChange={event=>setSource(event.target.value)}>
          <option value="">{ui("Apps.choose")}</option>
          {sources.projects.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <button type="button" className={s.link} disabled={!project} onClick={()=>{
        if(project && (!(row.title || row.body || row.intro || row.image) || window.confirm(t("replace")))) change(fromProject(project, row.kind));
      }}><FolderOpen size={16}/>{ui("UnifiedSearch.applyWish")}</button>
      {row.projectId && <button type="button" className={s.link} onClick={()=>{
        setSource(""); change({projectId:"", image:sources.images.includes(row.image) ? row.image : ""});
      }}>{ui("Apps.cancel")}</button>}
    </div>}
    {(row.kind==="script" || row.kind==="idea") && <p className={s.hint}>{focus("scriptHint")}</p>}
    {field("title",ui("profile.labelTitle"))}
    {field("intro",ui("profile.labelDescription"),{rows:2,maxLength:320})}
    {field("body",t("story"),{rows:5,maxLength:3000})}
    {isProject && <>
      <label className={s.field}>{ui("ProjectPhase.label")}
        <select value={row.phase} onChange={event=>change({phase:event.target.value})}>
          <option value="">—</option>
          {FOCUS_PHASES.map(phase=><option key={phase} value={phase}>{focus("phase."+phase)}</option>)}
        </select>
      </label>
      <div className={s.pair}>
        <div className={s.roles}>{t("need")}
          <RoleDropdown value={ROLE_BY_ID[row.need]?.label ?? ""} options={roleLabels} placeholder={ui("JobsRefresh.role")}
            onChange={label=>change({need:roleIds.get(label) ?? "",pay:""})}/>
          {row.need && <button className={s.link} type="button" onClick={()=>change({need:"",pay:""})}>{ui("Apps.cancel")}</button>}
        </div>
        {row.need && <label className={s.field}>{ui("jobs.filterPay")} *
          <select required value={row.pay} onChange={e=>change({pay:e.target.value})}>
            <option value="">{ui("Apps.choose")}</option>
            {FOCUS_PAY.map(pay=><option key={pay} value={pay}>{focus("pay."+pay)}</option>)}
          </select>
        </label>}
      </div>
    </>}
    {isProject && <details className={s.info} open={row.kind==="funding" || conditional.some(key=>row[key as TextField]!=="")}>
      <summary>{focus("funding")}</summary>
      <div className={s.pair}>
        {field("goal",t("goal"),{type:"number",min:1,max:1e9})}
        {field("raised",t("raised"),{type:"number",min:0,max:Number(row.goal)||1e9})}
      </div>
      {field("purpose",t("purpose"),{rows:2,maxLength:300})}
      {field("until",t("until"),{type:"date"})}
      {field("campaign",t("campaign"),{type:"url",placeholder:"https://www.kickstarter.com/projects/…",maxLength:512})}
      <p className={s.note}>{focus("platforms")}</p>
      {field("paypal","PayPal.Me",{type:"url",placeholder:"https://paypal.me/…"})}
      <p className={s.note}>{focus("paypalNote")}</p>
    </details>}
    {images.length>0 && <fieldset className={s.images}>
      <legend>{ui("Schools.cover")}</legend>
      {images.map((url,index)=><button key={url} aria-label={ui("Schools.cover")+" "+(index+1)}
        type="button" aria-pressed={row.image===url} onClick={()=>change({image:row.image===url?"":url})}>
        <MediaImage alt="" src={url} unoptimized width={188} height={150}/>
        {row.image===url && <Check size={19} aria-hidden/>}
      </button>)}
    </fieldset>}
    {accountId && onBusyChange && <FocusUploads accountId={accountId} content={toContent(row)} onBusyChange={onBusyChange} onChange={patch=>{
      const update:Partial<Proposal>={};
      if("image" in patch) update.image=patch.image??"";
      if("clip" in patch) update.clip=patch.clip??"";
      if("photos" in patch) update.photos=patch.photos??[];
      change(update);
    }}/>}
    {!sources && <>
      <div className={s.gallery}>{row.photos.map(photo=><button className={s.link} type="button" key={photo} onClick={()=>change({photos:row.photos.filter(item=>item!==photo),image:row.image===photo?"":row.image})}>
        <MediaImage alt="" src={photo} unoptimized width={188} height={150}/>{ui("Organizations.removeImage")}</button>)}</div>
      {row.clip && <><video className={s.mainimg} controls playsInline preload="none" src={row.clip}/><button type="button" className={s.link} onClick={()=>change({clip:""})}>{ui("Apps.delete")} · {ui("Schools.video")}</button></>}
    </>}
    {field("vimeo","Vimeo",{type:"url",placeholder:"https://vimeo.com/…",maxLength:512,list:"focus-videos"})}
    <datalist id="focus-videos">{sources?.videos?.map(url=><option key={url} value={url}/>)}</datalist>
    <details className={s.info} open={Boolean(row.city||row.country||row.language||row.genre||row.year||row.minutes||row.credits)}>
      <summary>{ui("WebsiteSync.details")} · {ui("OptionalMedia.optional")}</summary>
      <div className={s.pair}>
      {field("city",ui("profile.fieldCity"))}
      {field("country",ui("profile.fieldCountry"))}
      {field("language",ui("ManagedServices.language"))}
      {(isProject || row.kind==="film") && <>
        {field("genre",ui("profile.labelGenre"))}
        {field("year",ui("profile.labelYear"),{type:"number",min:1888,max:2100})}
        {field("minutes",ui("Ui.text_956ba2f5f97188")+" (min)",{type:"number",min:1,max:1440})}
      </>}
    </div>
      {field("credits",ui("CompanyVideos.credits"),{rows:2,maxLength:500})}
    </details>
  </>;
}

export function Story({content:c, author, full=false}: {content:Partial<FocusContent>;author:string;full?:boolean}) {
  const focus = useTranslations("Focus"), t = useTranslations("FocusDesk"), ui = useTranslations();
  const locale = useLocale();
  const reel = vimeoShowreel(c.vimeo);
  const campaign = c.campaign && focusCampaign(c.campaign);
  const paypal = c.paypal && focusPayPal(c.paypal);
  const role = c.need && Object.hasOwn(ROLE_BY_ID,c.need) ? ROLE_BY_ID[c.need] : undefined;
  const items = [
    [ui("Organizations.city"), [c.city,c.country].filter(Boolean).join(", ")],
    [ui("ManagedServices.language"), c.language], [ui("profile.labelGenre"), c.genre],
    [ui("profile.labelYear"), c.year], [ui("Ui.text_956ba2f5f97188"), c.minutes && c.minutes+" min"],
    [ui("CompanyVideos.credits"),c.credits],
    [t("need"),role && taxonomyLabel(role.label,ui)], [ui("jobs.filterPay"),c.pay && focus("pay."+c.pay)],
    [t("goal"), c.goal?.toLocaleString(locale)],[t("raised"),c.raised?.toLocaleString(locale)],
    [t("purpose"),c.purpose], [t("until"),c.until],
  ].filter(([,value])=>value!==undefined && value!=="" && value!==null);
  return <section className={s.story}>
    {full ? <FocusMedia title={c.title || t("story")} image={c.image} photos={c.photos} clip={c.clip} vimeo={c.vimeo}/> :
      c.image && <MediaImage src={c.image} unoptimized className={s.mainimg} alt="" width={1000} height={540}/>}
    <div className={s.kicker}>{c.kind ? focus("kind."+c.kind) : ui("Apps.formatting.preview")}</div>
    <h2>{c.title || t("story")}</h2>
    {c.intro && <p>{c.intro}</p>}
    <div className={s.note}>{[author,c.phase && focus("phase."+c.phase)].filter(Boolean).join(" · ")}</div>
    {full && <>
      <div className={s.text}>{c.body}</div>
      {reel && <p className={s.note}>{reel.href}</p>}
      {items.length>0 && <dl>{items.map(([key,value])=><div key={key} className="contents"><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
      {(c.goal || c.raised!=null || campaign || paypal) && <p className={s.note}>{focus("estimate")}</p>}
      {campaign && <p>{t("campaign")} · <a target="_blank" rel="noopener noreferrer" href={campaign}>{campaign}</a></p>}
      {paypal && <p>{focus("paymentProvider")} · <a target="_blank" rel="noopener noreferrer" href={paypal}>{paypal}</a></p>}
      {paypal && <p className={s.note}>{focus("paypalNote")}</p>}
    </>}
  </section>;
}
