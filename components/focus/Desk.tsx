"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { ArrowRight, Building2, Check, Plus, Clapperboard, Ellipsis, Film, ImageIcon, Lightbulb, LockKeyhole, Save, ScrollText, UserRound, Users, Wrench } from "lucide-react";
import { FOCUS_KINDS, FOCUS_PHASES, FOCUS_SCREENPLAY_AUDIENCES, type FocusCommand, type FocusEntry, type FocusKind, type FocusSources } from "@/lib/focus";
import { focusContentFits, parseFocusReferences } from "@/lib/focus-references";
import { parseFocusFacts } from "@/lib/focus-facts";
import { restoreStory, toggleKind } from "./StoryFields";
import { parseFocusUpload } from "@/lib/focus-media";
import { mergeFormDraft } from "@/lib/form-draft";
import { useFormDraft } from "@/lib/use-form-draft";
import { useFormRouter } from "@/lib/use-form-router";
import FormDraftStatus from "@/components/FormDraftStatus";
import { DeskFields, ListingPreview, Story, chooseKind, fromProject, proposal, toContent, validProposal, type Proposal } from "./DeskFields";
import DeskQueue from "./DeskQueue";
import BlogQueue from "./BlogQueue";
import s from "./Desk.module.css";

const invalidKey="ManagedServices.invalid", failureKey="FocusDesk.error", sizeKey="FocusLinks.tooLarge";

type DeskProps = { accountId: string; scope: "mine" | "admin" | "sources"; kind?: FocusKind; project?: string; id?: string };
type Payload = {sources:FocusSources} | {entries:FocusEntry[];draftTitle?:string};
export type Send = (command:Omit<FocusCommand,"accountId">) => Promise<FocusEntry>;
const icons = {self:UserRound,company:Building2,idea:Lightbulb,script:ScrollText,project:Clapperboard,funding:Users,film:Film,set:ImageIcon,equipment:Wrench,other:Ellipsis};

function issue(status:number, code?:string) {
  if(code==="profile_required") return "System.m_80b5e901d33c";
  if(code==="source_unavailable") return "FocusDesk.visibility";
  if(status===409) return "ManagedServices.stale";
  if(status===422) return "ManagedServices.invalid";
  if(status===429) return "SupportContact.rateLimited";
  return "FocusDesk.error";
}

export default function Desk(props:DeskProps) {
  const {isLoaded,userId} = useAuth();
  const ui = useTranslations();
  if(!isLoaded || userId!==props.accountId) return <div className="site-container py-12" role="status">
    {ui(!isLoaded ? "ManagedServices.loading" : "ManagedServices.accountChanged")}
  </div>;
  return <PrivateDesk {...props}/>;
}

function PrivateDesk({accountId,scope,kind,project,id}:DeskProps) {
  const ui = useTranslations(), focus = useTranslations("Focus"), t = useTranslations("FocusDesk");
  const [data,setData] = useState<Payload|null>(null);
  const [error,setError] = useState("");
  const [attempt,setAttempt] = useState(0);
  const active = useRef<AbortController|null>(null);
  useEffect(()=>{
    const controller = new AbortController();
    active.current = controller;
    async function load(){
      try {
        const [response,recovery] = await Promise.all([
          fetch("/api/focus?scope="+scope, {
            headers:{"X-Focus-Account":accountId},cache:"no-store",signal:AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
          }),
          scope==="mine" ? fetch("/api/form-drafts?key=focus%3Anew",{cache:"no-store",headers:{"X-Draft-Account":accountId},
            signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])})
            .then(r=>r.ok?r.json():null).catch(()=>null) : null,
        ]);
        const body = await response.json();
        if(!response.ok) throw new Error(issue(response.status,body.code));
        if(scope==="sources" ? !body.sources : !Array.isArray(body.entries)) throw new Error();
        if(typeof recovery?.data?.title==="string") body.draftTitle=recovery.data.title;
        if(!controller.signal.aborted) setData(body);
      } catch(cause) {
        if(!controller.signal.aborted) setError(cause instanceof Error && ui.has(cause.message) ? cause.message : failureKey);
      }
    }
    void load();
    return ()=>controller.abort();
  }, [scope,accountId,attempt,ui]);

  const send:Send = async command=>{
    const controller = active.current;
    if(!controller || controller.signal.aborted) throw new Error("ManagedServices.accountChanged");
    const response = await fetch("/api/focus?scope="+(scope==="admin"?"admin":"mine"),{
      method:"POST",cache:"no-store",signal:AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]),
      headers:{"Content-Type":"application/json","X-Focus-Account":accountId},body:JSON.stringify({...command,accountId}),
    });
    const body = await response.json();
    if(!response.ok || !body.entry) throw new Error(issue(response.status,body.code));
    if(controller.signal.aborted) throw new Error("ManagedServices.accountChanged");
    return body.entry;
  };

  const headline = scope==="sources" ? ui("FocusInvitation.title") : scope==="mine" ? focus("mine") : t("desk");
  return <div className={"site-container "+s.desk}>
    <div className={s.heading}>
      <div>
        <Link href="/spotlight" className={s.kicker}>{focus("title")}</Link>
        <h1 className={s.display}>{headline.replace(/[.。]$/u,"")}<em>.</em></h1>
      </div>
      {scope==="sources" ? <Link href="/spotlight/meine-beitraege" className={s.link}>{focus("mine")} <ArrowRight size={18}/></Link>
        : scope==="mine" && data && !("draftTitle" in data) && <Link href="/spotlight/einreichen" className={s.link}>{focus("submit")} <ArrowRight size={18}/></Link>}
    </div>
    {scope==="mine" && <Link href="/dashboard/fundus" prefetch={false} className={s.link}>
      {ui("FundusEntry.open")} <ArrowRight size={17} aria-hidden/>
    </Link>}
    {error ? <p role="alert">{ui(error)}{" "}
      {error==="System.m_80b5e901d33c" && <Link href="/profile" className={s.link}>{ui("creators.heroCta")} <ArrowRight size={17}/></Link>}{" "}
      <button type="button" className={s.link} onClick={()=>{setError("");setAttempt(n=>n+1);}}>{ui("Apps.retry")}</button></p>
      : !data ? <p role="status">{ui("ManagedServices.loading")}</p>
      : "sources" in data ? <Wizard sources={data.sources} kind={kind} project={project} accountId={accountId} send={send}/>
      : <><BlogQueue key={scope+accountId} accountId={accountId} admin={scope==="admin"} stories={data.entries}/>
        <DeskQueue accountId={accountId} admin={scope==="admin"} initial={data.entries} draftTitle={data.draftTitle} selected={id} send={send}/></>}
  </div>;
}

function restore(defaults:Proposal,saved:Record<string,unknown>,sources:FocusSources,accountId:string) {
  const candidate=mergeFormDraft(proposal(),saved);
  const story=restoreStory(candidate);
  if(!story.kind && candidate.kind) return defaults;
  const ownMedia=(value:unknown,mime:string):value is string=>{
    const parsed=typeof value==="string" && parseFocusUpload(value);
    return !!parsed && parsed.ownerId===accountId && parsed.mime===mime;
  };
  const safeMedia=(value:unknown):value is string=>ownMedia(value,"image/webp");
  const screenplay=ownMedia(candidate.screenplay,"application/pdf") ? candidate.screenplay : "";
  const screenplayAudience=FOCUS_SCREENPLAY_AUDIENCES.find(value=>screenplay && value===candidate.screenplayAudience)??"private";
  if(!FOCUS_PHASES.some(phase=>phase===candidate.phase)) candidate.phase="";
  const image=(safeMedia(candidate.image) || sources.images.includes(candidate.image) || sources.projects.some(p=>p.id===candidate.projectId && p.image===candidate.image)) ? candidate.image : "";
  return {
    ...candidate,...story,image,references:parseFocusReferences(candidate.references)??[],
    sections:Object.fromEntries(FOCUS_KINDS.filter(kind=>kind!=="self" && typeof candidate.sections[kind]==="string")
      .map(kind=>[kind,candidate.sections[kind]?.slice(0,1500)])),
    facts:parseFocusFacts(candidate.facts,true)??[],
    photos:candidate.photos.filter(safeMedia).slice(0,6),clip:ownMedia(candidate.clip,"video/mp4")?candidate.clip:"",
    screenplay,screenplayAudience,
    step:story.kind && candidate.step>1 ? 2 : 1,
  };
}

// Keep a single preview beside the form or directly under the cover choices on small screens.
function subscribeToWidth(notify:()=>void) {
  const query=window.matchMedia("(max-width: 859px)");
  query.addEventListener("change",notify);
  return ()=>query.removeEventListener("change",notify);
}
const narrowScreen=()=>window.matchMedia("(max-width: 859px)").matches;

function Wizard({accountId,sources,kind,project,send}:{accountId:string;sources:FocusSources;kind?:FocusKind;project?:string;send:Send}) {
  const t=useTranslations("FocusDesk"), ui=useTranslations(), focus=useTranslations("Focus");
  const router=useFormRouter();
  const [row,setRow]=useState<Proposal>(()=>{
    const source=sources.projects.find(item=>item.id===project);
    const start=kind ?? (source?"project":undefined);
    return {...proposal(),...(start && chooseKind(start)),...(source && fromProject(source,start || "project"))};
  });
  const [rights,setRights]=useState(false);
  const [pdfRights,setPdfRights]=useState(false);
  const [error,setError]=useState("");
  const [posting,setPosting]=useState(false);
  const [preparing,setPreparing]=useState(false);
  const [uploading,setUploading]=useState(false);
  const lock=useRef(false);
  const top=useRef<HTMLDivElement>(null);
  const draft=useFormDraft({formKey:"focus:new",value:row,restore:setRow,merge:(defaults,saved)=>restore(defaults,saved,sources,accountId),busy:posting || uploading});
  const {loaded,status,flush}=draft;
  const [removed,setRemoved]=useState<string[]>([]);
  const [cleanupFailed,setCleanupFailed]=useState(false);
  const removing=useRef(new Set<string>());
  const cleanupSession=useRef<AbortController|null>(null);
  useEffect(()=>{
    const session=new AbortController();
    cleanupSession.current=session;
    return ()=>session.abort();
  },[accountId]);
  const content=toContent(row);
  const narrow=useSyncExternalStore(subscribeToWidth,narrowScreen,()=>false);
  const preview=<ListingPreview content={content} author={sources.author}/>;
  const consented=rights && (!content.screenplay || pdfRights);
  const disabled=preparing || posting || uploading || !draft.loaded || (removed.length>0 && !cleanupFailed);
  // Only explicit removals of this account's uploads qualify. The server
  // checks every draft and submission again before touching a stored file.
  useEffect(()=>{
    const session=cleanupSession.current;
    for(const url of removing.current) if(!removed.includes(url)) removing.current.delete(url);
    if(!session || !removed.length || cleanupFailed || !loaded || status==="error" || status==="saving" || uploading || posting) return;
    const pending=removed.filter(url=>!removing.current.has(url));
    if(!pending.length) return;
    // A flush updates its own status and can re-run this effect before it resolves.
    for(const url of pending) removing.current.add(url);
    void flush().then(async saved=>{
      for(const url of pending) {
        if(!saved || session.signal.aborted) {removing.current.delete(url);continue;}
        try {
          if(row.image!==url && row.clip!==url && row.screenplay!==url && !row.photos.includes(url)){
            const result=await fetch("/api/upload/focus",{
              method:"DELETE", headers:{"Content-Type":"application/json","X-Focus-Account":accountId},
              body:JSON.stringify({url}),signal:AbortSignal.any([session.signal,AbortSignal.timeout(15000)]),
            });
            // A 409 means an existing draft or submission still references it.
            if(!result.ok && result.status!==409) throw new Error();
          }
          setRemoved(items=>items.filter(item=>item!==url));
        } catch {
          // Keep the URL only in memory and offer a deliberate retry.
          removing.current.delete(url);
          if(!session.signal.aborted) setCleanupFailed(true);
        }
      }
    });
  },[accountId,row,flush,loaded,status,posting,uploading,removed,cleanupFailed]);
  const change=(patch:Partial<Proposal>)=>{
    const own=(url:string)=>parseFocusUpload(url)?.ownerId===accountId;
    const deleted=patch.photos ? row.photos.filter(url=>!patch.photos?.includes(url) && own(url)) : [];
    if(patch.clip==="" && own(row.clip)) deleted.push(row.clip);
    if(patch.screenplay==="" && own(row.screenplay)) deleted.push(row.screenplay);
    if(deleted.length) {
      setRemoved(pending=>[...new Set([...pending,...deleted])]);
      setCleanupFailed(false);
    }
    setError(""); setRights(false); setPdfRights(false);
    setRow(current=>({...current,...patch}));
    if(patch.step) top.current?.focus();
  };
  async function proceed(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(disabled || lock.current || !row.kind) return;
    if(row.step>1 && !focusContentFits(content)) return setError(sizeKey);
    if(row.step>1 && !validProposal(row)) return setError(invalidKey);
    if(row.step<3) return change({step:row.step+1});
    if(!consented) return;
    lock.current=true;
    setPreparing(true);
    setError("");
    try {
      if(!await draft.flush()) throw new Error("FormDraft.error");
      setPosting(true);
      const entry=await send({status:"new",rights:true,publicationConsent:true,content,projectId:row.projectId||undefined});
      await draft.complete();
      router.replace("/spotlight/meine-beitraege?id="+encodeURIComponent(entry.id));
    } catch(cause) {
      setError(cause instanceof Error && ui.has(cause.message) ? cause.message : failureKey);
      setPosting(false); setPreparing(false); lock.current=false;
    }
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-x-5">
      <p className={s.sub}>{ui("FocusShow.intro")}</p>
      <button type="button" className={s.link} disabled={disabled} onClick={async()=>{
        if(await draft.flush()) router.push("/dashboard/fundus");
      }}>{ui("FundusEntry.open")} <ArrowRight size={17} aria-hidden/></button>
    </div>

    <div ref={top} tabIndex={-1} className={s.stepper+" "+s.anchor}>
      {[ui("SetupStart.choose"),ui("props.detailsLabel"),ui("Apps.formatting.preview")].map((name,index)=>
        <button key={index} type="button" disabled={disabled || row.step<=index+1} aria-current={row.step===index+1?"step":undefined} onClick={()=>change({step:index+1})}>
          {row.step>index+1 ? <Check size={16}/> : "0"+(index+1)} <span>{name}</span>
        </button>)}
    </div>
    <form className={row.step===3 ? s.review : s.split} onSubmit={proceed}>
      <fieldset className={s.fields} disabled={preparing || posting || uploading || !draft.loaded}>
        {row.step===1 && <>
          <h2>{t("question")}</h2>
          <p className={s.multiple}>{ui("FocusStory.multiple")}</p>
          <div className={s.types}>{FOCUS_KINDS.map(kind=>{
            const Icon=icons[kind], selected=row.kinds.includes(kind);
            return <button type="button" key={kind} aria-pressed={selected} onClick={()=>change(toggleKind(row,kind))}>
              <Icon size={21}/><span>{kind==="script"?focus("kind.script"):t("choice."+kind)}</span>
              {selected?<Check size={19} aria-hidden/>:<Plus size={17} aria-hidden/>}
            </button>;
          })}</div>
        </>}
        {row.step===2 && <DeskFields row={row} change={change} sources={sources} accountId={accountId} onBusyChange={setUploading} inlinePreview={narrow && preview}/>}
        {row.step===3 && <>
          {preview}
          <h2 className={s.fullPreview}>{t("fullPreview")}</h2>
          <Story content={content} author={sources.author} full/>
          <label className={s.toggle}><input type="checkbox" checked={rights} required onChange={e=>setRights(e.target.checked)}/>{t("approval")}</label>
          {content.screenplay && <label className={s.toggle}>
            <input type="checkbox" checked={pdfRights} required onChange={e=>setPdfRights(e.target.checked)}/>
            <span><strong>{ui("FocusPdf."+(content.screenplayAudience??"private"))}</strong> · {ui("FocusPdf.consent")}</span>
          </label>}
          <p className={s.note}><LockKeyhole size={15}/> {t("next")}</p>
        </>}
        {row.step===2 && <p className={s.note}>{ui("FocusPdf.next")}</p>}
        {cleanupFailed && <p role="alert">{ui("AppShots.deleteError")} <button className={s.link} type="button"
          onClick={()=>setCleanupFailed(false)}>{ui("Apps.retry")}</button></p>}
        {error && <p role="alert">{ui(error)}</p>}
        <div className={s.actions+" "+s.bottom}>
          <button disabled={disabled || !row.kind || (row.step===3 && !consented)} type="submit" className={s.btn}>
            {row.step===1?ui("Apps.next"):row.step===2?ui("Apps.formatting.preview"):ui("ProjectReview.submit")} <ArrowRight size={18}/>
          </button>
          {row.step>1 && <button type="button" className={s.link} disabled={uploading} onClick={()=>change({step:row.step-1})}>{ui("Apps.back")}</button>}
          <button type="button" className={s.link} disabled={disabled} onClick={async()=>{
            if(await draft.flush()) router.push("/spotlight/meine-beitraege");
          }}>{row.kind && <Save size={16}/>}{row.kind?ui("Apps.saveDraft"):ui("FocusInvitation.later")}</button>
        </div>
      </fieldset>
      <aside className={row.step===2?s.sidePreview:undefined}>
        {row.step===2 && !narrow && preview}
        {row.step===1 && <Story content={content} author={sources.author}/>}
        <div className={s.footnote}><FormDraftStatus draft={draft}/></div>
      </aside>
    </form>
  </>;
}
