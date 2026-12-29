"use client";

import {useEffect, useRef, useState} from "react";
import {useTranslations} from "next-intl";
import {Check, Download, FileUp, ImagePlus, Video, X} from "lucide-react";
import MediaImage from "@/components/MediaImage";
import {FOCUS_SCREENPLAY_AUDIENCES,focusKinds,type FocusContent} from "@/lib/focus";
import {parseFocusUpload} from "@/lib/focus-media";
import styles from "./Focus.module.css";

const invalidPdf="FocusPdf.invalid", failedPdf="FocusPdf.failed", failedMedia="Focus.uploadError";

type Props = {
  accountId:string;
  content:FocusContent;
  onChange:(patch:Partial<FocusContent>)=>void;
  onBusyChange:(busy:boolean)=>void;
};

export default function FocusUploads({accountId,content,onChange,onBusyChange}:Props) {
  const t=useTranslations();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [pdfBusy,setPdfBusy]=useState(false);
  const request=useRef<AbortController|null>(null);
  const photos=content.photos??[];
  const headers={"X-Focus-Account":accountId};
  useEffect(()=>()=>{request.current?.abort()},[accountId]);

  async function upload(files:File[],kind:"photo"|"video"|"pdf") {
    if(!files.length || request.current) return;
    const video=kind==="video", pdf=kind==="pdf";
    if((pdf && (files.length!==1 || !files[0].size || !/\.pdf$/i.test(files[0].name))) ||
      (kind==="photo" && files.length+photos.length>6) || files.some(file=>file.size>(video?3:4)*1024*1024)){
      setError(pdf?invalidPdf:failedMedia);return;
    }
    const controller=new AbortController();
    request.current=controller;
    setError("");setPdfBusy(pdf);setBusy(true);onBusyChange(true);
    const uploaded:string[]=[];
    try {
      for (const file of files) {
        const data=new FormData();
        const heic=kind==="photo" && (/hei[cf]$/i.test(file.type)||/\.hei[cf]$/i.test(file.name));
        data.set("file",heic?await (await import("@/lib/compressImage")).compressImage(file,{forceCompression:true,maxBytes:4*1024*1024}):file);
        const response=await fetch("/api/upload/focus",{method:"POST",body:data,headers,
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])});
        if(pdf && [400,413,415,422].includes(response.status)) {setError(invalidPdf);return;}
        if(!response.ok) throw new Error();
        const {url}=await response.json();
        const parsed=typeof url==="string" && parseFocusUpload(url);
        if(!parsed || parsed.ownerId!==accountId || parsed.mime!==(pdf?"application/pdf":video?"video/mp4":"image/webp")) throw new Error();
        uploaded.push(url);
      }
    } catch {
      if(!controller.signal.aborted) setError(pdf?failedPdf:failedMedia);
    } finally {
      if(!controller.signal.aborted) {
        if(uploaded.length) onChange(pdf?{screenplay:uploaded[0],screenplayAudience:"private"}:video?{clip:uploaded[0]}:{photos:[...photos,...uploaded],image:content.image||uploaded[0]});
        request.current=null;setPdfBusy(false);setBusy(false);onBusyChange(false);
      }
    }
  }
  function remove(url:string) {
    const rest=photos.filter(photo=>photo!==url);
    onChange(url===content.clip ? {clip:undefined} : {photos:rest,...(content.image===url?{image:rest[0]}:{})});
  }
  const audience=content.screenplayAudience??"private";
  const pdfError=error.startsWith("FocusPdf.");
  return <>
    {focusKinds(content).includes("script") && <fieldset className={styles.upload} disabled={busy} aria-busy={pdfBusy}>
      <legend>{t("Focus.kind.script")}</legend>
      {content.screenplay ? <>
        <div className={styles.flex}>
          <a className={styles.action} href={content.screenplay} download><Download size={18} aria-hidden/>{t("FocusPdf.download")}</a>
          <button className={styles.action} type="button" onClick={()=>onChange({screenplay:undefined,screenplayAudience:"private"})}>
            <X size={16} aria-hidden/>{t("FocusPdf.remove")}
          </button>
        </div>
        <label className={styles.audience}>{t("FocusPdf.audience")}
          <select value={audience} onChange={event=>onChange({
            screenplayAudience:FOCUS_SCREENPLAY_AUDIENCES.find(value=>value===event.target.value)??"private"
          })}>
            {FOCUS_SCREENPLAY_AUDIENCES.map(value=><option key={value} value={value}>{t("FocusPdf."+value)}</option>)}
          </select>
        </label>
        {!["private","members","public"].includes(audience) && <p className={styles.muted}>{t("FocusPdf.roles")}</p>}
      </> : <>
        <p className={styles.muted}>{t("FocusPdf.hint")}</p>
        <label className={styles.file}><FileUp aria-hidden size={18}/>{t("FocusPdf.upload")}
          <input type="file" accept="application/pdf,.pdf" onChange={event=>{
            void upload(Array.from(event.target.files??[]),"pdf");event.target.value="";
          }}/>
        </label>
      </>}
      {pdfBusy && <div role="status">{t("Ui.text_57c7dba7e17bc8")}</div>}
      {pdfError && <div role="alert">{t(error)}</div>}
    </fieldset>}
    <fieldset className={styles.upload} disabled={busy} aria-busy={busy}>
      <legend>{t("profile.sectionPhotos")} · {t("CompanyVideos.video")}</legend>
      <p className={styles.muted}>{t("Focus.formats")}</p>
      <div className={styles.flex}>
        {photos.length<6 && <label className={styles.file}><ImagePlus aria-hidden size={18}/>{t("profile.uploadPhotos")}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={event=>{
            void upload(Array.from(event.target.files??[]),"photo");event.target.value="";
          }}/></label>}
        {!content.clip && <label className={styles.file}><Video aria-hidden size={18}/>{t("CompanyVideos.add")}
          <input type="file" accept="video/mp4,.mp4" onChange={event=>{
            void upload(Array.from(event.target.files??[]),"video");event.target.value="";
          }}/></label>}
      </div>
      <div role="status">{busy && !pdfBusy?t("Ui.text_57c7dba7e17bc8"):error && !pdfError?t(error):""}</div>
      {!!photos.length && <div className={styles.thumbs}>{photos.map((url,i)=><div key={url}>
        <button type="button" aria-label={t("Schools.cover")+" "+(i+1)} aria-pressed={url===content.image} onClick={()=>onChange({image:url})}>
          <MediaImage src={url} width={220} height={150} alt="" unoptimized/>
          {url===content.image && <span><Check size={16} aria-hidden/>{t("Schools.cover")}</span>}
        </button>
        <button type="button" aria-label={t("setup.copy0")+" "+(i+1)} onClick={()=>remove(url)}><X size={18}/></button>
      </div>)}</div>}
      {content.clip && <div><video playsInline controls preload="metadata" src={content.clip} aria-label={t("CompanyVideos.video")}/>
        <button className={styles.action} type="button" onClick={()=>remove(content.clip!)}><X size={16}/>{t("profile.removePhoto")}</button></div>}
    </fieldset>
  </>;
}
