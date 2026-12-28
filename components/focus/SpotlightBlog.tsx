"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type MouseEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, ArrowUpDown, Check, ChevronDown, Link2, MessageCircle, PenLine, Send } from "lucide-react";
import FormDraftStatus from "@/components/FormDraftStatus";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { BLOG_BODY_MAX, BLOG_REPLY_MAX, BLOG_TITLE_MAX, type BlogEntry, type BlogKind, type BlogThread } from "@/lib/focus-blog";
import { useAuth } from "@/lib/public-session";
import { useFormDraft } from "@/lib/use-form-draft";
import s from "./SpotlightBlog.module.css";

const endpoint = "/api/focus/blog";
const kinds = ["update","story","screenplay"] as const;
const batch = 4;
type Session = { spotlightId: string; account: string | null };
type Draft = { kind: BlogKind; title: string; body: string };

function subscribe(change: () => void) {
  window.addEventListener("hashchange",change);
  window.addEventListener("popstate",change);
  return () => {
    window.removeEventListener("hashchange",change);
    window.removeEventListener("popstate",change);
  };
}

function readHash() { return window.location.hash; }
function emptyHash() { return ""; }
function dateOf(entry: BlogEntry) { return entry.publishedAt || entry.createdAt; }

export default function SpotlightBlog({spotlightId}: {spotlightId: string}) {
  const {isLoaded,userId} = useAuth();
  if (!isLoaded) return null;
  return <Blog key={spotlightId+":"+userId} spotlightId={spotlightId} account={userId ?? null}/>;
}

function useBlogPage({spotlightId,account}: Session, oldest: boolean, postId?: string) {
  const [offset,setOffset] = useState(0);
  const [attempt,setAttempt] = useState(0);
  const [feed,setFeed] = useState<BlogThread>();
  const [failed,setFailed] = useState(false);
  const [loading,setLoading] = useState(true);
  useEffect(()=>{
    const controller = new AbortController();
    const query = new URLSearchParams({spotlightId,offset:String(offset),oldest:oldest?"1":"0"});
    if (postId) query.set("postId",postId);
    async function load() {
      try {
        const result = await fetch(endpoint+"?"+query,{
          cache:"no-store",headers:{"X-Focus-Account":account || "guest"},
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20_000)]),
        });
        if (!result.ok) {
          if ([401,403,404].includes(result.status) && !controller.signal.aborted) setFeed(undefined);
          throw new Error();
        }
        const next: BlogThread = await result.json();
        if (controller.signal.aborted) return;
        if (postId && !next.entries.some(item=>item.id===postId && !item.postId)) {
          setFeed(undefined);
          throw new Error();
        }
        setFeed(previous=>{
          if (!offset || !previous) return next;
          const byId = new Map(previous.entries.map(item=>[item.id,item]));
          for (const entry of next.entries) byId.set(entry.id,entry);
          return {...next,entries:[...byId.values()]};
        });
      } catch { if (!controller.signal.aborted) setFailed(true); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return ()=>controller.abort();
  },[spotlightId,account,offset,oldest,attempt,postId]);

  function requestPage(nextOffset: number) {
    setOffset(nextOffset);
    setFailed(false);
    setLoading(true);
    setAttempt(value=>value+1);
  }
  return {feed,failed,loading,refresh:()=>requestPage(0),retry:()=>requestPage(offset),more:()=>requestPage(offset+(postId?100:25))};
}

function Blog(session: Session) {
  const hash = useSyncExternalStore(subscribe,readHash,emptyHash);
  const postId = /^#blog-([a-f0-9-]{36})$/i.exec(hash)?.[1].toLowerCase();
  const {leave} = useFormNavigation();
  const [oldest,setOldest] = useState(false);
  const [shown,setShown] = useState(batch);
  const {feed,failed,loading,refresh,retry,more} = useBlogPage(session,oldest);
  const [sent,setSent] = useState(false);
  const [writing,setWriting] = useState(false);
  const {spotlightId,account} = session;
  const t = useTranslations("FocusBlog");
  const locale = useLocale();
  const date = useMemo(()=>new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}),[locale]);

  const posts = feed?.entries ?? [];
  const position = posts.findIndex(entry=>entry.id===postId);
  const previous = position<0 ? undefined : posts[position+(oldest?-1:1)];
  const next = position<0 ? undefined : posts[position+(oldest?1:-1)];

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = event.currentTarget.hash;
    leave(()=>{
      setWriting(false);
      setSent(false);
      const oldURL = location.href;
      history.pushState(null,"",target);
      window.dispatchEvent(new HashChangeEvent("hashchange",{oldURL,newURL:location.href}));
    },{withinSurface:true});
  }

  function reorder(reversed: boolean) {
    setOldest(reversed);
    setShown(batch);
    refresh();
  }

  const available = !!(posts.length || feed?.canPost || failed);
  useEffect(()=>{
    if (hash==="#blog" && available) document.getElementById("blog")?.scrollIntoView();
  },[hash,available]);

  if (postId) return <Reader key={postId} {...session} postId={postId} navigate={navigate}
    onReply={refresh} date={date} previous={previous} next={next}/>;
  if (!available) return null;
  return <section id="blog" className={s.blog} aria-label={t("heading")}>
    <div className={s.heading}>
      <h2>{t("heading")}</h2>
      {account && feed?.canPost && !writing && <button type="button" className={s.action} onClick={()=>{setWriting(true);setSent(false);}}>
        <PenLine size={16} aria-hidden/>{t("compose")}
      </button>}
    </div>
    {sent && <p className={s.notice} role="status">{t("sent")}</p>}
    {writing && account && feed?.canPost && <Composer spotlightId={spotlightId} account={account} close={submitted=>{
      setWriting(false);
      if (submitted) { setSent(true); reorder(false); }
    }}/>}
    {!writing && posts.length===0 && feed?.canPost && <p className={s.muted}>{t("description")}</p>}
    {posts.length>1 && <div className={s.sort}>
      <button type="button" onClick={()=>reorder(!oldest)} aria-label={t("sort")+" · "+t(oldest?"oldest":"newest")}>
        <ArrowUpDown size={15} aria-hidden/>{t(oldest?"oldest":"newest")}
      </button>
    </div>}
    {posts.slice(0,shown).map(post=>{
      const count = post.replyCount ?? 0;
      return <a key={post.id} href={"#blog-"+post.id} onClick={navigate} className={s.summary}>
        <span className={s.meta}>
          <span className={s.kind}>{t(post.kind)}</span>
          <time dateTime={dateOf(post)}>{date.format(new Date(dateOf(post)))}</time>
          {post.status!=="live" && <strong>{t(post.status)}</strong>}
          {count>0 && <span className={s.counter}><MessageCircle size={14} aria-hidden/>{count} {t(count===1?"reply":"replies")}</span>}
        </span>
        <h3 dir="auto">{post.title}</h3>
        <span className={s.excerpt} dir="auto">{post.body}</span>
        <ArrowRight className={s.arrow} size={20} aria-hidden/>
      </a>;
    })}
    {failed ? <Retry retry={retry}/> :
      (shown<posts.length || feed?.hasMore) && <button type="button" className={s.action} disabled={loading} onClick={()=>{
        if (shown+batch>posts.length && feed?.hasMore) more();
        setShown(value=>value+batch);
      }}><ChevronDown size={16} aria-hidden/>{t("more")}</button>}
  </section>;
}

function Retry({retry}: {retry:()=>void}) {
  const t = useTranslations("FocusBlog");
  return <div role="alert" className={s.bar}>{t("error")} <button className={s.action} onClick={retry} type="button">{t("retry")}</button></div>;
}

function Reader({spotlightId,account,postId,navigate,date,onReply,previous,next}: Session & {
  previous?: BlogEntry; next?: BlogEntry;
  postId: string; navigate: (event:MouseEvent<HTMLAnchorElement>)=>void; date: Intl.DateTimeFormat; onReply: ()=>void;
}) {
  const t = useTranslations("FocusBlog");
  const {feed:thread,failed,loading,refresh,retry,more} = useBlogPage({spotlightId,account},false,postId);
  const [writing,setWriting] = useState(false);
  const [sent,setSent] = useState(false);
  const [copied,setCopied] = useState(false);
  const [fallback,setFallback] = useState("");
  const root = useRef<HTMLElement>(null);
  const ready = !!thread || failed;
  useEffect(()=>{
    if (!ready) return;
    root.current?.focus({preventScroll:true});
    root.current?.scrollIntoView();
  },[ready]);
  async function copy() {
    const url = location.origin+"/spotlight/"+spotlightId+"#blog-"+postId;
    try { await navigator.clipboard.writeText(url);setCopied(true); }
    catch { setFallback(url); }
  }
  const post = thread?.entries.find(item=>item.id===postId);
  const replies = thread?.entries.filter(item=>item.postId===postId) ?? [];
  const back = <a className={s.action} href="#blog" onClick={navigate}><ArrowLeft size={16} aria-hidden/>{t("series")}</a>;
  return <section ref={root} tabIndex={-1} id={"blog-"+postId} className={s.blog} aria-label={t("heading")} aria-busy={loading}>
    <div className={s.bar}>
      {back}
      {post?.status==="live" && <button type="button" className={s.action} onClick={copy}>
        {copied ? <Check size={16} aria-hidden/> : <Link2 size={16} aria-hidden/>}
        <span role="status">{t(copied?"copied":"copyLink")}</span>
      </button>}
    </div>
    {fallback && <input readOnly aria-label={t("copyLink")} value={fallback} onFocus={e=>e.target.select()}/>}
    {failed && !thread && <Retry retry={retry}/>}
    {post && <>
      <div className={s.meta}><span className={s.kind}>{t(post.kind)}</span>
        <bdi>{post.author}</bdi>
        <time dateTime={dateOf(post)}>{date.format(new Date(dateOf(post)))}</time>
        {post.status!=="live" && <strong>{t(post.status)}</strong>}
      </div>
      <h2 className={s.title} dir="auto">{post.title}</h2>
      <p className={s.body} data-script={post.kind==="screenplay"} dir="auto">{post.body}</p>
      {(previous || next) && <nav className={s.paging} aria-label={t("series")}>
        {previous && <a className={s.action} href={"#blog-"+previous.id} onClick={navigate}><ArrowLeft size={16} aria-hidden/><bdi>{previous.title}</bdi></a>}
        {next && <a className={s.action} href={"#blog-"+next.id} onClick={navigate}><bdi>{next.title}</bdi><ArrowRight size={16} aria-hidden/></a>}
      </nav>}
      {post.status==="live" && <>
        <div className={s.heading}>
          <h3>{t("replies")} · {post.replyCount ?? replies.length}</h3>
          {!account ? <Link className={s.action} href={"/sign-in?redirect_url="+encodeURIComponent("/spotlight/"+spotlightId+"#blog-"+postId)}>{t("signIn")}</Link> :
            thread?.canReply ? !writing && <button type="button" className={s.action} onClick={()=>{setWriting(true);setSent(false);}}>
              <MessageCircle size={17} aria-hidden/>{t("answer")}
            </button> : <p className={s.muted}>{t("profileRequired")}</p>}
        </div>
        {sent && <p className={s.notice} role="status">{t("sent")}</p>}
        {writing && account && thread?.canReply && <Composer spotlightId={spotlightId} account={account} postId={postId} close={submitted=>{
          setWriting(false);
          if (submitted) { setSent(true); refresh(); onReply(); }
        }}/>}
        {replies.map(item=><div key={item.id} className={s.reply}>
          <div className={s.meta}>
            {item.slug ? <Link href={"/profile/"+encodeURIComponent(item.slug)}><bdi>{item.author}</bdi></Link> : <bdi>{item.author}</bdi>}
            <time dateTime={dateOf(item)}>{date.format(new Date(dateOf(item)))}</time>
            {item.status!=="live" && <strong>{t(item.status)}</strong>}
          </div>
          <p className={s.body} dir="auto">{item.body}</p>
        </div>)}
        {failed ? <Retry retry={retry}/> : thread?.hasMore && <button type="button" className={s.action} disabled={loading} onClick={more}>
          <ChevronDown size={16} aria-hidden/>{t("more")}
        </button>}
      </>}
      {back}
    </>}
  </section>;
}

function Composer({spotlightId,account,postId,close}: {spotlightId:string;account:string;postId?:string;close:(submitted:boolean)=>void}) {
  const t = useTranslations("FocusBlog");
  const [fields,setFields] = useState<Draft>({kind:postId?"reply":"update",title:"",body:""});
  const [rights,setRights] = useState(false);
  const [preview,setPreview] = useState(false);
  const [posting,setPosting] = useState(false);
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);
  const lock = useRef(false);
  const {leave} = useFormNavigation();
  const draft = useFormDraft({
    formKey:"focus-blog:"+(postId?"reply:"+postId:"post:"+spotlightId),value:fields,restore:setFields,busy:posting,
    merge:(initial,saved)=>({
      kind:!postId && kinds.some(kind=>kind===saved.kind) ? saved.kind as BlogKind : initial.kind,
      title:!postId && typeof saved.title==="string" ? saved.title : "",
      body:typeof saved.body==="string" ? saved.body : "",
    }),
  });
  const max = postId ? BLOG_REPLY_MAX : BLOG_BODY_MAX;
  const valid = !!fields.body.trim() && fields.body.length<=max && (!!postId || (!!fields.title.trim() && fields.title.length<=BLOG_TITLE_MAX));
  function change(values:Partial<Draft>) {
    setFields(current=>({...current,...values}));
    setRights(false);
    setFailed(false);
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !valid || !rights || !draft.loaded) return;
    lock.current=true;setBusy(true);setFailed(false);
    try {
      if (!await draft.flush()) return;
      setPosting(true);
      const result = await fetch(endpoint,{
        method:"POST",headers:{"Content-Type":"application/json","X-Focus-Account":account},
        body:JSON.stringify({action:"submit",spotlightId,...fields,postId,rights:true}),signal:AbortSignal.timeout(20_000),
      });
      if (!result.ok) throw new Error();
      await draft.complete();
      close(true);
    } catch {setFailed(true);}
    finally { lock.current=false;setBusy(false);setPosting(false); }
  }
  return <form className={s.editor} onSubmit={submit}>
    <fieldset disabled={!draft.loaded || busy}>
      {!postId && <h3>{t("compose")}</h3>}
      {preview ? <div className={s.preview}>
        {!postId && <h3 dir="auto">{fields.title}</h3>}
        <p className={s.body} data-script={fields.kind==="screenplay"} dir="auto">{fields.body}</p>
      </div> : <>
        {!postId && <>
          <div role="group" aria-label={t("kind")} className={s.types}>{kinds.map(kind=><button key={kind} type="button"
            aria-pressed={fields.kind===kind} onClick={()=>change({kind})}>{t(kind)}</button>)}</div>
          <label>{t("title")}<input required dir="auto" maxLength={BLOG_TITLE_MAX} value={fields.title} onChange={event=>change({title:event.target.value})}/></label>
        </>}
        <label>{t(postId?"replyBody":"body")}
          <textarea dir="auto" required rows={postId?4:12} data-script={fields.kind==="screenplay"} maxLength={max} value={fields.body} onChange={event=>change({body:event.target.value})}/>
          <span className={s.limit} dir="ltr">{fields.body.length} / {max}</span>
        </label>
      </>}
      <label className={s.rights}><input type="checkbox" checked={rights} required onChange={event=>setRights(event.target.checked)}/>{t("rights")}</label>
      <p className={s.muted}>{t("review")}</p>
      <div className={s.actions}>
        <button className={s.primary} type="submit" disabled={!valid || !rights}><Send size={16} aria-hidden/>{t("send")}</button>
        <button className={s.action} type="button" disabled={!valid} onClick={()=>setPreview(!preview)}>{t(preview?"back":"preview")}</button>
      </div>
    </fieldset>
    {failed && <p role="alert">{t("error")}</p>}
    <div className={s.bar}>
      <FormDraftStatus draft={draft}/>
      <button type="button" className={s.action} disabled={busy} onClick={()=>leave(()=>close(false),{withinSurface:true})}>{t("cancel")}</button>
    </div>
  </form>;
}
