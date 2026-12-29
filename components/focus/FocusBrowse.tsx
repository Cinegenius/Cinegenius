"use client";

import Link from "next/link";
import {useState} from "react";
import {Aperture, ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, Play, Search, SlidersHorizontal, X} from "lucide-react";
import {useTranslations,useLocale} from "next-intl";
import MediaImage from "@/components/MediaImage";
import DirectoryChoices from "@/components/DirectoryChoices";
import {useNativeAppAppearance} from "@/lib/use-native-app-appearance";
import {useViewState} from "@/lib/use-view-state";
import {focusByline, focusKinds, focusNeeds} from "@/lib/focus";
import {cardView, filterFocus, focusFacets, focusChoices, focusShelf, focusTabs, focusTabMatches, selectedFocusKinds, type Facets, type FocusCard, type FocusFacet, type FocusTab} from "@/lib/focus-browse";
import {FocusBookmark,useSavedFocus} from "./FocusActions";
import s from "./Focus.module.css";

type Marks = ReturnType<typeof useSavedFocus>;
type CardContext={tab?:FocusTab;filters?:Facets};
function Card({item,marks,tab,filters,hero=false,showIntro=false}:{item:FocusCard;marks:Marks;hero?:boolean;showIntro?:boolean} & CardContext) {
  const t=useTranslations("Focus");
  const locale=useLocale();
  const [broken,setBroken]=useState(false);
  const kinds=focusKinds(item);
  const {active:activeKind,portrait,request,summary}=cardView(item,tab,filters);
  const funding=activeKind==="funding";
  const picture=item.image && !broken && (!item.editorial || !activeKind || portrait);
  const project=!portrait && (!activeKind || funding) ? item.editorial : undefined;
  const article="/spotlight/"+item.id;
  const profile=article+"/profil";
  const ui=useTranslations();
  const rubrics=kinds.map(kind=>t("kind."+kind));
  const roles=focusNeeds(item);
  const selected=roles.find(role=>role.need===filters?.need) ?? roles[0];
  const Heading=hero?"h2":"h3";
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const byline=portrait?focusByline(item.author,item.title,locale):focusByline(item.title,item.author,locale);
  const phase=item.phase && t("phase."+item.phase);
  const info=[portrait && item.editorial ? undefined : byline,item.city,!portrait && phase && !rubrics.includes(phase) && phase,item.year].filter(Boolean).join(" · ");
  return <article className={hero?"browse-card "+s.hero:s.card} data-picture={!!picture}>
    <Link prefetch={false} href={portrait?profile:article}>
      {picture && <div className={s.photo}>
        <MediaImage src={item.image!} unoptimized alt="" fill mediaSize={hero?"detail":"thumbnail"}
          onError={()=>setBroken(true)} loading={hero?"eager":"lazy"}/>
        {item.editorial && <span className={s.photoLabel}>{t("kind.self")} · <bdi>{item.author}</bdi></span>}
      </div>}
      <div className={s.caption}>
        <span className={s.kicker} title={rubrics.join(" · ")}>
          {item.available && <Play size={14} aria-hidden/>}
          <span>{project?t(project.project):activeKind?t("kind."+activeKind):rubrics.slice(0,2).join(" · ")}{!project && !activeKind && rubrics.length>2 && <> <bdi dir="ltr">+{rubrics.length-2}</bdi></>}</span>
        </span>
        <Heading dir="auto">{portrait?item.author:item.title}<ArrowUpRight size={19} aria-hidden/></Heading>
        {info && <p className={s.muted}>{info}</p>}
        {portrait && <span className={s.action}>{ui("profile.viewProfile")} <ArrowUpRight size={15}/></span>}
        {request && <p className={s.request}><strong>{t("wanted")}</strong> <bdi>{item.editorial?t(item.editorial.request):request}</bdi></p>}
        {!(request && funding) && (hero||showIntro||!picture||activeKind||item.kind!=="film") && <p dir="auto" className={s.excerpt}>{summary}</p>}
        {portrait && item.editorial && <p className={s.works}>{t("collection")} · <bdi>{item.editorial.book}</bdi><br/>{t("kind.script")} · <bdi>{item.editorial.screenplay}</bdi></p>}
        {funding && item.goal && <div className={s.meter}>
          {item.raised!=null && <progress aria-label={t("funding")} value={item.raised} max={item.goal}/>}
          {item.raised!=null?euros.format(item.raised)+" / ":""}{euros.format(item.goal)} · {t("estimate")}
        </div>}
        {!portrait && item.screening && <p className={s.showing}>
          <time dateTime={item.screening.date}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(item.screening.date))}</time>
          {item.screening.time && <> <bdi>{item.screening.time}</bdi></>} · <bdi>{item.screening.name}</bdi>
        </p>}
        {!portrait && !funding && selected && <p className={s.need}>
          {selected.need} · {t("pay."+selected.pay)}
          {roles.length>1 && <bdi dir="ltr" title={roles.filter(role=>role!==selected).map(role=>role.need+" · "+t("pay."+role.pay)).join(", ")}>+{roles.length-1}</bdi>}
        </p>}
      </div>
    </Link>
    {(portrait || request || funding) && <div className={s.cardActions}>
      <Link prefetch={false} href={portrait?article:profile}>{portrait?ui("FocusBlog.introduction"):ui("profile.viewProfile")} <ArrowUpRight size={15}/></Link>
      <Link prefetch={false} href={article+"/kontakt"}>{t("write")} <ArrowUpRight size={15}/></Link>
    </div>}
    <div className={s.save}><FocusBookmark marks={marks} id={item.id} title={item.title}/></div>
  </article>;
}
function Tiles({items,marks,tab,filters}:{items:FocusCard[];marks:Marks} & CardContext) {
  return <div className={s.tiles}>{items.map(item=><Card key={item.id} item={item} marks={marks} tab={tab} filters={filters}/>)}</div>;
}

export function HomeSpotlight({items}:{items:FocusCard[]}) {
  const marks=useSavedFocus();
  const t=useTranslations();
  const single=items.length===1;
  return <section className={"home-feed "+s.home} aria-labelledby="home-spotlight-title">
    <div className="home-row-heading">
      <h2 id="home-spotlight-title"><Aperture aria-hidden/><span>{t("Focus.title")}</span></h2>
      <Link prefetch={false} href="/spotlight">{t(items.length ? "common.viewAll" : "Focus.discover")}<ArrowRight aria-hidden size={17}/></Link>
    </div>
    {items.length>0 && <div className={s.tiles}>
      {items.map(item=><Card key={item.id} item={item} marks={marks} showIntro={single}/>)}
    </div>}
    <div className={s.invite}>
      <div>
        <p>{t("FocusInvitation.title")}</p>
        {!items.length && <p>{t("FocusInvitation.intro")}</p>}
      </div>
      <Link prefetch={false} href="/spotlight/einreichen">{t("FocusInvitation.submit")}<ArrowRight aria-hidden size={17}/></Link>
    </div>
    {marks.failed && <p role="status">{t("HomeNews.savedUnavailable")}</p>}
  </section>;
}
const options={kind:"Organizations.type",phase:"ProjectPhase.label",need:"FocusDesk.need",genre:"profile.labelGenre",city:"creators.filterCity",country:"creators.filterCountry",language:"creators.filterLanguage",year:"CompanyVideos.year",minutes:"BookingRequest.duration"};
const labels={discover:"Focus.discover",people:"Focus.people",projects:"nav.projects",set:"Focus.kind.set",equipment:"Focus.kind.equipment",funding:"Focus.funding",cinema:"Focus.cinema",other:"Focus.kind.other",saved:"HomeNews.saved"};
const initial={tab:"discover" as FocusTab,query:"",filters:{} as Facets,expanded:false,slide:0};
export default function FocusBrowse({items}:{items:FocusCard[]}) {
  const t=useTranslations();
  const native=useNativeAppAppearance();
  const locale=useLocale();
  const marks=useSavedFocus();
  const [view,set]=useViewState("focus",initial);
  const {query,expanded,slide}=view;
  // A previously saved multi-selection must not keep invisible filters active.
  const tab=view.tab==="people" ? "discover" : view.tab;
  const filters:Facets={...view.filters,kind:selectedFocusKinds(view.filters).at(-1),kinds:undefined};
  const tabs=focusTabs.filter(key=>key!=="people" && (key==="discover" || key==="saved" || tab===key || items.some(item=>focusTabMatches(item,key,marks.saved))));
  const section=items.filter(row=>focusTabMatches(row,tab,marks.saved));
  const matching=query.trim()?filterFocus(section,query,{},t):section;
  const results=filterFocus(matching,"",filters);
  const optionLabel=(key:FocusFacet,value:string)=>key==="kind"||key==="phase"?t("Focus."+key+"."+value):key==="minutes"?value+" min":value;
  const kinds=selectedFocusKinds(filters);
  const active=focusFacets.flatMap(key=>key!=="kind"&&filters[key]?[{key,label:optionLabel(key,filters[key])}]:[]);
  const filterCount=active.length+kinds.length;
  const showHero=tab==="discover"&&!query.trim()&&!filterCount;
  const heroItems=showHero?results.filter(item=>item.highlight).slice(0,5):[];
  const slideIndex=slide%Math.max(1,heroItems.length);
  const hero=heroItems[slideIndex];
  const facets=focusChoices(matching,filters);
  const category=facets.find(({key})=>key==="kind");
  const extra=native?facets:facets.filter(({key})=>key!=="kind");
  const groups=showHero?(["people","projects","cinema","set","equipment","other"] as const).map(sectionId=>({
    sectionId,rows:results.filter(row=>row!==hero && focusShelf(row.kind)===sectionId),
  })):[{sectionId:tab,rows:results}];
  const reset=()=>set({...initial,tab});
  return <>
    <div className={"browse-toolbar "+s.toolbar}>
      <select className={s.category} aria-label={t("Focus.title")} value={tab}
        onChange={e=>set({...initial,tab:e.target.value as FocusTab})}>
        {tabs.map(key=><option key={key} value={key}>{t(labels[key])}</option>)}
      </select>
      <nav aria-label={t("Focus.title")} className={s.tabs}>
        {tabs.map(key=><button key={key} aria-pressed={tab===key} onClick={()=>set({...initial,tab:key})}>
          {key==="saved"&&<Bookmark aria-hidden size={15}/>}{t(labels[key])}</button>)}
      </nav>
      <div className={s.search}><label><Search size={18} aria-hidden/>
        <input type="search" placeholder={t("search.buttonLabel")} aria-label={t("locations.landingSearch")} value={query} maxLength={120}
          onChange={e=>set({...view,query:e.target.value})}/></label>
        {!!extra.length && <button className={s.action} aria-expanded={expanded} aria-controls={expanded?"spotlight-filters":undefined} onClick={()=>set({...view,expanded:!expanded})}>
          <SlidersHorizontal size={17} aria-hidden/><span>{t("locations.filterBtn")}</span>
          {filterCount>0 && <b>{filterCount}</b>}
        </button>}
      </div>
    </div>
    {!native && (category || kinds.length>0) && <DirectoryChoices multiple={false} label={t(options.kind)}
      options={[...new Set([...(category?.list??[]),...kinds])].map(value=>({value,label:optionLabel("kind",value)}))}
      values={kinds} onChange={values=>set({...view,filters:{...filters,kind:values[0]}})}/>}
    {expanded && !!extra.length && <div className={native?s.filters:s.webFilters} id="spotlight-filters">
      {extra.map(({key,list})=>native?<label key={key}>{t(options[key])}
        <select value={filters[key]||""} onChange={e=>set({...view,filters:{...filters,[key]:e.target.value}})}>
          <option value="">{t("common.all")}</option>
          {list.sort((a,b)=>a.localeCompare(b,locale,{numeric:true})).map(value=><option key={value} value={value}>
            {optionLabel(key,value)}
          </option>)}
        </select></label>:<DirectoryChoices key={key} multiple={false} label={t(options[key])}
          values={filters[key]?[filters[key]]:[]}
          options={list.sort((a,b)=>a.localeCompare(b,locale,{numeric:true})).map(value=>({value,label:optionLabel(key,value)}))}
          onChange={([value=""])=>set({...view,filters:{...filters,[key]:value}})}/>)}
    </div>}
    {(query||filterCount>0)&&<div className={s.activeRow}>
      {!expanded && active.map(({key,label})=><button type="button" className={s.selection} key={key}
        aria-label={t("OrganizationBrowser.remove",{value:label})}
        onClick={()=>set({...view,filters:{...filters,[key]:""}})}>
        <span>{label}</span><X size={14} aria-hidden/>
      </button>)}
      <button className={s.action} onClick={reset}>{t("common.resetFilters")}</button>
    </div>}
    {marks.failed&&<p role="status">{t("HomeNews.savedUnavailable")}</p>}
    {hero && <div className={s.lead}>
      <Card key={hero.id} item={hero} hero marks={marks}/>
      {heroItems.length>1 && <div className={s.pager}>
        <button aria-label={t("Organizations.previous")} className={s.icon} onClick={()=>set({...view,slide:(slideIndex+heroItems.length-1)%heroItems.length})}><ArrowLeft aria-hidden/></button>
        <span aria-live="polite">{slideIndex+1} / {heroItems.length}</span>
        <button aria-label={t("Organizations.next")} className={s.icon} onClick={()=>set({...view,slide:(slideIndex+1)%heroItems.length})}><ArrowRight aria-hidden/></button>
      </div>}
    </div>}
    {!results.length && <section className={s.empty} aria-live="polite">
      {items.length||tab!=="discover"?<h2>{t(tab==="saved"&&!section.length?"HomeNews.emptySaved":"Ui.text_6df7e9f71b5f9a")}</h2>:
        <><h2>{t("FocusInvitation.title")}</h2><p>{t("FocusInvitation.intro")}</p></>}
      {tab!=="discover"&&<button className={s.action} onClick={()=>set(initial)}>{t("Focus.discover")} <ArrowRight size={16}/></button>}
    </section>}
    {groups.map(({sectionId:name,rows})=>rows.length?<section key={name} className={s.band}>
      <div className={s.sectionHead}><h2>{kinds.length?t("Focus.kind."+kinds[0]):t(labels[name])}<span>.</span></h2>
        {showHero&&rows.length>4&&<button className={s.action} onClick={()=>{set({...initial,tab:name});window.scrollTo({top:0})}}>{t("common.viewAll")}<ArrowRight size={17}/></button>}</div>
      <Tiles items={showHero?rows.slice(0,4):rows} marks={marks} tab={showHero?name:tab} filters={filters}/>
    </section>:null)}
  </>;
}
