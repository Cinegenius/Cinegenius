"use client";

import { useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Download, FolderOpen, X } from "lucide-react";
import { CrewNeeds, EditKinds, Interview, draftRoles, storyDefaults } from "./StoryFields";
import { StoryDetails, StoryFacts } from "./StoryDetails";
import FocusUploads from "./FocusUploads";
import ReferenceEditor, { ReferencePreview } from "./ReferenceEditor";
import { focusContentFits, parseFocusReferences, type FocusReference } from "@/lib/focus-references";
import MediaImage from "@/components/MediaImage";
import FocusMedia from "./FocusMedia";
import ListingCard from "./ListingCard";
import {focusCard} from "@/lib/focus-browse";
import {
  FOCUS_PHASES, focusByline, focusHasProject, focusKinds, focusNeeds, focusQuestions,
  type FocusContent, type FocusFact, type FocusSources, type FocusScreenplayAudience,
} from "@/lib/focus";
import { focusCalendarDate, parseFocusFacts } from "@/lib/focus-facts";
import { parseFocusContent, publicFocusVideo } from "@/lib/focus-server-validation";
import { focusCampaign, focusPayPal } from "@/lib/focus-links";
import { ROLE_BY_ID } from "@/lib/filmRoles";
import { taxonomyLabel } from "@/lib/departments";
import s from "./Desk.module.css";

export { chooseKind } from "./StoryFields";

const empty = {
  screenplay:"", screenplayAudience:"private" as FocusScreenplayAudience,
  application:false, videoFirst:false, expertise:"", availableFor:"",
  sections:{} as NonNullable<FocusContent["sections"]>,
  ...storyDefaults, facts:[] as FocusFact[],
  references: [] as FocusReference[], photos: [] as string[], clip: "", kind: "", title: "", intro: "", body: "", image: "", vimeo: "", phase: "", need: "", pay: "",
  goal: "", raised: "", purpose: "", campaign: "", paypal: "", until: "", city: "", country: "",
  language: "", genre: "", year: "", minutes: "", credits: "", projectId: "", step: 1,
};
export type Proposal = typeof empty;
type Change = (patch: Partial<Proposal>) => void;
type TextField = Exclude<keyof Proposal, "step" | "photos" | "references" | "kinds" | "answers" | "extraNeeds" | "facts" | "sections" | "application" | "videoFirst">;

export function proposal(content?: Partial<FocusContent>, projectId = ""): Proposal {
  const result = {...empty, projectId};
  if (content) {
    for (const key of Object.keys(content) as (keyof FocusContent)[]) {
      if (key==="application" || key==="videoFirst") {result[key]=content[key]===true;continue;}
      if (key==="screenplayAudience") {result.screenplayAudience=content.screenplayAudience??"private";continue;}
      if (key==="sections") {result.sections=content.sections??{};continue;}
      if (key==="kinds" || key==="needs" || key==="answers" || key==="facts") continue;
      if (key==="references") result.references=parseFocusReferences(content.references) ?? [];
      else if (key==="photos") result.photos=content.photos || [];
      else if (Object.hasOwn(empty, key)) result[key] = String(content[key] ?? "");
    }
    if (content.videoFirst && content.body===content.intro) result.body="";
    result.kinds=focusKinds(content);
    result.extraNeeds=focusNeeds(content).slice(1);
    result.answers=content.answers??{};
    result.facts=content.facts??[];
  }
  return result;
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

const numeric = ["year","minutes","goal","raised"];
const conditional = ["goal","raised","purpose","campaign","paypal","until"];

// Keep hidden answers in the private draft only, never in the review or approved copy.
export function toContent(row: Proposal): FocusContent {
  const isProject=focusHasProject(row.kinds);
  const film=isProject || row.kinds.includes("film");
  const allowed = Object.entries(row).filter(([key, value]) => {
    if (typeof value !== "string" || !value.trim() || key === "projectId") return false;
    if (key==="screenplay" || key==="screenplayAudience") return row.kinds.includes("script") && !!row.screenplay;
    if (key==="expertise" || key==="availableFor") return row.application;
    if (conditional.includes(key)) return isProject;
    if (["genre","year","minutes"].includes(key)) return film;
    if (["phase","need","pay"].includes(key)) return isProject && (key !== "pay" || !!row.need);
    return true;
  });
  const values:Record<string,unknown> = Object.fromEntries(allowed.map(([k,v]) => [k, numeric.includes(k) ? Number(v) : String(v).trim()]));
  if (row.application) values.application=true;
  if (row.videoFirst) values.videoFirst=true;
  const sections=row.kinds.flatMap(kind=>{
    const section=row.sections[kind]?.trim();
    return section && kind!=="self" ? [[kind,section]] : [];
  });
  if (sections.length) values.sections=Object.fromEntries(sections);
  if (row.kinds.length>1) values.kinds=row.kinds;
  if (row.facts.length) values.facts=parseFocusFacts(row.facts)??row.facts;
  if (isProject && row.need && row.extraNeeds.length) values.needs=draftRoles(row);
  const answers=focusQuestions(row.kinds).flatMap(id=>{
    const answer=row.answers[id]?.trim();
    return answer ? [[id,answer]] : [];
  });
  if (answers.length) values.answers=Object.fromEntries(answers);
  if (row.references.length) values.references=parseFocusReferences(row.references) ?? row.references;
  if (row.photos.length) values.photos=row.photos;
  if (values.vimeo) values.vimeo = publicFocusVideo(values.vimeo) ?? values.vimeo;
  if (values.paypal) values.paypal = focusPayPal(row.paypal) ?? values.paypal;
  if (values.campaign) values.campaign = focusCampaign(row.campaign) ?? values.campaign;
  return {...values, title:row.title.trim(), intro:row.intro.trim(), body:row.body.trim() || (row.videoFirst ? row.intro.trim() : "")} as FocusContent;
}

export function validProposal(row: Proposal) {
  const content=toContent(row);
  return focusContentFits(content) && !!parseFocusContent(content);
}

export function ListingPreview({content,author}:{content:FocusContent;author:string}) {
  const t=useTranslations();
  const [discover,setDiscover]=useState(false);
  if(!content.kind) return null;
  // Form inputs can still be incomplete. Only project the fields a visitor would see.
  const item=focusCard({
    ...content, vimeo:publicFocusVideo(content.vimeo) ?? undefined, id:"", author, highlight:false, title:content.title || t("profile.labelTitle"),
    facts:content.facts?.filter(fact=>fact.type!=="screening" || focusCalendarDate(fact.date??"")),
    needs:content.needs?.filter(role=>role.need && role.pay),
  },need=>taxonomyLabel(ROLE_BY_ID[need]?.label??need,t));
  const hasVariants=item.kind==="funding" || item.kind==="self" || item.support || item.previews?.[item.kind] ||
    (item.kind==="film" && item.image);
  const general=!!hasVariants && discover;
  return <section className={s.listingPreview} data-listing-preview="">
    <h2>{t("FocusDesk.listingPreview")}</h2>
    {hasVariants && <div role="group" className={s.previewOptions} aria-label={t("FocusDesk.listingPreview")}>
      <button type="button" aria-pressed={!general} onClick={()=>setDiscover(false)}>{t("Focus.kind."+item.kind)}</button>
      <button type="button" aria-pressed={general} onClick={()=>setDiscover(true)}>{t("Focus.discover")}</button>
    </div>}
    <ListingCard key={item.image} item={item} tab={!general && item.kind==="funding"?"funding":"discover"}
      filters={general?undefined:{kind:item.kind}}/>
  </section>;
}

function VimeoField({value, required, change, videos}: {
  value:string; required:boolean; change:Change; videos?:string[];
}) {
  const t=useTranslations();
  const id=useId();
  const [attempted,setAttempted]=useState(false);
  const direct=t("FocusShow.vimeoDirect",{links:t("FocusLinks.title")});
  const hint=required ? direct : direct+" "+t("FocusShow.vimeoOptional");
  const missing=required && !value.trim();
  const invalidLink=!!value.trim() && !publicFocusVideo(value.trim());
  const error=missing ? t("FocusShow.videoRequired") : invalidLink ? hint : "";
  const showError=invalidLink || (attempted && missing);
  return <div className={s.field}>
    <label htmlFor={id}>{t("Ui.text_a7a93fd1930a61")}{required && " *"}</label>
    <input id={id} name="vimeo" dir="ltr" inputMode="url" maxLength={512} required={required}
      list={id+"-videos"} placeholder="https://vimeo.com/123456789" value={value}
      aria-invalid={showError} aria-describedby={id+"-hint"}
      ref={input=>{input?.setCustomValidity(error);}}
      onChange={event=>change({vimeo:event.target.value})}
      onInvalid={event=>{
        setAttempted(true);
        const input=event.currentTarget;
        if(input.form?.querySelector("input:invalid, textarea:invalid, select:invalid")!==input) return;
        // Show the inline hint without a tooltip covering it. The browser may also focus a later error.
        event.preventDefault();
        requestAnimationFrame(()=>{
          if(!input.isConnected || input.validity.valid) return;
          input.focus({preventScroll:true});
          input.scrollIntoView({block:"center",behavior:"instant"});
        });
      }}/>
    <small id={id+"-hint"} className={s.note}>{showError ? error : hint}</small>
    <datalist id={id+"-videos"}>{videos?.map(url=><option key={url} value={url}/>)}</datalist>
  </div>;
}

function CoverChoices({row,change,images}:{row:Proposal;change:Change;images:string[]}) {
  const t=useTranslations();
  const choices=[...new Set([...row.photos,...images])];
  const cover=row.image || row.photos[0];
  function remove(url:string) {
    const photos=row.photos.filter(photo=>photo!==url);
    change({photos,...(cover===url && {image:photos[0]??""})});
  }
  if(!choices.length) return null;
  return <fieldset className={s.images} data-cover-choices="">
    <legend>{t("Schools.cover")}</legend>
    <p className={s.note}>{t("FocusDesk.coverHint")}</p>
    <div className={s.choices}>{choices.map((url,index)=>{
      const selected=cover===url;
      return <div key={url}>
        <button aria-label={t("Schools.cover")+" "+(index+1)} type="button" aria-pressed={selected}
          onClick={()=>change({image:selected && !row.photos.includes(url) ? row.photos[0]??"" : url})}>
          <MediaImage alt="" src={url} unoptimized width={220} height={150}/>
          {selected && <span><Check size={16} aria-hidden/>{t("Schools.cover")}</span>}
        </button>
        {row.photos.includes(url) && <button type="button" aria-label={t("setup.copy0")+" "+(index+1)}
          onClick={()=>remove(url)}><X size={18} aria-hidden/></button>}
      </div>;
    })}</div>
  </fieldset>;
}

export function DeskFields({row, change, sources, originalImage, accountId, onBusyChange, inlinePreview}: {
  row: Proposal; change: Change; sources?: FocusSources; originalImage?: string; accountId?:string; onBusyChange?:(busy:boolean)=>void; inlinePreview?:ReactNode;
}) {
  const t = useTranslations("FocusDesk"), ui = useTranslations(), focus = useTranslations("Focus");
  const [source, setSource] = useState(row.projectId);
  const project = sources?.projects.find(item => item.id === source);
  const isProject=focusHasProject(row.kinds);
  const isFilm=row.kinds.includes("film");
  const screening=row.facts.some(fact=>fact.type==="screening");
  const needsVideo=row.videoFirst || (isFilm && !screening);
  const equipmentSection=row.kinds.length>1 || !!row.sections.equipment;
  const shortPitch=row.kinds.every(kind=>kind==="script" || kind==="idea");
  const images = sources ? availableImages(sources,row.projectId) : originalImage ? [originalImage] : [];
  function field(key: TextField, label: string, attrs: {rows?: number; type?: string; maxLength?: number; min?: number; max?: number; placeholder?: string} = {}) {
    const {rows, ...rest} = attrs;
    const props = {
      name:key, value:row[key], onChange:(event:React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({[key]:event.target.value}),
      required:["title","intro"].includes(key) || (key==="body" && !shortPitch && !row.videoFirst),
      maxLength:120, ...rest,
    };
    return <label className={s.field}><span>{label}{props.required && " *"}</span>
      {key==="body" && row.kind==="equipment" && !equipmentSection && <small className={s.note}>{t("equipmentHint")}</small>}
      {rows ? <textarea rows={rows} {...props}/> : <input {...props}/>}
    </label>;
  }
  return <>
    <EditKinds row={row} change={change}/>
    <div className={s.present}>
      {(["application","videoFirst"] as const).map(key=><label key={key}>
        <input name={key} checked={row[key]} type="checkbox" onChange={e=>change({[key]:e.target.checked})}/>
        {ui("FocusShow."+key)}
      </label>)}
    </div>
    {needsVideo && !row.clip && !row.vimeo && <p className={s.note}>{ui(row.videoFirst?"FocusShow.videoRequired":"FocusFacts.filmHelp")}</p>}
    {sources && (sources.projects.length > 0 || row.projectId) && (isProject || isFilm || row.kinds.includes("set") || row.projectId) && <div className={s.importRow}>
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
        setSource(""); change({projectId:"", image:sources.images.includes(row.image) || row.photos.includes(row.image) ? row.image : row.photos[0]??""});
      }}>{ui("Apps.cancel")}</button>}
    </div>}
    {shortPitch && <p className={s.hint}>{ui("FocusPdf.pitch")}</p>}
    {field("title",ui("profile.labelTitle"))}
    {field("intro",ui("profile.labelDescription"),{rows:2,maxLength:320})}
    {field("body",row.kinds.includes("self") ? focus("kind.self")+" · "+t("story") : t("story"),{rows:4,maxLength:3000})}
    {row.application && <>
      {field("expertise",ui("FocusShow.expertise"),{rows:3,maxLength:700})}
      {field("availableFor",ui("FocusShow.availableFor"),{rows:2,maxLength:700})}
    </>}
    {row.kinds.map(kind=>kind!=="self" && (row.kinds.length>1 || row.sections[kind]) &&
      <label key={kind} className={s.field}>
        <span>{focus("kind."+kind)} · {ui("OptionalMedia.optional")}</span>
        {kind==="equipment" && <small className={s.note}>{t("equipmentHint")}</small>}
        <textarea name={"section-"+kind} dir="auto" maxLength={1500} rows={3} value={row.sections[kind]??""}
          onChange={event=>change({sections:{...row.sections,[kind]:event.target.value}})}/>
      </label>)}
    {accountId && onBusyChange && <FocusUploads accountId={accountId} content={toContent(row)} onBusyChange={onBusyChange} onChange={patch=>{
      const update:Partial<Proposal>={};
      if("image" in patch) update.image=patch.image??"";
      if("screenplay" in patch) update.screenplay=patch.screenplay??"";
      if("screenplayAudience" in patch) update.screenplayAudience=patch.screenplayAudience??"private";
      if("clip" in patch) update.clip=patch.clip??"";
      if("photos" in patch) update.photos=patch.photos??[];
      change(update);
    }}/>}
    <CoverChoices row={row} change={change} images={images}/>
    {inlinePreview}
    {!sources && <>
      {row.screenplay && row.kinds.includes("script") && <div className={s.actions}>
        <ScreenplayFile url={row.screenplay} audience={row.screenplayAudience}/>
        <button type="button" className={s.link} onClick={()=>change({screenplay:"",screenplayAudience:"private"})}>{ui("FocusPdf.remove")}</button>
      </div>}
      {row.clip && <><video className={s.mainimg} controls playsInline preload="none" src={row.clip}/><button type="button" className={s.link} onClick={()=>change({clip:""})}>{ui("Apps.delete")} · {ui("Schools.video")}</button></>}
    </>}
    <VimeoField value={row.vimeo} required={needsVideo && !row.clip} change={change} videos={sources?.videos}/>
    <Interview row={row} change={change}/>
    <StoryDetails facts={row.facts} onChange={facts=>change({facts})}/>
    {isProject && <>
      <label className={s.field}>{ui("ProjectPhase.label")}
        <select value={row.phase} onChange={event=>change({phase:event.target.value})}>
          <option value="">—</option>
          {FOCUS_PHASES.map(phase=><option key={phase} value={phase}>{focus("phase."+phase)}</option>)}
        </select>
      </label>
      <CrewNeeds row={row} change={change}/>
    </>}
    {isProject && <details className={s.info} open={row.kinds.includes("funding") || conditional.some(key=>row[key as TextField]!=="")}>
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
    {accountId && <ReferenceEditor accountId={accountId} value={row.references} allowSelf={!!sources}
      onChange={references=>change({references})}/>}
    <details className={s.info} open={Boolean(row.city||row.country||row.language||row.genre||row.year||row.minutes||row.credits)}>
      <summary>{ui("WebsiteSync.details")} · {ui("OptionalMedia.optional")}</summary>
      <div className={s.pair}>
      {field("city",ui("profile.fieldCity"))}
      {field("country",ui("profile.fieldCountry"))}
      {field("language",ui("ManagedServices.language"))}
      {(isProject || isFilm) && <>
        {field("genre",ui("profile.labelGenre"))}
        {field("year",ui("profile.labelYear"),{type:"number",min:1888,max:2100})}
        {field("minutes",ui("Ui.text_956ba2f5f97188")+" (min)",{type:"number",min:1,max:1440})}
      </>}
    </div>
      {field("credits",ui("CompanyVideos.credits"),{rows:2,maxLength:500})}
    </details>
  </>;
}

function ScreenplayFile({url,audience}:{url:string;audience?:FocusScreenplayAudience}) {
  const t=useTranslations("FocusPdf");
  return <div className={s.screenplay}>
    <a className={s.link} href={url} download><Download size={18} aria-hidden/>{t("download")}</a>
    <div>{t("audience")} <strong>{t(audience??"private")}</strong></div>
    {audience && !["private","members","public"].includes(audience) && <p className={s.note}>{t("roles")}</p>}
  </div>;
}

function detailList(rows:[string,string | number | undefined][]) {
  const filled=rows.filter(([,value])=>value!=null && value!=="");
  return filled.length ? <dl>{filled.map(([label,value])=>
    <div key={label} className="contents"><dt>{label}</dt><dd dir="auto">{value}</dd></div>
  )}</dl> : null;
}

export function Story({content:c, author, full=false}: {content:Partial<FocusContent>;author:string;full?:boolean}) {
  const focus = useTranslations("Focus"), t = useTranslations("FocusDesk"), ui = useTranslations();
  const locale = useLocale();
  const reel = publicFocusVideo(c.vimeo) ?? undefined;
  const campaign = c.campaign && focusCampaign(c.campaign);
  const paypal = c.paypal && focusPayPal(c.paypal);
  const story=useTranslations("FocusStory");
  const kinds=focusKinds(c);
  const needs=focusNeeds(c);
  const cover=c.image || c.photos?.[0];
  const fundingText=kinds.includes("funding") && c.sections?.funding?.trim();
  const byline=[focusByline(c.title,author,locale),c.phase && focus("phase."+c.phase)].filter(Boolean).join(" · ");
  const questions=focusQuestions(kinds).filter(id=>c.answers?.[id]?.trim());
  const items = full && detailList([
    [ui("Organizations.city"), [c.city,c.country].filter(Boolean).join(", ")],
    [ui("ManagedServices.language"), c.language], [ui("profile.labelGenre"), c.genre],
    [ui("profile.labelYear"), c.year], [ui("Ui.text_956ba2f5f97188"), c.minutes && c.minutes+" min"],
    [ui("CompanyVideos.credits"),c.credits],
  ]);
  const funding = full && detailList([
    [t("goal"), c.goal?.toLocaleString(locale)],[t("raised"),c.raised?.toLocaleString(locale)],
    [t("purpose"),c.purpose?.trim()===fundingText ? undefined : c.purpose], [t("until"),c.until],
  ]);
  return <section className={s.story}>
    <div className={s.kicker}>{kinds.length ? kinds.map(kind=>focus("kind."+kind)).join(" · ") : ui("Apps.formatting.preview")}</div>
    <h2 dir="auto">{c.title || t("story")}</h2>
    {c.intro && <p className={s.lead} dir="auto">{c.intro}</p>}
    {byline && <div className={s.note}>{byline}</div>}
    {!full && cover && <MediaImage src={cover} unoptimized className={s.mainimg} alt="" width={1000} height={540}/>}
    {full && <>
      {kinds.includes("script") && c.screenplay && <ScreenplayFile url={c.screenplay} audience={c.screenplayAudience}/>}
      {(c.application || c.videoFirst) && <div className={s.modes}>
        {(["application","videoFirst"] as const).map(key=>c[key] &&
          <span key={key}><Check size={15} aria-hidden/>{ui("FocusShow."+key)}</span>)}
      </div>}
      {(c.image || c.photos?.length || c.clip || reel) ? <FocusMedia title={c.title || t("story")} image={c.image} photos={c.photos} clip={c.clip} vimeo={reel} videoFirst={c.videoFirst}/> : null}
      {reel && <p className={s.note} dir="ltr">{reel}</p>}
      {c.body?.trim() && c.body.trim()!==c.intro?.trim() && <div className={s.text} dir="auto">{c.body}</div>}
      {c.application && (["expertise","availableFor"] as const).map(key=>c[key] &&
        <div key={key} className={s.answer}><h3>{ui("FocusShow."+key)}</h3><p dir="auto">{c[key]}</p></div>)}
      {kinds.map(kind=>kind!=="funding" && c.sections?.[kind]?.trim() &&
        <div key={kind} className={s.answer}><h3>{focus("kind."+kind)}</h3><p dir="auto">{c.sections[kind]}</p></div>)}
      {questions.length>0 && <section className={s.conversation}>
        <h3 className={s.kicker}>{story("questions")}</h3>
        {questions.map(id=><div className={s.answer} key={id}>
          <h4>{story("question."+id)}</h4>
          <p dir="auto">{c.answers?.[id]}</p>
        </div>)}
      </section>}
      <StoryFacts facts={c.facts}/>
      {items && <><h3>{ui("FocusFacts.more")}</h3>{items}</>}
      {needs.length>0 && <>
        <h3>{story("roles")}</h3>
        <dl>{needs.map(({need,pay})=><div key={need} className="contents">
          <dt>{taxonomyLabel(ROLE_BY_ID[need].label,ui)}</dt><dd>{focus("pay."+pay)}</dd>
        </div>)}</dl>
      </>}
      {!!c.references?.length && <ReferencePreview value={c.references}/>}
      {(fundingText || funding || campaign || paypal) && <section>
        <h3>{focus("funding")}</h3>
        {fundingText && <p className={s.text} dir="auto">{fundingText}</p>}
        {funding}
        {(c.goal || c.raised!=null || campaign || paypal) && <p className={s.note}>{focus("estimate")}</p>}
        {campaign && <p>{t("campaign")} · <a target="_blank" rel="noopener noreferrer" href={campaign}>{campaign}</a></p>}
        {paypal && <p>{focus("paymentProvider")} · <a target="_blank" rel="noopener noreferrer" href={paypal}>{paypal}</a></p>}
        {paypal && <p className={s.note}>{focus("paypalNote")}</p>}
      </section>}
    </>}
  </section>;
}
