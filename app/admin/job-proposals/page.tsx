"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { COUNTRY_CODES } from "@/lib/places/countries";
import { compensation, permissions, type JobStatus, type Proposal } from "@/lib/external-jobs";

const endpoint = "/api/admin/job-proposals";
const input = "mt-1 block min-h-11 w-full min-w-0 rounded border border-border bg-bg-primary px-3 text-base text-text-primary";
const button = "min-h-11 rounded border border-border px-4 py-2 text-sm font-bold disabled:opacity-50";
const primary = button+" bg-gold text-bg-primary";
const statusLabels: Record<JobStatus,string> = {
  pending:"ProjectReview.pending", approved:"OfferModeration.statuses.approved", rejected:"OfferModeration.statuses.rejected",
  hidden:"ManagedServices.inactive", revoked:"ExternalJobs.revoked", expired:"Ui.text_8e93f2e8507d3d",
};
type Result = { proposals: Proposal[]; more: boolean; actor: string };

export default function JobProposals() {
  const t = useTranslations(), locale = useLocale();
  const [pending,setPending] = useState(true);
  const [page,setPage] = useState(0);
  const [version,setVersion] = useState(0);
  const [queue,setQueue] = useState<Result | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(false);
  const countries = new Intl.DisplayNames(locale,{type:"region"});
  const today = new Date().toISOString().slice(0,10);

  useEffect(()=>{
    const controller = new AbortController();
    fetch(endpoint+`?page=${page}&pending=${pending?1:0}`,{signal:controller.signal,cache:"no-store"})
      .then(async res=>{
        if(!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setQueue(data);
      }).catch(()=>{if(!controller.signal.aborted) setError(t("System.requestFailed"));});
    return ()=>controller.abort();
  },[page,pending,version,t]);

  function reload(nextPage = page, nextPending = pending) {
    setError(""); setSaved(false); setQueue(null);
    setPage(nextPage); setPending(nextPending); setVersion(v=>v+1);
  }

  async function send(event:FormEvent<HTMLFormElement>, row?:Proposal) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if(!row) data.last_checked_at = new Date(String(data.last_checked_at)).toISOString();
    setBusy(true); setError(""); setSaved(false);
    try {
      const body = row ? {...data,id:row.id,revision:row.revision} : data;
      const response = await fetch(endpoint,{method:row?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result = await response.json();
      if(!response.ok) {setError(result.error || t("System.requestFailed"));return;}
      form.reset(); reload(0); setSaved(true);
    } catch {setError(t("System.requestFailed"));} finally {setBusy(false);}
  }

  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 [overflow-wrap:anywhere]">
    <Link className="text-gold" href="/admin?tab=listings">← {t("setup.copy99")}</Link>
    <p className="text-sm font-semibold text-gold">{t("ExternalJobs.desk")}</p>
    <h1 className="font-display text-3xl">{t("ExternalJobs.queue")}</h1>
    <details className="rounded border border-border bg-bg-secondary p-4">
      <summary className="cursor-pointer font-semibold text-gold">{t("ExternalJobs.new")}</summary>
      <form onSubmit={e=>send(e)}>
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4 text-sm sm:grid-cols-2">
          <label>{t("projects.colTitle")}<input className={input} name="title" required maxLength={160}/></label>
          <label>{t("ExternalJobs.employer")}<input className={input} name="employer" required maxLength={160}/></label>
          <label>{t("creators.filterCountry")}<select className={input} name="country" defaultValue="" required>
            <option value="" disabled>—</option>
            {COUNTRY_CODES.map(code=>({code,name:countries.of(code)??code})).sort((a,b)=>a.name.localeCompare(b.name,locale)).map(c=><option value={c.code} key={c.code}>{c.name}</option>)}
          </select></label>
          <label>{t("AdminReview.fields.city")}<input className={input} name="city" required maxLength={120}/></label>
          <label>{t("OrganizationBrowser.source")} · {t("ExternalJobs.protocol")}<input className={input} name="source_url" type="url" required maxLength={1500}/></label>
          <label>{t("ExternalJobs.sourceKey")}<input className={input} name="source_key" maxLength={160}/></label>
          <label>{t("ExternalJobs.apply")} · {t("ExternalJobs.protocol")}<input className={input} name="apply_url" type="url" required maxLength={1500}/></label>
          <label>{t("jobs.filterPay")}<select className={input} name="pay" defaultValue="unknown">
            {compensation.map(k=><option value={k} key={k}>{t("ExternalJobs."+k)}</option>)}
          </select></label>
          <label>{t("ExternalJobs.checked")}<input className={input} type="datetime-local" name="last_checked_at" required/></label>
          <label>{t("ExternalJobs.deadline")} · {t("ExternalJobs.zone")}<input className={input} type="date" name="deadline" min={today} required/></label>
          <label>{t("ExternalJobs.permission")}<select className={input} name="permission" defaultValue="required">
            {permissions.map(k=><option value={k} key={k}>{t("ExternalJobs."+k)}</option>)}
          </select></label>
          <label>{t("ExternalJobs.evidence")}<input className={input} name="evidence" maxLength={500} minLength={5}/></label>
          <button className={primary}>{t("OfferModeration.submit")}</button>
        </fieldset>
      </form>
    </details>
    <div className="flex flex-wrap gap-2">
      {[true,false].map(filter=><button type="button" key={String(filter)} aria-pressed={filter===pending} className={button+" aria-pressed:text-gold"}
        onClick={()=>reload(0,filter)}>{t(filter?"ProjectReview.pending":"common.all")}</button>)}
      <button className={button} onClick={()=>reload()}>{t("AdminReview.reload")}</button>
    </div>
    {error && <p role="alert" className="sticky top-20 z-10 border border-border bg-bg-secondary p-3 text-gold">{error}</p>}
    {saved && <p role="status">{t("ExternalJobs.saved")}</p>}
    {!queue && !error && <p>{t("common.loading")}</p>}
    {queue && !queue.proposals.length && <p>{t("ExternalJobs.empty")}</p>}
    {queue?.proposals.map(row=>{
      const status = (row.status==="pending"||row.status==="approved") && row.deadline<today ? "expired" : row.status;
      return <article key={row.id+row.revision} className="space-y-3 border-t border-border py-4">
        <p className="text-sm text-text-muted">{t(statusLabels[status])} · {t("ExternalJobs.desk")} · {row.created_by_agent?t("ExternalJobs.agent"):row.created_by} · {row.source_key}</p>
        <h2 className="text-xl font-bold">{row.title} · {row.employer}</h2>
        {row.trade && <p className="text-sm [overflow-wrap:anywhere]"><bdi>{row.trade}</bdi> · <bdi>{row.language}</bdi> · <bdi>{row.review_note}</bdi></p>}
        <p>{row.city}, {countries.of(row.country)} · <strong className={row.pay==="unpaid"?"text-gold":""}>{t("ExternalJobs."+row.pay)}</strong></p>
        <p className="text-sm">{t("ExternalJobs.checked")} {new Date(row.last_checked_at).toLocaleString(locale)} · {t("ExternalJobs.deadline")} {new Date(row.deadline).toLocaleDateString(locale,{timeZone:"UTC"})} {t("ExternalJobs.zone")}</p>
        <p>{t("ExternalJobs."+row.permission)} {row.evidence && " · "+row.evidence}</p>
        {(["source_url","apply_url"] as const).map(field=><a key={field} href={row[field]} className="block text-sm text-gold underline" target="_blank" rel="noopener noreferrer">
          {t(field==="source_url"?"OrganizationBrowser.source":"ExternalJobs.apply")} · {row[field]} ↗</a>)}
        <details><summary className="cursor-pointer text-sm">{t("AdminListingFreshness.views.events")}</summary>
          <ol>{row.job_proposal_log.slice().sort((a,b)=>a.revision-b.revision).map(log=><li key={log.revision} className="mt-2 text-sm">
            {new Date(log.happened_at).toLocaleString(locale)} · {t(statusLabels[log.status])} · {log.actor} {log.status!=="pending"&&log.status!=="expired"&&" · "+log.reason}
          </li>)}</ol>
        </details>
        {status==="pending" && queue.actor===row.created_by && <p>{t("ExternalJobs.second")}</p>}
        {(status==="pending"||status==="approved"||status==="hidden") &&
          <ReviewForm row={row} canApprove={queue.actor!==row.created_by} busy={busy} submit={e=>send(e,row)}/>}
      </article>;
    })}
    <div className="flex gap-4">
      {page>0 && <button className={button} onClick={()=>reload(page-1)}>{t("setup.copy99")}</button>}
      {queue?.more && <button className={button} onClick={()=>reload(page+1)}>{t("setup.copy102")}</button>}
    </div>
  </main>;
}

function ReviewForm({row,canApprove,busy,submit}:{row:Proposal;canApprove:boolean;busy:boolean;submit:(e:FormEvent<HTMLFormElement>)=>void}) {
  const t=useTranslations();
  const [action,setAction]=useState("");
  return <form onSubmit={submit}>
    <fieldset className="grid min-w-0 gap-3 text-sm sm:grid-cols-2" disabled={busy}>
      <label>{t("Places.status")}<select className={input} required name="action" value={action} onChange={e=>setAction(e.target.value)}>
        <option value="" disabled>—</option>
        {row.status==="pending"&&canApprove&&<option value="approve">{t("OfferModeration.approve")}</option>}
        {row.status==="pending"&&<option value="reject">{t("OfferModeration.reject")}</option>}
        {row.status==="approved"&&<option value="hide">{t("OfferModeration.hide")}</option>}
        <option value="revoke">{t("ExternalJobs.revoke")}</option>
      </select></label>
      {action&&<label>{t("OfferModeration.reasonLabel")}<input className={input} required name="reason" minLength={5} maxLength={500}/></label>}
      {action==="approve" && row.permission==="required" && <label>{t("ExternalJobs.evidence")}<input className={input} required name="evidence" minLength={5} maxLength={500}/></label>}
      {action==="approve" && <label className="flex items-center gap-2"><input type="checkbox" name="verified" value="yes" required/>{t("ExternalJobs.check")}</label>}
      {action && <button className={primary}>{t("VerificationReview.approve")}</button>}
    </fieldset>
  </form>;
}
