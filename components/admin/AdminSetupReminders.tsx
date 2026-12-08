"use client";
import AdminBackLink from '@/components/admin/AdminBackLink';
import {fetchSetup} from "@/lib/setup-fetch";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {useUser} from "@clerk/nextjs";
import {useFormatter,useTranslations} from "next-intl";
import type {ReminderSettings} from "@/lib/setup-reminder-policy";
import type {ReminderTask} from "@/lib/setup-reminder-task";

type Account={userId:string;name:string;email:string|null;reason:string;createdAt:number;enrolled:boolean;canEnroll:boolean;task?:ReminderTask};
type Item={id:string;user_id:string;name:string;stage:number;status:string;updated_at:string};
type Payload={settings:ReminderSettings;accounts?:Account[];items?:Item[];total:number;pageSize:number;schedulerEnabled:boolean};
const input="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary p-3 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";
const button="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-40";

function NextSetupStep({task}:{task:ReminderTask}){
 const t=useTranslations("SetupReminders"),accounts=useTranslations("AdminAccounts"),ui=useTranslations();
 return <div className="mt-2 space-y-1 text-sm" data-reminder-task>
  {task.areas.length>0&&<p className="text-text-secondary">{t("taskArea")}: {task.areas.map(area=>accounts("purposes."+area)).join(" · ")}</p>}
  <p className="text-text-primary"><span className="font-medium">{t("taskHeading")}: </span>{task.messageKey?ui(task.messageKey):t("tasks."+task.action)}</p>
 </div>;
}

export default function AdminSetupReminders(){
 const t=useTranslations("SetupReminders"),{user,isLoaded}=useUser();
 const owner=isLoaded?user?.id:null;
 return owner?<AccountReminders key={owner} owner={owner}/>:<main className="site-container min-h-screen py-8"><p role="status">{t("loading")}</p></main>;
}

function AccountReminders({owner}:{owner:string}){
 const t=useTranslations("SetupReminders"),format=useFormatter();
 const [data,setData]=useState<Payload|null>(null),[draft,setDraft]=useState<ReminderSettings|null>(null);
 const [view,setView]=useState("preview"),[page,setPage]=useState(1),[reload,setReload]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setErrorKey]=useState(""),[notice,setNotice]=useState("");
 const identity=useRef<string|null>(owner),generation=useRef(0);
 useEffect(()=>{identity.current=owner;return()=>{identity.current=null;};},[owner]);
 const [dataOwner,setDataOwner]=useState<string|null|undefined>(undefined);
 const current=dataOwner===owner?data:null,currentDraft=dataOwner===owner?draft:null;
 useEffect(()=>{
  const abort=new AbortController(),run=++generation.current;
  if(!owner)return()=>abort.abort();
  fetchSetup(`/api/admin/setup-reminders?view=${view}&page=${page}`,{signal:abort.signal,cache:"no-store"})
   .then(async response=>{if(!response.ok)throw new Error();return response.json();})
   .then((payload:Payload)=>{if(identity.current!==owner||run!==generation.current)return;setData(payload);setDraft(previous=>dataOwner===owner&&previous?previous:payload.settings);setDataOwner(owner);})
   .catch(()=>{if(!abort.signal.aborted){setErrorKey("error");setData(null);}})
   .finally(()=>{if(!abort.signal.aborted)setLoading(false);});
  return()=>abort.abort();
 // dataOwner is deliberately not a refetch trigger; it only scopes preserved edits.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[owner,view,page,reload]);
 async function mutate(method:string,body:unknown){
  if(busy||!owner)return;
  const acting=owner;setBusy(true);setErrorKey("");setNotice("");
  try{
   const response=await fetchSetup("/api/admin/setup-reminders",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   if(identity.current!==acting)return;
   if(!response.ok){setErrorKey(response.status===409?"stale":response.status===400?"invalid":"error");return;}
   const payload=await response.json();if(identity.current!==acting)return;
   if(payload.settings)setDraft(payload.settings);
   setNotice("saved");refresh();
  }catch{if(identity.current===acting)setErrorKey("error");}
  finally{if(identity.current===acting)setBusy(false);}
 }
 const pages=Math.max(1,Math.ceil((current?.total??0)/20));
 function refresh(){setLoading(true);setErrorKey("");setReload(value=>value+1);}
 function changeView(value:string){setLoading(true);setErrorKey("");setView(value);setPage(1);setNotice("");if(value===view)refresh();}
 function save(event:FormEvent){event.preventDefault();if(currentDraft)void mutate("PUT",currentDraft);}
 return <main className="site-container min-h-screen pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6">
  <AdminBackLink href="/admin" className={button}>{t("back")}</AdminBackLink>
  <h1 className="mt-5 break-words text-2xl font-semibold [overflow-wrap:anywhere]">{t("title")}</h1><p className="mt-2 max-w-3xl text-text-secondary">{t("intro")}</p>
  {error&&<p role="alert" className="mt-4 text-crimson-light">{t(error)} <button type="button" className={button} onClick={()=>{if(error==="stale")setDraft(null);refresh();}}>{t("retry")}</button></p>}
  {notice&&<p role="status" className="mt-4 text-gold">{t(notice)}</p>}
  {loading&&<p role="status" className="mt-4">{t("loading")}</p>}
  {currentDraft&&<form onSubmit={save} className="my-6 rounded-xl border border-border bg-bg-secondary p-4 sm:p-6"><fieldset disabled={busy} className="min-w-0 space-y-5">
   <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={currentDraft.enabled} onChange={e=>setDraft({...currentDraft,enabled:e.target.checked})}/><span>{t("enabled")}</span></label>
   {!current?.schedulerEnabled&&<p className="text-sm text-text-muted">{t("serverPaused")}</p>}
   <div className="grid gap-4 sm:grid-cols-2"><label>{t("firstDays")}<input required type="number" min={1} max={90} className={input} value={currentDraft.first_days} onChange={e=>setDraft({...currentDraft,first_days:Number(e.target.value)})}/></label><label>{t("secondDays")}<input required type="number" min={currentDraft.first_days+1} max={180} className={input} value={currentDraft.second_days} onChange={e=>setDraft({...currentDraft,second_days:Number(e.target.value)})}/></label></div>
   <p className="text-sm text-text-muted">{t("intervalInfo")}</p>
   <details className="rounded-lg border border-border p-3"><summary className="min-h-11 cursor-pointer py-2 font-medium">{t("templates")}</summary><p className="mb-4 text-sm text-text-muted">{t("templateInfo")}</p><div className="grid gap-6 lg:grid-cols-2">{(["first","second"] as const).map(stage=><fieldset key={stage} className="min-w-0 space-y-3"><legend className="font-medium">{t(stage)}</legend><label className="block">{t("subject")}<input lang="en" required maxLength={160} className={input} value={currentDraft.templates[stage].subject} onChange={e=>setDraft({...currentDraft,templates:{...currentDraft.templates,[stage]:{...currentDraft.templates[stage],subject:e.target.value}}})}/></label><label className="block">{t("body")}<textarea lang="en" required maxLength={3000} rows={7} className={input} value={currentDraft.templates[stage].body} onChange={e=>setDraft({...currentDraft,templates:{...currentDraft.templates,[stage]:{...currentDraft.templates[stage],body:e.target.value}}})}/></label></fieldset>)}</div></details>
   <button type="submit" disabled={busy||loading} className={button+" bg-gold text-bg-primary"}>{t("save")}</button>
  </fieldset></form>}
  <section className="my-6 rounded-xl border border-border bg-bg-secondary p-4 sm:p-6">
   <div className="mb-4 flex flex-wrap gap-2"><button type="button" aria-pressed={view==="preview"} className={button+(view==="preview"?" text-gold":"")} onClick={()=>changeView("preview")}>{t("preview")}</button><button type="button" aria-pressed={view==="history"} className={button+(view==="history"?" text-gold":"")} onClick={()=>changeView("history")}>{t("history")}</button></div>
   <p className="mb-4 text-sm text-text-secondary">{t(view==="preview"?"previewInfo":"historyInfo")}</p>
   {view==="preview"&&<p className="mb-4 text-sm text-text-muted">{t("taskInfo")}</p>}
   {!loading&&current&&(view==="preview"?current.accounts:current.items)?.length===0&&<p>{t("empty")}</p>}
   {current&&view==="preview"&&<ul className="divide-y divide-border">{current.accounts?.map(account=><li key={account.userId} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><p className="font-medium">{account.name||t("unnamed")}</p><p className="text-sm text-text-secondary">{account.email}</p><p className="text-sm text-text-muted">{format.dateTime(new Date(account.createdAt),{dateStyle:"medium"})} · {t("states."+account.reason)}{account.enrolled&&account.reason==="incomplete"?" · "+t("enrolled"):""}</p>{account.task&&<NextSetupStep task={account.task}/>}</div>{account.canEnroll&&<button type="button" disabled={busy||loading} className={button} onClick={()=>mutate("POST",{action:"enroll",userId:account.userId,revision:current.settings.revision})}>{t("enroll")}</button>}</li>)}</ul>}
   {current&&view==="history"&&<ul className="divide-y divide-border">{current.items?.map(item=><li key={item.id} className="flex flex-wrap justify-between gap-3 py-4"><div className="min-w-0 [overflow-wrap:anywhere]"><p className="font-medium">{item.name||t("unnamed")}</p><p className="text-sm text-text-muted">{t(item.stage===1?"first":"second")} · {t("states."+item.status)}</p></div><p className="text-sm text-text-secondary">{format.dateTime(new Date(item.updated_at),{dateStyle:"medium",timeStyle:"short"})}</p></li>)}</ul>}
   <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p>{t("page",{page,pages})}</p><div className="flex gap-2"><button type="button" className={button} disabled={page===1||loading||busy} onClick={()=>{setLoading(true);setErrorKey("");setPage(p=>p-1);}}>{t("previous")}</button><button type="button" className={button} disabled={page>=pages||loading||busy} onClick={()=>{setLoading(true);setErrorKey("");setPage(p=>p+1);}}>{t("next")}</button></div></div>
  </section>
 </main>;
}
