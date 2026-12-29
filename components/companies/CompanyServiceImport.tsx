"use client";

import {useRef,useState} from "react";
import {useTranslations} from "next-intl";
import {Briefcase,Download} from "lucide-react";
import {companyServiceLabel,SERVICE_TYPES} from "@/lib/equipment-categories";
import {COMPANY_CATALOG_FILE_BYTES} from "@/lib/company-catalog";
import {decodeCatalogFile} from "@/lib/company-catalog-file";
import {parseServiceCsv,SERVICE_LIMIT,serviceTemplate} from "@/lib/company-service-import";
import ServicePrice from "./ServicePrice";

type Source={text:string;name:string};
type Props={companyId:string;account:string;initial?:Source;onSaved?:()=>void};
const button="inline-flex min-h-11 max-w-full items-center justify-center gap-2 border border-border rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
function preview(source:Source){return {...source,...parseServiceCsv(source.text)};}

export default function CompanyServiceImport({companyId,account,initial,onSaved}:Props){
  const t=useTranslations(), c=useTranslations("CompanyCatalog"), s=useTranslations("ServiceImport");
  const [file,setFile]=useState(()=>initial?preview(initial):null);
  const [busy,setBusy]=useState(false), [accepted,setAccepted]=useState(false);
  const [error,setError]=useState(""), [saved,setSaved]=useState(0);
  const [marketplace,setMarketplace]=useState<Set<number>>(()=>new Set());
  const lock=useRef(false);

  function selectRow(index:number, checked:boolean){
    setMarketplace(current=>{
      const next=new Set(current);
      if(checked)next.add(index);else next.delete(index);
      return next;
    });
  }

  async function choose(source:File){
    if(lock.current)return;
    lock.current=true;
    setBusy(true);setAccepted(false);setError("");setSaved(0);setFile(null);setMarketplace(new Set());
    try{
      if(!source.size || source.size>COMPANY_CATALOG_FILE_BYTES || !/\.(csv|txt|tsv)$/i.test(source.name))throw new Error();
      const text=decodeCatalogFile(new Uint8Array(await source.arrayBuffer()));
      setFile(preview({name:source.name,text}));
    }catch{setError(c("csvFileHelp"));}
    finally{lock.current=false;setBusy(false);}
  }
  async function publish(){
    if(lock.current || !file?.rows.length || (file.ignored.length && !accepted))return;
    lock.current=true;setBusy(true);setError("");
    try{
      const res=await fetch("/api/company-services/import",{method:"POST",headers:{
        "Content-Type":"text/csv;charset=utf-8","X-Company-Id":companyId,"X-Account-Id":account,
        "X-Service-Action":"publish","X-Accept-Ignored":accepted?"yes":"no",
        ...(marketplace.size ? {"X-Service-Marketplace":JSON.stringify([...marketplace].sort((a,b)=>a-b))} : {}),
      },body:file.text});
      if(!res.ok){
        const code=res.status===422?(await res.json()).code:undefined;
        if(code==="marketplace_limit")setError(c("catalog_marketplace_limit"));
        else if(code==="marketplace_place")setError(s("marketplacePlace"));
        else setError(res.status===409?s("duplicate"):res.status===429?c("retry"):c("unavailable"));
        return;
      }
      const result=await res.json();
      if(result.count!==file.rows.length)throw new Error();
      setSaved(result.count);setFile(null);setAccepted(false);setMarketplace(new Set());onSaved?.();
    }catch{setError(c("unavailable"));}
    finally{lock.current=false;setBusy(false);}
  }
  return <details data-ph-no-capture data-sentry-mask data-service-import="" open={initial?true:undefined}
    className="min-w-0 rounded-xl border border-border bg-bg-secondary p-4 [overflow-wrap:anywhere]">
    <summary className="min-h-11 cursor-pointer font-semibold text-gold"><Briefcase size={17} aria-hidden className="mx-2 inline"/>{s("title")}</summary>
    <div className="space-y-4 text-sm">
      <p className="max-w-3xl leading-6 text-text-secondary">{s("help",{limit:SERVICE_LIMIT})}</p>
      <a className={button} download="CineGenius-Services.csv" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(serviceTemplate)}>
        <Download size={16} aria-hidden/>{c("template")}
      </a>
      <details><summary className="min-h-11 cursor-pointer text-gold">{c("categoryCodes")}</summary>
        <ul className="grid gap-2 sm:grid-cols-2">{SERVICE_TYPES.map(({id})=><li key={id}>{companyServiceLabel(id,t)} · <code dir="ltr">{id}</code></li>)}</ul>
      </details>
      <label className="block space-y-2"><span className="block">{c("file")}</span>
        <span className={button+" relative cursor-pointer focus-within:ring-2 focus-within:ring-gold"}>{s("chooseFile")}
        <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" disabled={busy} className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={e=>{const selected=e.currentTarget.files?.[0];e.currentTarget.value="";if(selected)void choose(selected);}}/>
        </span>
      </label>
      {file && <p className="text-text-secondary">{file.name}</p>}
      {file && file.issues.length>0 && <div role="alert" className="space-y-2">
        <p>{file.issues.some(i=>i.code==="tooLarge")?s("help",{limit:SERVICE_LIMIT}):c("csvFixRows")}</p>
        <ul>{file.issues.map(({field,row,code},i)=><li key={i}>
          <bdi>{c("rowIssue",{row,field})}</bdi> · {field==="category" && code==="invalid"?c("categoryCodes"):code==="duplicate" && field!=="reference"?c("aiInvalid"):code==="invalid" || code==="format"?c("aiFixRows"):c("issues."+code)}
        </li>)}</ul>
      </div>}
      {file && file.rows.length>0 && <>
        <h3 className="font-semibold">{c("preview")} · {file.rows.length}</h3>
        {file.rows.length>1&&<label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
          <input type="checkbox" className="size-5 shrink-0 accent-gold" disabled={busy}
            ref={node=>{if(node)node.indeterminate=marketplace.size>0&&marketplace.size<file.rows.length;}}
            checked={marketplace.size===file.rows.length}
            onChange={e=>setMarketplace(e.target.checked?new Set(file.rows.keys()):new Set())}/>
          <span>{s("marketplaceAll")} · <bdi>{marketplace.size} / {file.rows.length}</bdi></span>
        </label>}
        <div role="region" aria-label={c("preview")} tabIndex={0} className="max-h-80 divide-y divide-border overflow-y-auto border-y border-border">
          {file.rows.map((row,index)=><article className="space-y-1 py-3" key={row.reference}>
            <div className="flex flex-wrap justify-between gap-1"><strong dir="auto">{row.title}</strong>
              <span className="text-gold">{row.amount===null?t("AdminReview.fields.price_on_request"):<ServicePrice note={row.amount+" "+row.currency+" / project"}/>}</span></div>
            <p className="text-text-muted">{companyServiceLabel(row.type,t)} · <bdi>{row.reference}</bdi></p>
            {row.description&&<p className="whitespace-pre-line" dir="auto">{row.description}</p>}
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" disabled={busy} className="size-5 shrink-0 accent-gold"
                checked={marketplace.has(index)} onChange={e=>selectRow(index,e.target.checked)}/>
              <span>{s("marketplace")}<span className="sr-only"> · {row.title} · {row.reference}</span></span>
            </label>
          </article>)}
        </div>
        {!!file.ignored.length && <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" disabled={busy} className="size-5 shrink-0 accent-gold" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>
          <span>{c("ignoredConfirm")} {file.ignored.join(", ")}</span>
        </label>}
        <p>{s("review")}</p>
        <button type="button" disabled={busy || (!!file.ignored.length&&!accepted)} onClick={()=>void publish()}
          className={button+" bg-gold text-bg-primary"}>{t("MarketplaceOffer.publish")} ({file.rows.length})</button>
      </>}
      {error&&<p role="alert" className="text-red-400">{error}</p>}
      {saved>0&&<p role="status" className="text-gold">{s("saved",{count:saved})}</p>}
    </div>
  </details>;
}
