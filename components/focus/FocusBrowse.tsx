"use client";

import Link from "next/link";
import {useState} from "react";
import {ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, Play, Search, SlidersHorizontal} from "lucide-react";
import {useTranslations,useLocale} from "next-intl";
import MediaImage from "@/components/MediaImage";
import {useViewState} from "@/lib/use-view-state";
import {filterFocus, focusFacets, focusOptions, focusTabs, focusTabMatches, type Facets, type FocusCard, type FocusTab} from "@/lib/focus-browse";
import {FocusBookmark,useSavedFocus} from "./FocusActions";
import s from "./Focus.module.css";

type Marks = ReturnType<typeof useSavedFocus>;
function Card({item,marks,funding=false,hero=false}:{item:FocusCard;marks:Marks;funding?:boolean;hero?:boolean}) {
  const t=useTranslations("Focus");
  const locale=useLocale();
  const [broken,setBroken]=useState(false);
  const picture=item.image && !broken;
  const Heading=hero?"h2":"h3";
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const info=[item.author,item.city,item.phase&&t("phase."+item.phase),item.year].filter(Boolean).join(" · ");
  return <article className={hero?"browse-card "+s.hero:s.card} data-picture={!!picture}>
    <Link prefetch={false} href={"/spotlight/"+item.id}>
      {picture && <div className={s.photo}>
        <MediaImage src={item.image!} unoptimized alt="" fill mediaSize={hero?"detail":"thumbnail"}
          onError={()=>setBroken(true)} loading={hero?"eager":"lazy"}/>
      </div>}
      <div className={s.caption}>
        <span className={s.kicker}>{item.available && <Play size={14} aria-hidden/>}{t("kind."+item.kind)}</span>
        <Heading dir="auto">{item.title}<ArrowUpRight size={19} aria-hidden/></Heading>
        <p className={s.muted}>{info}</p>
        {(hero||!picture||item.kind!=="film") && <p dir="auto" className={s.excerpt}>{item.intro}</p>}
        {funding && item.goal && <div className={s.meter}>
          {item.raised!=null && <progress aria-label={t("funding")} value={item.raised} max={item.goal}/>}
          {item.raised!=null?euros.format(item.raised)+" / ":""}{euros.format(item.goal)} · {t("estimate")}
        </div>}
        {!funding && item.need && <p className={s.need}>{item.need}{item.pay&&" · "+t("pay."+item.pay)}</p>}
      </div>
    </Link>
    <div className={s.save}><FocusBookmark marks={marks} id={item.id} title={item.title}/></div>
  </article>;
}
function Tiles({items,marks,funding}:{items:FocusCard[];marks:Marks;funding?:boolean}) {
  return <div className={s.tiles}>{items.map(item=><Card key={item.id} item={item} marks={marks} funding={funding}/>)}</div>;
}

export function HomeSpotlight({items}:{items:FocusCard[]}) {
  const marks=useSavedFocus();
  const t=useTranslations();
  return <section className={s.home}>
    <div className={s.sectionHead}><h2>{t("Focus.title")}<span>.</span></h2>
      <Link className={s.action} href="/spotlight">{t("common.viewAll")}<ArrowRight aria-hidden size={17}/></Link></div>
    <Tiles items={items} marks={marks}/>
    {marks.failed && <p role="status">{t("HomeNews.savedUnavailable")}</p>}
  </section>;
}
const options={kind:"Organizations.type",phase:"ProjectPhase.label",need:"FocusDesk.need",genre:"profile.labelGenre",city:"creators.filterCity",country:"creators.filterCountry",language:"creators.filterLanguage",year:"CompanyVideos.year",minutes:"BookingRequest.duration"};
const labels={discover:"Focus.discover",people:"Focus.people",projects:"nav.projects",set:"Focus.kind.set",funding:"Focus.funding",cinema:"Focus.cinema",saved:"HomeNews.saved"};
const initial={tab:"discover" as FocusTab,query:"",filters:{} as Facets,expanded:false,slide:0};
export default function FocusBrowse({items}:{items:FocusCard[]}) {
  const t=useTranslations();
  const locale=useLocale();
  const marks=useSavedFocus();
  const [view,set]=useViewState("focus",initial);
  const {tab,filters,query,expanded,slide}=view;
  const section=items.filter(row=>focusTabMatches(row,tab,marks.saved));
  const results=filterFocus(section,query,filters);
  const showHero=tab==="discover"&&!query.trim()&&!Object.values(filters).some(Boolean);
  const heroItems=showHero?results.filter(item=>item.highlight).slice(0,5):[];
  const slideIndex=slide%Math.max(1,heroItems.length);
  const hero=heroItems[slideIndex];
  const facets=focusFacets.map(key=>({key,list:focusOptions(section,key)})).filter(f=>f.list.length>1);
  const groups=showHero?[
    {sectionId:"people",rows:results.filter(row=>row!==hero && ["self","company"].includes(row.kind))},
    {sectionId:"projects",rows:results.filter(row=>row!==hero && focusTabMatches(row,"projects",[]))},
    {sectionId:"cinema",rows:results.filter(row=>row!==hero && row.kind==="film")},
    {sectionId:"set",rows:results.filter(row=>row!==hero && row.kind==="set")},
  ] as const:[{sectionId:tab,rows:results}];
  const reset=()=>set({...initial,tab});
  return <>
    <div className={"browse-toolbar "+s.toolbar}>
      <select className={s.category} aria-label={t("Focus.title")} value={tab}
        onChange={e=>set({...initial,tab:e.target.value as FocusTab})}>
        {focusTabs.map(key=><option key={key} value={key}>{t(labels[key])}</option>)}
      </select>
      <nav aria-label={t("Focus.title")} className={s.tabs}>
        {focusTabs.map(key=><button key={key} aria-pressed={tab===key} onClick={()=>set({...initial,tab:key})}>
          {key==="saved"&&<Bookmark aria-hidden size={15}/>}{t(labels[key])}</button>)}
      </nav>
      <div className={s.search}><label><Search size={18} aria-hidden/>
        <input type="search" placeholder={t("search.buttonLabel")} aria-label={t("locations.landingSearch")} value={query} maxLength={120}
          onChange={e=>set({...view,query:e.target.value})}/></label>
        {!!facets.length && <button className={s.action} aria-expanded={expanded} onClick={()=>set({...view,expanded:!expanded})}>
          <SlidersHorizontal size={17} aria-hidden/>{t("locations.filterBtn")}{Object.values(filters).some(Boolean)?" · "+Object.values(filters).filter(Boolean).length:""}
        </button>}
      </div>
    </div>
    {expanded && <div className={s.filters}>
      {facets.map(({key,list})=><label key={key}>{t(options[key])}
        <select value={filters[key]||""} onChange={e=>set({...view,filters:{...filters,[key]:e.target.value}})}>
          <option value="">{t("common.all")}</option>
          {list.sort((a,b)=>a.localeCompare(b,locale,{numeric:true})).map(value=><option key={value} value={value}>
            {key==="kind"||key==="phase"?t("Focus."+key+"."+value):key==="minutes"?value+" min":value}
          </option>)}
        </select></label>)}
    </div>}
    {(query||Object.values(filters).some(Boolean))&&<button className={s.action} onClick={reset}>{t("common.resetFilters")}</button>}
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
      <div className={s.sectionHead}><h2>{t(labels[name])}<span>.</span></h2>
        {showHero&&rows.length>4&&<button className={s.action} onClick={()=>{set({...initial,tab:name});window.scrollTo({top:0})}}>{t("common.viewAll")}<ArrowRight size={17}/></button>}</div>
      <Tiles items={showHero?rows.slice(0,4):rows} marks={marks} funding={tab==="funding"}/>
    </section>:null)}
  </>;
}
