"use client";

import Link from "next/link";
import { ManageReferences, ProfileMentions } from "./ManageReferences";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Calendar, Check, ChevronRight, Eye, Search, Sparkles } from "lucide-react";
import MediaImage from "@/components/MediaImage";
import { FOCUS_KINDS, FOCUS_STATUSES, focusKinds, type FocusCommand, type FocusEntry, type FocusStatus } from "@/lib/focus";
import { focusContentFits } from "@/lib/focus-references";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { useUnsavedForm } from "@/lib/use-form-draft";
import { DeskFields, Story, proposal, toContent, validProposal } from "./DeskFields";
import type { Send } from "./Desk";
import s from "./Desk.module.css";

const invalidKey="ManagedServices.invalid", failureKey="FocusDesk.error", sizeKey="FocusLinks.tooLarge";

function mayPreviewMedia(admin:boolean,status:FocusStatus) {
  return !admin || (status!=="archive" && status!=="no");
}

const stats = ["new","question","ok","live"] as const;
const statusLabels = {
  new:"common.newBadge", review:"VerificationReview.pending", question:"FocusDesk.status.question",
  edit:"FocusDesk.status.edit", sent:"FocusDesk.status.sent", pending:"FocusDesk.status.pending",
  ok:"ProjectReview.approved", planned:"FocusDesk.status.planned", live:"Apps.status.approved",
  no:"Apps.status.rejected",archive:"FocusDesk.status.archive",
};

export default function DeskQueue({accountId,initial,admin,selected,send,draftTitle}:{accountId:string;initial:FocusEntry[];draftTitle?:string;admin:boolean;selected?:string;send:Send}) {
  const ui=useTranslations(), focus=useTranslations("Focus");
  const {leave}=useFormNavigation();
  const [entries,setEntries]=useState(initial);
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const [kind,setKind]=useState("");
  const [current,setCurrent]=useState(selected);
  const panel=useRef<HTMLDivElement>(null);
  const visible=entries.filter(entry=>(!status || status===entry.status) && (!kind || focusKinds(entry.content).some(value=>value===kind))
    && [entry.content.title,entry.author].some(label=>label.toLowerCase().includes(query.trim().toLowerCase())));
  const row=visible.find(entry=>entry.id===current) ?? visible[0];
  // Suggest the homepage slot only during the first release decision. Reading
  // the queue never changes saved flags or bypasses either approval.
  const firstRelease=admin && row?.status==="ok" && !!row.approvedAt
    && !entries.some(entry=>entry.status==="live" || entry.status==="planned");
  function update(next:FocusEntry) {
    setEntries(rows=>rows.map(entry=>entry.id===next.id ? next : entry));
    if(status && status!==next.status) setStatus("");
    if(kind && !focusKinds(next.content).some(value=>value===kind)) setKind("");
    setCurrent(next.id);
    requestAnimationFrame(()=>panel.current?.focus());
  }
  return <>
    {admin ? <div className={s.stats}>{stats.map(id=><button type="button" key={id} aria-pressed={id===status}
      onClick={()=>leave(()=>setStatus(id===status ? "" : id))}>
      <strong>{entries.filter(e=>e.status===id).length}</strong><span>{ui(statusLabels[id])}</span>
    </button>)}</div> : draftTitle!==undefined && <div className={s.draft}>
      <div>
        <strong>{ui("FocusPdf.draft")}</strong>
        {draftTitle && <h3 dir="auto">{draftTitle}</h3>}
        <p className={s.note}>{ui("FocusPdf.next")}</p>
      </div>
      <Link href="/spotlight/einreichen" className={s.link}>{ui("FocusPdf.continue")} <ChevronRight size={18} aria-hidden/></Link>
    </div>}
    {!admin && <ProfileMentions accountId={accountId} key={accountId}/>}
    {(admin || entries.length>0 || draftTitle===undefined) && <div className={s.workspace}>
      <div>
        <div className={s.filter}>
          <label><Search size={17}/><input type="search" value={query} placeholder={ui("ManagedServices.search")} aria-label={ui("ManagedServices.search")}
            onChange={e=>{const v=e.target.value;leave(()=>setQuery(v));}}/></label>
          <select aria-label={ui("Places.status")} value={status} onChange={e=>{const v=e.target.value;leave(()=>setStatus(v));}}>
            <option value="">{ui("Places.status")} · {ui("Apps.any")}</option>
            {FOCUS_STATUSES.map(id=><option key={id} value={id}>{ui(statusLabels[id])}</option>)}
          </select>
          <select aria-label={ui("props.categoryBtn")} value={kind} onChange={e=>{const v=e.target.value;leave(()=>setKind(v));}}>
            <option value="">{ui("pricing.categoriesLabel")}</option>
            {FOCUS_KINDS.map(id=><option key={id} value={id}>{focus("kind."+id)}</option>)}
          </select>
        </div>
        <div className={s.list}>
          {visible.map(entry=><button type="button" key={entry.id} aria-pressed={entry.id===row?.id} onClick={()=>leave(()=>{
            setCurrent(entry.id);
            requestAnimationFrame(()=>panel.current?.focus());
          })}>
            {mayPreviewMedia(admin,entry.status) && entry.content.image ? <MediaImage src={entry.content.image} unoptimized alt="" width={192} height={132}/> : <span>{focus("kind."+entry.content.kind)}{entry.content.kinds && entry.content.kinds.length>1 ? " +" + (entry.content.kinds.length-1) : ""}</span>}
            <span><small>{ui(statusLabels[entry.status])}</small><b>{entry.content.title}</b>{entry.author}</span><ChevronRight size={18}/>
          </button>)}
          {!row && <p className={s.empty} role="status">{ui("Ui.text_6df7e9f71b5f9a")}</p>}
        </div>
      </div>
      <div className={s.anchor} tabIndex={-1} ref={panel}>
        {row && <Inspector accountId={accountId} key={row.id+":"+row.revision} entry={row} admin={admin} firstRelease={firstRelease} send={send} update={update}/>}
      </div>
    </div>}
  </>;
}

function Inspector({accountId,entry,admin,firstRelease,send,update}:{accountId:string;entry:FocusEntry;admin:boolean;firstRelease:boolean;send:Send;update:(entry:FocusEntry)=>void}) {
  const {status,revision,id,author,content,approvedAt,scheduledAt,profileSlug,messages}=entry;
  const t=useTranslations("FocusDesk"), ui=useTranslations(), locale=useLocale();
  const previewContent=mayPreviewMedia(admin,status) ? content : {...content,image:undefined,photos:undefined,clip:undefined,vimeo:undefined,screenplay:undefined,screenplayAudience:undefined};
  const [draft,setDraft]=useState(()=>proposal(content));
  const [dirty,setDirty]=useState(false);
  const [message,setMessage]=useState("");
  const [when,setWhen]=useState("");
  const [error,setError]=useState("");
  const [posting,setPosting]=useState(false);
  const [linking,setLinking]=useState(false);
  const [approval,setApproval]=useState(false);
  const [preview,setPreview]=useState(false);
  const initialHighlight=entry.highlight || firstRelease;
  const [highlight,setHighlight]=useState(initialHighlight);
  const form=useRef<HTMLFormElement>(null);
  const lock=useRef(false);
  const editing=admin && status==="edit";
  const canReview=admin && (editing || status==="review");
  const mayPublish=admin && !!approvedAt && ["ok","planned"].includes(status);
  const mayReply=!admin && (status==="question" || status==="pending");
  const modified=dirty || highlight!==initialHighlight;
  useUnsavedForm(posting || !!message.trim() || !!when || modified);
  const time=(value:string)=>new Date(value).toLocaleString(locale,{dateStyle:"medium",timeStyle:"short"});
  async function move(next:FocusStatus,options:Partial<FocusCommand>={},confirm?:string) {
    if(lock.current) return;
    const changingContent=editing && ["edit","review","sent"].includes(next);
    if(changingContent && !focusContentFits(toContent(draft))) return setError(sizeKey);
    if(changingContent && (!validProposal(draft) || !form.current?.reportValidity())) return setError(invalidKey);
    if(next==="planned" && options.scheduledAt && !(Date.parse(options.scheduledAt)>Date.now())) return setError(invalidKey);
    if(confirm && !window.confirm(confirm)) return;
    lock.current=true;
    setPosting(true);
    setError("");
    try {
      const result=await send({id,revision,status:next,
        ...(changingContent && {content:toContent(draft)}),...options});
      update(result);
    } catch(cause) {
      setError(cause instanceof Error && ui.has(cause.message)?cause.message:failureKey);
    } finally {
      setPosting(false);
      lock.current=false;
    }
  }
  const needsApproval=!admin && status==="pending";
  const hasNote=Boolean(message.trim());
  const mayHighlight=admin && ["review","edit","live"].includes(status);
  return <article className={s.inspector}>
    <div className={s.rail}>
      <span role="status" className={s.kicker}>{ui(statusLabels[status])}</span>
      {profileSlug && <Link className={s.link} href={"/profile/"+encodeURIComponent(profileSlug)}>{author} <ChevronRight size={16}/></Link>}
    </div>
    {!admin && status!=="archive" && status!=="no" && <fieldset disabled={posting || hasNote || approval}>
      <ManageReferences accountId={accountId} entry={entry} update={update} open={linking} setOpen={setLinking}/>
    </fieldset>}
    <form ref={form} onSubmit={event=>event.preventDefault()}>
      <fieldset className={s.fields} disabled={posting || linking}>
        {editing && !preview ?
          <DeskFields accountId={accountId} row={draft} change={patch=>{setDraft(current=>({...current,...patch}));setDirty(true);setError("");}} originalImage={content.image}/>
          : <Story content={editing?toContent(draft):previewContent} author={author} full/>}
        {messages.length>0 && <div className={s.thread}>
          {messages.map((m,i)=><p key={i}><b>{m.admin?t("desk"):author} · {time(m.at)}</b>{m.text}</p>)}
        </div>}
        {approvedAt && <div className={s.receipt}><Check size={18}/>{author} · {ui("ProjectReview.approved")} · {time(approvedAt)}</div>}
        {scheduledAt && <div className={s.receipt}><Calendar size={18}/>{time(scheduledAt)}</div>}
        {needsApproval && <label className={s.toggle}>
          <input type="checkbox" checked={approval} onChange={e=>setApproval(e.target.checked)}/>
          <span>{t("approval")}{content.screenplay && <><br/><strong>{ui("FocusPdf."+(content.screenplayAudience??"private"))}</strong> · {ui("FocusPdf.consent")}</>}</span>
        </label>}
        {admin && (mayPublish || mayHighlight) && <label className={s.toggle}>
          <input type="checkbox" checked={highlight} onChange={e=>setHighlight(e.target.checked)}/><Sparkles size={16} aria-hidden/>{t("highlight")} · {ui("nav.home")}
        </label>}
        <div className={s.actions}>
          {admin && ["new","no"].includes(status) && <button type="button" className={s.btn} onClick={()=>move("review")}>{ui("ProjectReview.review")}</button>}
          {admin && ["review","sent","pending","ok","planned","live"].includes(status) && <button type="button" className={s.btn+" "+s.outline}
            disabled={modified || hasNote || !!when} onClick={()=>move("edit",{},status==="review"?undefined:t("newVersion"))}>{ui("Apps.edit")}</button>}
          {editing && <button type="button" className={s.link}
            onClick={()=>{
              if(!preview && !focusContentFits(toContent(draft))) return setError(sizeKey);
              if(preview || (form.current?.reportValidity() && validProposal(draft))) setPreview(!preview);
              else setError(invalidKey);
            }}>
            {ui(preview?"Apps.edit":"Apps.formatting.preview")}</button>}
          {canReview && <button type="button" className={s.btn} disabled={hasNote}
            onClick={()=>move("sent",highlight!==entry.highlight?{highlight}:{})}>{t("sendPreview")}</button>}
          {(editing || (mayHighlight && modified)) && <button type="button" className={s.btn+" "+s.outline}
            disabled={hasNote} onClick={()=>move(status,{highlight})}>{ui("profile.save")}</button>}
          {mayPublish && <button type="button" className={s.btn} onClick={()=>move("live",{highlight},t("publish"))}>{ui("AppShots.publish")}</button>}
          {!admin && status==="sent" && <button type="button" className={s.btn} onClick={()=>move("pending")}><Eye size={17}/>{ui("ProjectReview.review")}</button>}
          {needsApproval && <button type="button" className={s.btn} disabled={!approval || hasNote}
            onClick={()=>move("ok",{rights:true})}>{ui("LocationPhotos.approve")}</button>}
        </div>
        {(canReview || mayReply) && <div className={s.thread}>
          <label className={s.field}>{needsApproval?ui("ProjectReview.actions.changes_requested"):ui("Contacts.message")}
            <textarea value={message} rows={3} maxLength={1000} onChange={e=>setMessage(e.target.value)} disabled={modified}/>
          </label>
          <div className={s.actions}>
            <button type="button" className={s.btn+" "+s.outline} disabled={!hasNote || modified}
              onClick={()=>move(admin?"question":"review",{message:message.trim()})}>
              {admin?t("ask"):needsApproval?ui("ProjectReview.actions.changes_requested"):ui("home.boardSendReply")}
            </button>
            {admin && <button type="button" className={s.link} disabled={!hasNote || modified}
              onClick={()=>move("no",{message:message.trim()},ui("Contacts.reject")+"?")}>{ui("Contacts.reject")}</button>}
          </div>
        </div>}
        {mayPublish && <div className={s.importRow}>
          <label className={s.field}>{t("schedule")}
            <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/>
          </label>
          <button type="button" className={s.btn+" "+s.outline} disabled={!when} onClick={()=>{
            if(!(Date.parse(when)>Date.now())) return setError(invalidKey);
            void move("planned",{scheduledAt:new Date(when).toISOString(),highlight},t("publish")+" "+time(when));
          }}><Calendar size={16}/>{ui("profile.save")}</button>
        </div>}
        {error && <p role="alert">{ui(error)}</p>}
        <div className={s.actions+" "+s.bottom}>
          {status==="live" && <Link href={"/spotlight/"+encodeURIComponent(id)} className={s.link}>{ui("WorkTools.viewer")}</Link>}
          {status!=="archive" && <button type="button" className={s.link} disabled={modified || hasNote || !!when}
            onClick={()=>move("archive",{},t("withdraw"))}>{ui("OrganizationAccess.withdraw")}</button>}
        </div>
      </fieldset>
    </form>
  </article>;
}
