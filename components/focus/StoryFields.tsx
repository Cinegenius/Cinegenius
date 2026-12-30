"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Check, Plus, X } from "lucide-react";
import { ALL_ROLES, ROLE_BY_ID } from "@/lib/filmRoles";
import { taxonomyLabel } from "@/lib/departments";
import {
  FOCUS_KINDS, FOCUS_PAY, FOCUS_GENERAL_QUESTIONS, FOCUS_KIND_QUESTIONS, focusHasProject, focusPrimary, focusQuestions,
  type FocusKind, type FocusQuestion,
} from "@/lib/focus";
import type { Proposal } from "./DeskFields";
import s from "./Desk.module.css";

const RoleDropdown = dynamic(() => import("@/components/RoleDropdown"));
const roleIds = new Map(ALL_ROLES.map(role => [role.label, role.id]));
type Props = {row:Proposal; change:(patch:Partial<Proposal>)=>void};
type Role = {need:string;pay:string};
type Answers = Partial<Record<FocusQuestion,string>>;
export const storyDefaults = {kinds:[] as FocusKind[], answers:{} as Answers, extraNeeds:[] as Role[]};

export function chooseKind(kind:FocusKind) {
  return {kind, kinds:[kind], phase:kind==="funding" ? "finanzierung" : kind==="script" ? "script" : kind==="idea" ? "idea" : kind==="project" ? "vorbereitung" : ""};
}

export function toggleKind(row:Proposal, kind:FocusKind): Partial<Proposal> {
  const kinds=row.kinds.includes(kind) ? row.kinds.filter(value=>value!==kind) : [...row.kinds,kind];
  const primary=focusPrimary(kinds);
  return {
    kinds, kind:primary??"",
    ...(primary && !row.phase && !focusHasProject(row.kinds) && focusHasProject(kinds) && {phase:chooseKind(primary).phase}),
  };
}

export function draftRoles({need,pay,extraNeeds}:Proposal):Role[] {
  return need ? [{need,pay}, ...extraNeeds] : [];
}

export function assignRoles(roles:Role[]) {
  return {need:roles[0]?.need??"", pay:roles[0]?.pay??"", extraNeeds:roles.slice(1)};
}

// Older drafts have only kind and need/pay. Restore unfinished payment choices as empty.
export function restoreStory(row:Proposal) {
  const kinds=[...new Set(row.kinds.filter(kind=>FOCUS_KINDS.includes(kind)))];
  if(!kinds.length) kinds.push(...FOCUS_KINDS.filter(kind=>kind===row.kind));
  const answers:Answers={};
  // Keep inactive topics in this private snapshot so reselecting one restores the work.
  for(const id of focusQuestions(FOCUS_KINDS)) {
    const text=row.answers[id];
    if(typeof text==="string") answers[id]=text.slice(0,700);
  }
  const roles:Role[]=[];
  for(const item of draftRoles(row)) {
    if(!item || typeof item.need!=="string" || !Object.hasOwn(ROLE_BY_ID,item.need) || roles.some(role=>role.need===item.need)) continue;
    roles.push({need:item.need,pay:FOCUS_PAY.some(pay=>pay===item.pay) ? item.pay : ""});
    if(roles.length===12) break;
  }
  return {kind:focusPrimary(kinds)??"",kinds,answers,...assignRoles(roles)};
}

export function EditKinds({row,change}:Props) {
  const focus=useTranslations("Focus"), story=useTranslations("FocusStory");
  return <details className={s.editKinds}>
    <summary>{story("types")} <span>{row.kinds.map(kind=>focus("kind."+kind)).join(" · ")}</span></summary>
    <p className={s.note}>{story("multiple")}</p>
    <div>{FOCUS_KINDS.map(kind=>{
      const selected=row.kinds.includes(kind);
      const Icon=selected?Check:Plus;
      return <button type="button" key={kind} aria-pressed={selected} disabled={selected && row.kinds.length===1}
        onClick={()=>change(toggleKind(row,kind))}>
        <Icon size={16} aria-hidden/>{focus("kind."+kind)}
      </button>;
    })}</div>
  </details>;
}

export function Interview({row,change}:Props) {
  const story=useTranslations("FocusStory"), optional=useTranslations("OptionalMedia"), focus=useTranslations("Focus");
  const general=FOCUS_GENERAL_QUESTIONS.filter(id=>
    id==="support" || row.kinds.includes("other") || row.answers[id]!==undefined);
  function prompt(id:FocusQuestion) {
    const question=story("question."+id);
    const value=row.answers[id]??"";
    return <details key={id}>
      <summary>{question} {value.trim() && <Check size={16} aria-hidden/>}</summary>
      <textarea name={"answer-"+id} aria-label={question} dir="auto" rows={3} maxLength={700} value={value}
        onChange={event=>change({answers:{...row.answers,[id]:event.target.value}})}/>
      <small dir="ltr">{value.length} / 700</small>
    </details>;
  }
  return <fieldset className={s.interview}>
    <legend>{story("questions")} <small>· {optional("optional")}</small></legend>
    <p className={s.note}>{story("hint")}</p>
    {row.kinds.map(kind=>kind!=="other" && <div key={kind} role="group" aria-label={focus("kind."+kind)}>
      <strong>{focus("kind."+kind)}</strong>
      {FOCUS_KIND_QUESTIONS[kind].map(prompt)}
    </div>)}
    <div>
      <strong>{general.length===1 ? focus("wanted") : focus("kind.other")}</strong>
      {general.map(prompt)}
    </div>
  </fieldset>;
}

export function CrewNeeds({row,change}:Props) {
  const ui=useTranslations(), story=useTranslations("FocusStory"), focus=useTranslations("Focus");
  const {need,extraNeeds}=row;
  const roles=draftRoles(row);
  const available=useMemo(()=>{
    const chosen=new Set([need,...extraNeeds.map(item=>item.need)]);
    return [...roleIds].filter(([,id])=>!chosen.has(id)).map(([label])=>label);
  },[need,extraNeeds]);
  return <fieldset className={s.crewNeeds}>
    <legend>{story("roles")}</legend>
    {roles.map((entry,index)=>{
      const label=Object.hasOwn(ROLE_BY_ID,entry.need) ? taxonomyLabel(ROLE_BY_ID[entry.need].label,ui) : entry.need;
      return <div className={s.needRow} key={entry.need}>
        <span>{label}</span>
        <label>{ui("jobs.filterPay")} *
          <select required aria-label={label+" · "+ui("jobs.filterPay")} value={entry.pay} onChange={e=>{
            const next=roles.map((item,i)=>i===index ? {...entry,pay:e.target.value} : item);
            change(assignRoles(next));
          }}>
            <option value="">{ui("Apps.choose")}</option>
            {FOCUS_PAY.map(choice=><option key={choice} value={choice}>{focus("pay."+choice)}</option>)}
          </select>
        </label>
        <button type="button" aria-label={story("remove")+" · "+label}
          onClick={()=>change(assignRoles(roles.filter((_,i)=>i!==index)))}>
          <X size={18} aria-hidden/>
        </button>
      </div>;
    })}
    {roles.length<12 && <RoleDropdown value="" options={available} placeholder={need?story("addRole"):ui("JobsRefresh.role")}
      onChange={label=>{
        const id=roleIds.get(label);
        if(id && !roles.some(item=>item.need===id)) change(assignRoles([...roles,{need:id,pay:""}]));
      }}/>}
  </fieldset>;
}
