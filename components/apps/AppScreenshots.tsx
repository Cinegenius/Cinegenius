'use client';

import {useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Expand} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import Lightbox from '@/components/Lightbox';

export default function AppScreenshots({images,name,review=false}:{images:string[];name:string;review?:boolean}) {
 const t=useTranslations('Apps'),gallery=useTranslations('MediaGallery');
 const [active,setActive]=useState<number|null>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 if(!images.length)return null;
 const close=()=>{setActive(null);trigger.current?.focus({preventScroll:true});};
 return <>
  <div className="my-7 flex items-start snap-x gap-4 overflow-x-auto pb-3" aria-label={t('fields.screenshots')}>
   {images.map((src,i)=><button key={src} type="button" aria-label={gallery('enlarge',{number:i+1})} aria-haspopup="dialog"
    className="relative flex max-w-[90%] shrink-0 cursor-zoom-in snap-start overflow-hidden rounded-xl border border-border bg-bg-primary p-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
    onClick={event=>{trigger.current=event.currentTarget;setActive(i);}}>
    <MediaImage src={src} alt={`${t('screenshot',{name})} ${i+1}`} width={1200} height={900} sizes="(max-width:640px) 85vw, 800px" className="block h-auto max-h-[min(440px,60svh)] w-auto max-w-full" unoptimized={review}/>
    <span className="absolute bottom-2 right-2 rounded-lg border border-border bg-bg-secondary p-2 text-text-primary" aria-hidden="true"><Expand size={18}/></span>
   </button>)}
  </div>
  {active!==null&&<Lightbox manageFocus images={images} activeIndex={active} alt={t('screenshot',{name})} onClose={close}
   onPrev={()=>setActive(i=>((i??0)-1+images.length)%images.length)} onNext={()=>setActive(i=>((i??0)+1)%images.length)}/>}
 </>;
}
