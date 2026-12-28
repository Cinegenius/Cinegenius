"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Link2, Check } from "lucide-react";
import type { FocusEntry } from "@/lib/focus";
import { focusContentFits, parseFocusReferences, type FocusReference } from "@/lib/focus-references";
import { useUnsavedForm } from "@/lib/use-form-draft";
import ReferenceEditor from "./ReferenceEditor";
import s from "./Desk.module.css";

const failureKey = "FocusDesk.error";
type Mention = {id:string; title:string; author:string; role?:string; revision:number; decision:"pending"|"accepted"|"declined"};

async function submit(accountId:string, action:"targets"|"mentions", payload:unknown) {
  const response = await fetch("/api/focus/"+action,{
    method:"POST",headers:{"X-Focus-Account":accountId,"Content-Type":"application/json"},
    cache:"no-store",signal:AbortSignal.timeout(20000),body:JSON.stringify(payload),
  });
  const result=await response.json();
  if (!response.ok) throw new Error(response.status===409?"ManagedServices.stale":
    result.code==="source_unavailable"?"FocusDesk.visibility":failureKey);
  return result;
}

function failure(cause:unknown) {
  return cause instanceof Error && ["ManagedServices.stale","FocusDesk.visibility"].includes(cause.message)
    ? cause.message : failureKey;
}

export function ManageReferences({accountId,entry,update,open,setOpen}:{
  accountId:string;entry:FocusEntry;update:(entry:FocusEntry)=>void;open:boolean;setOpen:(value:boolean)=>void;
}) {
  const ui=useTranslations();
  const [value,change]=useState<FocusReference[]>(entry.content.references??[]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const group=useRef<HTMLFieldSetElement>(null);
  const refs=parseFocusReferences(value);
  const changed=JSON.stringify(refs)!==JSON.stringify(parseFocusReferences(entry.content.references??[]));
  const fits=focusContentFits({...entry.content,references:refs});
  useUnsavedForm(open && (changed || busy));
  async function save(){
    if (group.current?.querySelector<HTMLInputElement>("input:invalid")?.reportValidity()===false) return;
    if (lock.current || !changed || !fits || !refs || !window.confirm(ui("FocusLinks.confirmChange"))) return;
    lock.current=true;
    setBusy(true);
    setError("");
    try {
      const result=await submit(accountId,"targets",{id:entry.id,revision:entry.revision,references:refs});
      if (result.entry?.id!==entry.id) throw new Error();
      update(result.entry);
    } catch (cause) { setError(failure(cause)); }
    finally {lock.current=false;setBusy(false);}
  }
  if (!open) return <button type="button" className={s.link} onClick={()=>setOpen(true)}>
    <Link2 size={17} aria-hidden/>{ui("FocusLinks.title")} · {ui("Apps.edit")}
  </button>;
  return <fieldset ref={group} disabled={busy}>
    <ReferenceEditor accountId={accountId} value={value} onChange={next=>{change(next);setError("");}}/>
    {(!fits || error || !refs) && <p role="alert">{ui(!fits?"FocusLinks.tooLarge":error||"ManagedServices.invalid")}</p>}
    <div className={s.actions}>
      <button type="button" className={s.btn} disabled={!changed || !fits || !refs} onClick={save}>{ui("profile.save")}</button>
      <button type="button" className={s.link} onClick={()=>{change(entry.content.references??[]);setError("");setOpen(false);}}>{ui("Apps.cancel")}</button>
    </div>
  </fieldset>;
}

export function ProfileMentions({accountId}:{accountId:string}) {
  const ui=useTranslations();
  const [items,setItems]=useState<Mention[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [retry,refresh]=useState(0);
  const lock=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const response=await fetch("/api/focus/mentions",{headers:{"X-Focus-Account":accountId},cache:"no-store",
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
        if(!response.ok) throw new Error();
        const body=await response.json();
        if(!Array.isArray(body.mentions)) throw new Error();
        if(!controller.signal.aborted) setItems(body.mentions);
      } catch {if(!controller.signal.aborted) setError(failureKey);}
    }
    void load();
    return ()=>controller.abort();
  },[accountId,retry]);

  async function decide(item:Mention,accept:boolean){
    if(lock.current)return;
    lock.current=true;
    setError("");
    setBusy(true);
    try {
      await submit(accountId,"mentions",{id:item.id,revision:item.revision,accept});
      setItems(previous=>previous.map(row=>row.id===item.id?{...row,decision:accept?"accepted":"declined"}:row));
    } catch(cause){setError(failure(cause));}
    finally {lock.current=false;setBusy(false);}
  }
  if(!items.length && !error) return null;
  return <section className={s.mentions}>
    <h2>{ui("FocusLinks.mentions")}</h2>
    <p className={s.note}>{ui("FocusLinks.confirmProfile")}</p>
    {error && <p role="alert">{ui(error)} <button type="button" className={s.link} onClick={()=>{setError("");setItems([]);refresh(n=>n+1);}}>{ui("Apps.retry")}</button></p>}
    {items.map(item=><div key={item.id} className={s.mention}>
      <div><Link prefetch={false} className={s.link} id={"mention-"+item.id} href={"/spotlight/"+item.id}><bdi>{item.title}</bdi><ArrowUpRight size={16} aria-hidden/></Link>
        <p className={s.note}><bdi>{item.author}</bdi>{item.role && <> · <bdi>{item.role}</bdi></>}</p>
      </div>
      <div className={s.actions}>
        <span role="status" className={s.note}>{ui(item.decision==="accepted"?"ProjectReview.approved":item.decision==="declined"?"Apps.status.rejected":"FocusDesk.status.pending")}</span>
        {item.decision!=="accepted" && <button className={s.btn} type="button" aria-describedby={"mention-"+item.id} disabled={busy} onClick={()=>decide(item,true)}><Check size={16} aria-hidden/>{ui("Contacts.accept")}</button>}
        {item.decision!=="declined" && <button className={s.link} type="button" aria-describedby={"mention-"+item.id} disabled={busy} onClick={()=>decide(item,false)}>
          {ui(item.decision==="accepted"?"OrganizationAccess.withdraw":"Contacts.reject")}
        </button>}
      </div>
    </div>)}
  </section>;
}
