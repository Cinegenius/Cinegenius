"use client";

import {useRef,useState} from "react";
import {ArrowUpRight,Play,X} from "lucide-react";
import {useTranslations} from "next-intl";
import MediaImage from "@/components/MediaImage";
import {vimeoShowreel} from "@/lib/profile-reels";
import type {FocusContent} from "@/lib/focus";
import s from "./Focus.module.css";

type Props=Pick<FocusContent,"title"|"image"|"photos"|"clip"|"vimeo"|"videoFirst">;
export default function FocusMedia({title,image,photos=[],clip,vimeo,videoFirst}:Props) {
  const t=useTranslations();
  const [active,setActive]=useState(false);
  const [playClip,setPlayClip]=useState(false);
  const [photo,setPhoto]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const reel=vimeoShowreel(vimeo);
  const cover=image||photos[0];
  const poster=videoFirst && (reel || clip) ? cover : undefined;
  const video=clip && (videoFirst && !poster && !playClip
    ? <button type="button" className={s.button} onClick={()=>setPlayClip(true)}>
        <Play size={18} aria-hidden/>{t("HomeNews.playVideo")}
      </button>
    : <video src={clip} aria-label={title} controls poster={poster} autoPlay={playClip}
        preload={videoFirst?"none":"metadata"} playsInline className={s.cover}/>);
  const playPoster=poster && !clip && !active;
  const gallery=photos.filter(url=>url!==cover);
  return <>
    {cover && !poster && !active && <button type="button" className="w-full" onClick={()=>{setPhoto(cover);dialog.current?.showModal()}} aria-label={t("AppShots.openPhoto")+" · "+title}>
      <MediaImage className={s.cover} src={cover} alt={title} width={1600} height={900} unoptimized loading="eager"/>
    </button>}
    {videoFirst && !active && video}
    {reel && <>
      <div className={s.flex}>
        <button type="button" className={playPoster?s.poster:s.button} aria-expanded={active} onClick={()=>{setPlayClip(false);setActive(!active)}}>
          {playPoster && <MediaImage className={s.cover} src={poster!} alt="" width={1600} height={900} unoptimized loading="eager"/>}
          <span className={playPoster?s.button:s.flex}>
            {active?<X aria-hidden size={18}/>:<Play aria-hidden size={18}/>}
            {t(active?"HomeNews.close":"HomeNews.playVideo")} · {reel.provider}
          </span>
        </button>
        <a className={s.action} href={reel.href} target="_blank" rel="noopener noreferrer ugc">{t("CompanyVideos.watchOn",{provider:reel.provider})}<ArrowUpRight size={17}/></a>
      </div>
      {active && <iframe title={title} className={s.player} src={reel.embed} allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture"/>}
    </>}
    {!videoFirst && video}
    {!!gallery.length && <div className={s.gallery}>{gallery.map((url,i)=><button type="button" key={url} aria-label={t("AppShots.openPhoto")+" "+(i+1)}
        onClick={()=>{setPhoto(url);dialog.current?.showModal()}}>
        <MediaImage src={url} alt="" unoptimized width={480} height={320}/>
      </button>)}</div>}
    {(gallery.length>0 || (cover && !poster)) && <dialog className={s.lightbox} ref={dialog} aria-label={title} onClose={()=>setPhoto("")}>
      <button type="button" className={s.icon} aria-label={t("HomeNews.close")} onClick={()=>dialog.current?.close()}><X size={19}/></button>
      {photo && <MediaImage src={photo} width={1800} height={1200} mediaSize="detail" alt={title} unoptimized/>}
    </dialog>}
  </>;
}
