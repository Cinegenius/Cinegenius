'use client';

import {useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,Play,X} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import {schoolExternalUrl,schoolGallery,schoolVideoUrl,type SchoolDetails} from '@/lib/schools';
import s from './School.module.css';

export default function SchoolGallery({school,compact,review=false}:{school:SchoolDetails;compact?:boolean;review?:boolean}) {
  const t = useTranslations('Schools');
  const dialog = useRef<HTMLDialogElement>(null);
  const [index,setIndex] = useState<number|null>(null);
  const media = schoolGallery(school);
  const active = index !== null && media[index];
  const reel = schoolExternalUrl(school.showreel);
  const source = (url:string) => review ? '/api/admin/organizations/media?reference='+encodeURIComponent(url) : url;
  if (!reel && !media.length) return null;
  return <section className={s.panel}>
    <div className={s.heading}><h2>{t('images')}</h2>{compact && <a href="#media">{t('all')}<ArrowRight size={15}/></a>}</div>
    <div className={compact ? s.strip : s.gallery}>
      {media.slice(0, compact ? 4 : media.length).map((m,i)=><button key={m.url} type="button" aria-label={m.title || (m.video ? t('video') : t('imageNumber',{number:i+1}))} onClick={()=>{setIndex(i);dialog.current?.showModal();}}>
        <span><MediaImage alt={m.title} src={source(m.url)} fill sizes="(max-width:640px) 45vw, 300px" className="object-cover" mediaSize="thumbnail"/>
        {m.video && <Play fill="white" size={30}/>}</span>
        {!compact && m.title && <strong>{m.title}</strong>}
      </button>)}
    </div>
    {reel && <a className={s.link} href={reel} target="_blank" rel="noopener noreferrer">{t('showreel')} <ArrowUpRight size={18}/></a>}
    <dialog className={s.viewer} ref={dialog} aria-label={t('images')} onClose={()=>setIndex(null)}>
      <div className={s.heading}><b>{active && active.title}</b><button type="button" aria-label={t('close')} onClick={()=>dialog.current?.close()}><X/></button></div>
      {active && <div className={s.frame}>{active.video ?
        <video key={active.url} src={schoolVideoUrl(active.url)} poster={source(active.url)} playsInline controls preload="metadata" aria-label={active.title || t('video')}/> :
        <MediaImage src={source(active.url)} alt={active.title} fill sizes="90vw" className="object-contain"/>}</div>}
      {media.length>1 && index!==null && <div className={s.heading}>
        <button type="button" aria-label={t('previous')} onClick={()=>setIndex((index+media.length-1)%media.length)}><ChevronLeft/></button>
        <span>{index+1} / {media.length}</span>
        <button type="button" aria-label={t('next')} onClick={()=>setIndex((index+1)%media.length)}><ChevronRight/></button>
      </div>}
    </dialog>
  </section>;
}
