"use client";

import Link from "next/link";
import {Aperture, ArrowLeft, ArrowRight, Bookmark, Plus, Search, SlidersHorizontal, X} from "lucide-react";
import {useTranslations,useLocale} from "next-intl";
import DirectoryChoices from "@/components/DirectoryChoices";
import {useNativeAppAppearance} from "@/lib/use-native-app-appearance";
import {useViewState} from "@/lib/use-view-state";
import {filterFocus, focusFacets, focusChoices, focusSections, inFocusSection, type FocusSection, type Facets, type FocusCard, type FocusFacet, type FocusTab} from "@/lib/focus-browse";
import {useSavedFocus} from "./FocusActions";
import Card from "./ListingCard";
import s from "./Focus.module.css";

type Marks = ReturnType<typeof useSavedFocus>;
type CardContext={tab?:FocusTab;filters?:Facets};
function Tiles({items,marks,tab,filters}:{items:FocusCard[];marks:Marks} & CardContext) {
  const compact=tab==="discover" && !filters?.kind;
  return <div className={compact && items.length<=2 ? s.shortList : s.tiles}>
    {items.map(item=><Card key={item.id} item={item} marks={marks} tab={tab} filters={filters} compact={compact}/>)}
  </div>;
}

export function HomeSpotlight({items}:{items:FocusCard[]}) {
  const marks=useSavedFocus();
  const t=useTranslations();
  const fillLastSlot=items.length%2===1;
  return <section className={"home-feed "+s.home} aria-labelledby="home-spotlight-title">
    <div className="home-row-heading">
      <h2 id="home-spotlight-title"><Aperture aria-hidden/><span>{t("Focus.title")}</span></h2>
      <Link prefetch={false} href="/spotlight">{t(items.length ? "common.viewAll" : "Focus.discover")}<ArrowRight aria-hidden size={17}/></Link>
    </div>
    {items.length>0 && <div className={s.tiles}>
      {items.map(item=><Card key={item.id} item={item} marks={marks} compact/>)}
      {fillLastSlot && <Link className={s.inviteTile} prefetch={false} href="/spotlight/einreichen">
        <span className={s.photo}><Plus aria-hidden size={46} strokeWidth={1}/></span>
        <strong>{t("FocusInvitation.title")}</strong>
        <span className={s.submit}>{t("FocusInvitation.submit")} <ArrowRight aria-hidden size={16}/></span>
      </Link>}
    </div>}
    {!fillLastSlot && <div className={s.invite}>
      <div>
        <p>{t("FocusInvitation.title")}</p>
        {!items.length && <p>{t("FocusInvitation.intro")}</p>}
      </div>
      <Link prefetch={false} href="/spotlight/einreichen">{t("FocusInvitation.submit")}<ArrowRight aria-hidden size={17}/></Link>
    </div>}
    {marks.failed && <p role="status">{t("HomeNews.savedUnavailable")}</p>}
  </section>;
}
const options={kind:"Organizations.type",phase:"ProjectPhase.label",need:"FocusDesk.need",genre:"profile.labelGenre",city:"creators.filterCity",country:"creators.filterCountry",language:"creators.filterLanguage",year:"CompanyVideos.year",minutes:"BookingRequest.duration"};
const initial={tab:"discover" as FocusSection,query:"",filters:{} as Facets,expanded:false,slide:0};
export default function FocusBrowse({items}:{items:FocusCard[]}) {
  const t=useTranslations();
  const native=useNativeAppAppearance();
  const locale=useLocale();
  const marks=useSavedFocus();
  const [view,set]=useViewState("focus-sections",initial);
  const {query,expanded,slide}=view;
  const tabs=focusSections(items);
  const tab=tabs.includes(view.tab)?view.tab:tabs[0];
  const label=(key:FocusSection)=>t(key==="discover"?"Focus.discover":key==="saved"?"HomeNews.saved":"Focus.kind."+key);
  const filters=view.filters;
  const section=items.filter(row=>inFocusSection(row,tab,marks.saved));
  const matching=query.trim()?filterFocus(section,query,{},t):section;
  const results=filterFocus(matching,"",filters);
  const optionLabel=(key:FocusFacet,value:string)=>key==="kind"||key==="phase"?t("Focus."+key+"."+value):key==="minutes"?value+" min":value;
  const active=focusFacets.flatMap(key=>key!=="kind"&&filters[key]?[{key,label:optionLabel(key,filters[key])}]:[]);
  const filterCount=active.length;
  const showHero=tab==="discover"&&!query.trim()&&!filterCount;
  const heroItems=showHero?results.filter(item=>item.highlight).slice(0,5):[];
  const slideIndex=slide%Math.max(1,heroItems.length);
  const hero=heroItems[slideIndex];
  const facets=focusChoices(matching,filters);
  const extra=facets.filter(({key})=>key!=="kind");
  const rows=results.filter(row=>row!==hero);
  const kind=tab==="discover" || tab==="saved" ? undefined : tab;
  const reset=()=>set({...initial,tab});
  return <>
    <div className={"browse-toolbar "+s.toolbar}>
      <nav aria-label={t("Focus.title")} className={s.tabs}>
        {tabs.map(key=><button key={key} aria-pressed={tab===key} onClick={()=>set({...initial,tab:key})}>
          {key==="saved"&&<Bookmark aria-hidden size={15}/>}{label(key)}</button>)}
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
      {tab!==tabs[0]&&<button className={s.action} onClick={()=>set({...initial,tab:tabs[0]})}>{label(tabs[0])} <ArrowRight size={16}/></button>}
    </section>}
    {!!rows.length && <Tiles items={rows} marks={marks} tab={tab==="funding"?"funding":"discover"} filters={{...filters,kind}}/>}
  </>;
}
