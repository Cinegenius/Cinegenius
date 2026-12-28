"use client";

import {useEffect, useRef, useState} from "react";
import {useTranslations} from "next-intl";
import {Check, ImagePlus, Video, X} from "lucide-react";
import MediaImage from "@/components/MediaImage";
import type {FocusContent} from "@/lib/focus";
import styles from "./Focus.module.css";

type Props = {
  accountId:string;
  content:FocusContent;
  onChange:(patch:Partial<FocusContent>)=>void;
  onBusyChange:(busy:boolean)=>void;
};

export default function FocusUploads({accountId,content,onChange,onBusyChange}:Props) {
  const t=useTranslations();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const request=useRef<AbortController|null>(null);
  const photos=content.photos??[];
  const headers={"X-Focus-Account":accountId};
  useEffect(()=>()=>{request.current?.abort()},[accountId]);

  async function upload(files:File[],video:boolean) {
    if(!files.length || request.current) return;
    if((!video && files.length+photos.length>6) || files.some(file=>file.size>(video?3:4)*1024*1024)){
      setError(true);return;
    }
    const controller=new AbortController();
    request.current=controller;
    setError(false);setBusy(true);onBusyChange(true);
    const uploaded:string[]=[];
    try {
      for (const file of files) {
        const data=new FormData();
        const heic=!video && (/hei[cf]$/i.test(file.type)||/\.hei[cf]$/i.test(file.name));
        data.set("file",heic?await (await import("@/lib/compressImage")).compressImage(file,{forceCompression:true,maxBytes:4*1024*1024}):file);
        const response=await fetch("/api/upload/focus",{method:"POST",body:data,headers,signal:controller.signal});
        if(!response.ok) throw new Error();
        const {url}=await response.json();
        if(typeof url!=="string" || !url.startsWith("/api/media/focus/"+accountId+"/") ||
          !new RegExp("/[a-f0-9]{32}\\."+(video?"mp4":"webp")+"$").test(url)) throw new Error();
        uploaded.push(url);
      }
    } catch {
      if(!controller.signal.aborted) setError(true);
    } finally {
      if(!controller.signal.aborted) {
        if(uploaded.length) onChange(video?{clip:uploaded[0]}:{photos:[...photos,...uploaded],image:content.image||uploaded[0]});
        request.current=null;setBusy(false);onBusyChange(false);
      }
    }
  }
  function remove(url:string) {
    const rest=photos.filter(photo=>photo!==url);
    onChange(url===content.clip ? {clip:undefined} : {photos:rest,...(content.image===url?{image:rest[0]}:{})});
  }
  return <fieldset className={styles.upload} disabled={busy} aria-busy={busy}>
    <legend>{t("profile.sectionPhotos")} · {t("CompanyVideos.video")}</legend>
    <p className={styles.muted}>{t("Focus.formats")}</p>
    <div className={styles.flex}>
      {photos.length<6 && <label className={styles.file}><ImagePlus aria-hidden size={18}/>{t("profile.uploadPhotos")}
        <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={event=>{
          void upload(Array.from(event.target.files??[]),false);event.target.value="";
        }}/></label>}
      {!content.clip && <label className={styles.file}><Video aria-hidden size={18}/>{t("CompanyVideos.add")}
        <input type="file" accept="video/mp4,.mp4" onChange={event=>{
          void upload(Array.from(event.target.files??[]),true);event.target.value="";
        }}/></label>}
    </div>
    <div role="status">{busy?t("Ui.text_57c7dba7e17bc8"):error?t("Focus.uploadError"):""}</div>
    {!!photos.length && <div className={styles.thumbs}>{photos.map((url,i)=><div key={url}>
      <button type="button" aria-label={t("Schools.cover")+" "+(i+1)} aria-pressed={url===content.image} onClick={()=>onChange({image:url})}>
        <MediaImage src={url} width={220} height={150} alt="" unoptimized/>
        {url===content.image && <span><Check size={16} aria-hidden/>{t("Schools.cover")}</span>}
      </button>
      <button type="button" aria-label={t("setup.copy0")+" "+(i+1)} onClick={()=>remove(url)}><X size={18}/></button>
    </div>)}</div>}
    {content.clip && <div><video playsInline controls preload="metadata" src={content.clip} aria-label={t("CompanyVideos.video")}/>
      <button className={styles.action} type="button" onClick={()=>remove(content.clip!)}><X size={16}/>{t("profile.removePhoto")}</button></div>}
  </fieldset>;
}
