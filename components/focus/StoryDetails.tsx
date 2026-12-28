import {useLocale,useTranslations} from "next-intl";
import {ArrowUpRight, Award, BriefcaseBusiness, Plus, Ticket, X} from "lucide-react";
import type {FocusFact} from "@/lib/focus";
import {MAX_FOCUS_FACTS,parseFocusFacts} from "@/lib/focus-facts";
import {normalizeFocusExternal} from "@/lib/focus-references";
import s from "./StoryDetails.module.css";

const types = ["award","agency","screening"] as const;
const icons = {award:Award,agency:BriefcaseBusiness,screening:Ticket};

export function StoryDetails({facts,onChange}:{facts:FocusFact[];onChange:(rows:FocusFact[])=>void}) {
  const t=useTranslations("FocusFacts"), ui=useTranslations();
  function update(index:number, patch:Partial<FocusFact>) {
    onChange(facts.map((row,i)=>i===index ? {...row,...patch}:row));
  }
  return <fieldset className={s.editor}>
    <legend>{t("more")} <span>· {ui("OptionalMedia.optional")}</span></legend>
    <div className={s.choices}>{types.map(type=>{
      const Icon=icons[type];
      return <button key={type} type="button" data-add-fact={type} disabled={facts.length>=MAX_FOCUS_FACTS}
        onClick={()=>onChange([...facts,{type,name:""}])}>
        <Icon size={17} aria-hidden/>{t(type)}<Plus size={16} aria-hidden/>
      </button>;
    })}</div>
    {facts.map((row,index)=>{
      const {type}=row, show=type==="screening";
      const invalid=row.url?.trim() && !normalizeFocusExternal(row.url);
      return <fieldset key={type+index} className={s.row}>
        <legend>{t(type)} · {index+1}</legend>
        <button aria-label={ui("FocusStory.remove")+" · "+t(type)+" "+(index+1)} className={s.remove}
          type="button" onClick={()=>onChange(facts.filter((_,i)=>index!==i))}><X size={18} aria-hidden/></button>
        <label>{ui(show?"Organizations.venue":"profile.fieldName")} *
          <input dir="auto" required maxLength={140} pattern=".*\S.*" value={row.name} onChange={e=>update(index,{name:e.target.value})}/>
        </label>
        <label>{t(type+"Detail")}
          <input dir="auto" maxLength={200} value={row.detail??""} onChange={e=>update(index,{detail:e.target.value})}/>
        </label>
        {type==="award" && <>
          <label>{ui("FocusLinks.category")}
            <select value={row.result??""} onChange={e=>update(index,{result:(e.target.value||undefined) as FocusFact["result"]})}>
              <option value="">—</option>
              {["winner","nominee","selection"].map(value=><option key={value} value={value}>{t(value)}</option>)}
            </select>
          </label>
          <label>{ui("profile.labelYear")}
            <input inputMode="numeric" maxLength={4} pattern="(18(8[89]|9[0-9])|19[0-9]{2}|20[0-9]{2}|2100)" value={row.date??""}
              onChange={e=>update(index,{date:e.target.value})}/>
          </label>
        </>}
        {show && <>
          <label>{t("date")} *<input type="date" required value={row.date??""} onChange={e=>update(index,{date:e.target.value})}/></label>
          <label>{t("time")}<input type="time" value={row.time??""} onChange={e=>update(index,{time:e.target.value})}/></label>
        </>}
        <label className={s.wide}>{show?t("tickets"):ui("Organizations.website")}
          <input dir="ltr" type="url" maxLength={512} placeholder={ui("setup.copy40")} value={row.url??""} aria-invalid={!!invalid}
            ref={node=>{node?.setCustomValidity(invalid ? ui("FocusLinks.invalid"):"");}}
            onChange={e=>update(index,{url:e.target.value})}/>
          {invalid && <span role="alert">{ui("FocusLinks.invalid")}</span>}
        </label>
      </fieldset>;
    })}
  </fieldset>;
}

export function StoryFacts({facts}:{facts?: FocusFact[]}) {
  const t=useTranslations("FocusFacts"),locale=useLocale();
  const rows=parseFocusFacts(facts);
  if (!rows?.length) return null;
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"});
  return <div className={s.facts}>{types.map(type=>{
    const group=rows.filter(f=>f.type===type);
    if (!group.length) return null;
    if(type==="screening") group.sort((a,b)=>(a.date!+ (a.time??"")).localeCompare(b.date!+ (b.time??"")));
    const Icon=icons[type];
    return <section key={type}>
      <h3><Icon aria-hidden size={19}/>{t(type)}</h3>
      <ul>{group.map(({name,detail,url,result,date:day,time},index)=><li key={index}>
        <div>
          {result && <small>{t(result)}</small>}
          <strong dir="auto">{name}</strong>
          {detail && <span dir="auto">{detail}</span>}
          {url && <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
            {type==="screening" && t("tickets")+" · "}<bdi>{new URL(url).hostname}</bdi> <ArrowUpRight size={15} aria-hidden/>
          </a>}
        </div>
        {day && <time dateTime={day+(time?"T"+time:"")}>
          {type==="screening"?date.format(new Date(day)):day}{time && " · "+time}
        </time>}
      </li>)}</ul>
    </section>;
  })}</div>;
}
