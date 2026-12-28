"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MessagesSquare } from "lucide-react";
import type { BlogThread } from "@/lib/focus-blog";
import type { FocusEntry } from "@/lib/focus";
import s from "./BlogQueue.module.css";

type Action = "approve" | "reject" | "unpublish" | "withdraw";

export default function BlogQueue({accountId, admin, stories}: {
  accountId:string; admin:boolean; stories:FocusEntry[];
}) {
  const t = useTranslations("FocusBlog");
  const locale = useLocale();
  const path = "/api/focus/blog?scope="+(admin ? "admin" : "mine");
  const [queue,setQueue] = useState<BlogThread>();
  const [offset,setOffset] = useState(0);
  const [refresh,setRefresh] = useState(0);
  const [error,setError] = useState(false);
  const [pending,setPending] = useState<{id:string;action:Action}>();
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const [openedAt] = useState(Date.now);
  const published = admin ? [] : stories.filter(item=>item.status==="live" ||
    (item.status==="planned" && item.scheduledAt && Date.parse(item.scheduledAt)<=openedAt));

  useEffect(()=>{
    const control = new AbortController();
    async function load(){
      try {
        const result = await fetch(path+"&offset="+offset,{headers:{"X-Focus-Account":accountId},
          cache:"no-store",signal:AbortSignal.any([control.signal,AbortSignal.timeout(20_000)])});
        if (!result.ok) throw new Error();
        const page:BlogThread = await result.json();
        if (!Array.isArray(page.entries)) throw new Error();
        if (control.signal.aborted) return;
        setQueue(previous=>{
          if (!offset || !previous) return page;
          const rows = new Map(previous.entries.map(row=>[row.id,row]));
          for (const row of page.entries) rows.set(row.id,row);
          return {...page,entries:[...rows.values()]};
        });
        setError(false);
      } catch { if (!control.signal.aborted) setError(true); }
    }
    void load();
    return ()=>control.abort();
  },[path,accountId,offset,refresh]);

  async function decide(action:Action,id:string) {
    if (lock.current) return;
    if (pending?.id!==id || pending.action!==action) { setPending({id,action}); return; }
    lock.current=true;
    setBusy(true);
    try {
      const response = await fetch(path,{method:"POST",headers:{"X-Focus-Account":accountId,"Content-Type":"application/json"},
        body:JSON.stringify({id,action}),signal:AbortSignal.timeout(20_000)});
      if (!response.ok || (await response.json()).id!==id) throw new Error();
      setQueue(previous=>previous && ({...previous,entries:previous.entries.filter(entry=>entry.id!==id)}));
      setOffset(0);
      setRefresh(value=>value+1);
    } catch { setError(true); }
    finally {setPending(undefined);setBusy(false);lock.current=false;}
  }

  if (!admin && !error && !queue?.entries.length && !published.length) return null;
  const entries = queue?.entries ?? [];
  const waiting = entries.filter(row=>row.status==="pending").length;
  const date = new Intl.DateTimeFormat(locale,{dateStyle:"medium"});
  return <details className={s.queue}>
    <summary>
      <MessagesSquare size={18} aria-hidden/>{t("queue")}
      {!!waiting && <span>{t("pending")} · {waiting}{queue?.hasMore && waiting===entries.length ? "+" : ""}</span>}
      {error && <span role="alert">{t("error")}</span>}
    </summary>
    {error && <button type="button" onClick={()=>setRefresh(value=>value+1)}>{t("retry")}</button>}
    {published.length>0 && <div className={s.links}><p>{t("composeHint")}</p>
      {published.map(row=><Link key={row.id} href={"/spotlight/"+row.id+"#blog"}><bdi>{row.content.title}</bdi><ArrowUpRight size={16} aria-hidden/></Link>)}
    </div>}
    {!error && queue && !entries.length && <p>{t("empty")}</p>}
    {entries.map(row=>{
      const actions:Action[] = admin ? row.mine ? [] : row.status==="live" ? ["unpublish"] : ["approve","reject"] : ["withdraw"];
      const url = "/spotlight/"+row.spotlightId;
      const selected = pending?.id===row.id ? pending.action : null;
      return <details key={row.id} className={s.item} onToggle={event=>{
        if (!event.currentTarget.open) setPending(previous=>previous?.id===row.id ? undefined : previous);
      }}>
        <summary>
          <strong>{t(row.kind)}</strong>
          <bdi>{row.title || row.body.slice(0,80)}</bdi>
          <span>{t(row.status)}</span>
        </summary>
        <p className={s.meta}><bdi>{row.author}</bdi> · {date.format(new Date(row.createdAt))}
          {row.spotlightTitle && <> · <bdi>{row.spotlightTitle}</bdi></>}</p>
        <div className={s.text} data-script={row.kind==="screenplay"} dir="auto">{row.body}</div>
        <div className={s.links}>
          {row.spotlightTitle && <Link href={url+(row.postId ? "#blog-"+row.postId : row.status==="live" ? "#blog-"+row.id : "")}>
            {t(row.postId || row.status==="live" ? "original" : "view")} <ArrowUpRight aria-hidden size={16}/>
          </Link>}
          {(selected ? [selected] : actions).map(action=><button type="button" disabled={busy} key={action}
            onClick={()=>void decide(action,row.id)}>{t(action)}{selected ? " · "+t("confirm") : ""}</button>)}
          {selected && <button type="button" disabled={busy} onClick={()=>setPending(undefined)}>{t("cancel")}</button>}
        </div>
      </details>;
    })}
    {queue?.hasMore && !error && <button type="button" disabled={busy || offset>=entries.length} onClick={()=>setOffset(entries.length)}>{t("more")}</button>}
  </details>;
}
