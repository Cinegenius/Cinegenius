"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Link2, Plus, UserPlus, X } from "lucide-react";
import {
  FOCUS_INTERNAL_KINDS, MAX_FOCUS_REFERENCES, normalizeFocusExternal, parseFocusReferences,
  type FocusInternalKind, type FocusReference, type FocusTarget,
} from "@/lib/focus-references";
import d from "./Desk.module.css";
import s from "./ReferenceEditor.module.css";

type Kind = FocusReference["kind"];
type EditorProps = {
  accountId: string;
  value: FocusReference[];
  onChange: (next: FocusReference[]) => void;
  allowSelf?: boolean;
};

function keyOf(item: FocusReference) {
  return item.kind==="external" ? item.url : item.kind+":"+item.id;
}

function ReferenceLink({item}: {item: FocusReference}) {
  const href = item.kind==="external" ? normalizeFocusExternal(item.url)
    : "/api/focus/targets/open?"+new URLSearchParams({kind:item.kind,id:item.id});
  if(!href) return <bdi>{item.label}</bdi>;
  return <a className={s.destination} target="_blank" rel="noopener noreferrer nofollow ugc" href={href}>
    <span><bdi>{item.label}</bdi>{item.kind==="external" && <small dir="ltr">{href}</small>}</span>
    <ArrowUpRight size={16} aria-hidden/>
  </a>;
}

export function ReferencePreview({value}: {value: FocusReference[]}) {
  const t = useTranslations("FocusLinks");
  return <section className={s.preview}>
    <h3>{t("title")}</h3>
    <ul>{value.map(item=><li key={keyOf(item)}>
      <ReferenceLink item={item}/>
      <span>{t("kind."+item.kind)}{item.role && <> · <bdi>{item.role}</bdi></>}</span>
    </li>)}</ul>
    {value.some(item=>item.kind==="profile") && <p className={d.note}>{t("consentNote")}</p>}
  </section>;
}

async function loadTargets(accountId:string, kind:FocusInternalKind, query:string|null, signal:AbortSignal) {
  const params = new URLSearchParams({kind});
  if(query===null) params.set("self","1");
  else params.set("q",query);
  const response = await fetch("/api/focus/targets?"+params,{
    headers:{"X-Focus-Account":accountId}, cache:"no-store",
    signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),
  });
  if(!response.ok) throw new Error();
  const {targets} = await response.json();
  if(!Array.isArray(targets)) throw new Error();
  return (targets as FocusTarget[]).filter(item=>item?.kind===kind);
}

function SearchTargets({accountId,kind,choose}:{
  accountId:string; kind:FocusInternalKind; choose:(item:FocusTarget)=>void;
}) {
  const t=useTranslations("FocusLinks"), ui=useTranslations();
  const [query,setQuery]=useState("");
  const [attempt,retry]=useState(0);
  const [results,setResults]=useState<{query:string;attempt:number;items:FocusTarget[]|null} | null>(null);
  const term=query.trim();
  const id=useId();
  useEffect(()=>{
    if(term.length<2) return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      const items=await loadTargets(accountId,kind,term,controller.signal).catch(()=>null);
      if(!controller.signal.aborted) setResults({query:term,attempt,items});
    },300);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[term,attempt,accountId,kind]);
  const matches=results?.query===term && results.attempt===attempt ? results.items : undefined;
  return <>
    <label className={s.field}>
      {t("search")}
      <input type="search" autoComplete="off" value={query} maxLength={100} aria-describedby={id}
        onChange={event=>{if(event.target.value.trim()!==term) setResults(null);setQuery(event.target.value);}}
        onKeyDown={event=>{if(event.key==="Enter") event.preventDefault();}}/>
    </label>
    <div className={s.results} id={id} role="status">
      {term.length<2 ? t("minSearch") : matches===undefined ? ui("ManagedServices.loading") :
        matches===null ? <>{ui("FocusDesk.error")} <button type="button" className={d.link}
          onClick={()=>retry(n=>n+1)}>{ui("Apps.retry")}</button></> :
        !matches.length ? t("missing") :
        <ul>{matches.map(item=><li key={item.id}>
          <button type="button" onClick={()=>choose(item)}>
            <span><bdi>{item.label}</bdi>{item.hint && <small dir="auto">{item.hint}</small>}</span>
            <Plus size={18} aria-hidden/>
          </button>
        </li>)}</ul>}
    </div>
  </>;
}

function ExternalTarget({onAdd}: {onAdd:(item:FocusReference)=>void}) {
  const t=useTranslations("FocusLinks"), ui=useTranslations();
  const [raw,setRaw]=useState(""), [label,setLabel]=useState("");
  const url=normalizeFocusExternal(raw);
  const invalid=!!raw.trim() && !url;
  const [touched,setTouched]=useState(false);
  const message=useId();
  function add() {
    setTouched(true);
    if(url) onAdd({kind:"external",url,label:label.trim()||new URL(url).hostname});
  }
  return <div className={s.external} onKeyDown={event=>{
    if(event.key==="Enter" && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
      event.preventDefault();
      add();
    }
  }}>
    <label className={s.field}>
      {t("website")}
      <input type="url" dir="ltr" placeholder="https://…" autoComplete="off" value={raw} maxLength={512}
        aria-invalid={touched && invalid} aria-describedby={touched && invalid ? message : undefined}
        ref={element=>{
          // A partially entered address must not silently disappear on preview.
          element?.setCustomValidity(raw.trim() || label.trim() ? (url ? ui("BrowserWorkspace.addLink") : t("invalid")) : "");
        }}
        onInvalid={()=>setTouched(true)} onChange={e=>setRaw(e.target.value)}/>
    </label>
    {touched && invalid && <p id={message} role="alert">{t("invalid")}</p>}
    <label className={s.field}>
      {t("label")} · {ui("OptionalMedia.optional")}
      <input value={label} maxLength={180} placeholder={url ? new URL(url).hostname : undefined} onChange={e=>setLabel(e.target.value)}/>
    </label>
    <button type="button" className={d.link} disabled={!url} onClick={add}><Plus size={17} aria-hidden/>{ui("Contacts.add")}</button>
  </div>;
}

export default function ReferenceEditor({accountId,value,onChange,allowSelf=true}: EditorProps) {
  const t=useTranslations("FocusLinks"), ui=useTranslations();
  const [open,setOpen]=useState(false);
  const [kind,setKind]=useState<Kind>("profile");
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const self=useRef<AbortController|null>(null);
  const addButton=useRef<HTMLButtonElement>(null);
  const list=useRef<HTMLUListElement>(null);
  const groupId=useId();
  const isFull=value.length>=MAX_FOCUS_REFERENCES;
  useEffect(()=>()=>self.current?.abort(),[accountId]);
  function add(item: FocusReference) {
    if(isFull) return;
    const saved=parseFocusReferences([item])?.[0];
    if(!saved) return setError(ui("ManagedServices.invalid"));
    if(value.some(ref=>keyOf(ref)===keyOf(saved))) return setError(t("duplicate"));
    onChange([...value,saved]);
    setOpen(false);
    setError("");
    requestAnimationFrame(()=>list.current?.querySelector<HTMLInputElement>(":scope > li:last-child input")?.focus());
  }
  function choose(target:FocusTarget) {
    add({kind:target.kind,id:target.id,label:target.label});
  }
  async function addSelf() {
    if(!allowSelf || loading) return;
    setError("");
    setLoading(true);
    const request=new AbortController();
    self.current=request;
    try {
      const [item]=await loadTargets(accountId,"profile",null,request.signal);
      if(request.signal.aborted) return;
      if(item) choose(item);
      else setError(t("selfMissing"));
    } catch {
      if(!request.signal.aborted) setError(ui("FocusDesk.error"));
    } finally {
      if(!request.signal.aborted) setLoading(false);
    }
  }
  return <fieldset className={s.group} disabled={loading}>
    <legend>{t("title")} <small>· {ui("OptionalMedia.optional")}</small></legend>
    <p className={d.note}>{t("intro")}</p>
    <ul className={s.selected} ref={list}>
      {value.map((item,index)=><li key={keyOf(item)}>
        <div><small>{t("kind."+item.kind)}</small><ReferenceLink item={item}/></div>
        <label className={s.role}>
          <span>{t("role")}</span>
          <input aria-label={t("role")+" · "+item.label} maxLength={80} value={item.role??""}
            onChange={event=>onChange(value.map((ref,i)=>i===index?{...ref,role:event.target.value}:ref))}
            onKeyDown={event=>{if(event.key==="Enter") event.preventDefault();}}/>
        </label>
        <button type="button" className={s.remove} aria-label={ui("Contacts.removeShort")+" · "+item.label}
          onClick={()=>{
            setError("");
            onChange(value.filter((_,i)=>i!==index));
            requestAnimationFrame(()=>{
              const next=list.current?.querySelectorAll<HTMLButtonElement>("button");
              (next?.[Math.min(index,next.length-1)] ?? addButton.current)?.focus();
            });
          }}><X size={18} aria-hidden/></button>
      </li>)}
    </ul>
    {value.some(item=>item.kind==="profile") && <p className={d.note}>{t("consentNote")}</p>}
    {!isFull && <div className={s.actions}>
      {allowSelf && !open && <button type="button" className={d.link} onClick={addSelf}>
        <UserPlus size={17} aria-hidden/>{loading?ui("ManagedServices.loading"):t("self")}
      </button>}
      <button type="button" ref={addButton} className={d.link} aria-expanded={open} aria-controls={groupId}
        onClick={()=>{setOpen(!open);setError("");}}>
        {open?<X size={17} aria-hidden/>:<Link2 size={17} aria-hidden/>}
        {ui(open?"Apps.cancel":"BrowserWorkspace.addLink")}
      </button>
    </div>}
    <div id={groupId} hidden={!open || isFull}>
      {open && !isFull && <>
        <label className={s.field}>{t("category")}
          <select value={kind} onChange={event=>{setKind(event.target.value as Kind);setError("");}}>
            {[...FOCUS_INTERNAL_KINDS,"external"].map(key=><option key={key} value={key}>{t("kind."+key)}</option>)}
          </select>
        </label>
        {kind==="external" ? <ExternalTarget onAdd={add}/> :
          <SearchTargets key={accountId+":"+kind} accountId={accountId} kind={kind} choose={choose}/>}
      </>}
    </div>
    {isFull && <p className={d.note} role="status">{t("limit",{count:MAX_FOCUS_REFERENCES})}</p>}
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
