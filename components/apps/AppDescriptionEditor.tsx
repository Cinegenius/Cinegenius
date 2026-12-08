'use client';

import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Bold,Heading2,List,ListOrdered} from 'lucide-react';
import {formatAppDescription,type DescriptionFormat} from '@/lib/app-description';
import AppDescription from './AppDescription';

export default function AppDescriptionEditor({value,onChange,invalid,className,id='app-description',label,maxLength=6000}:{value:string;onChange:(value:string)=>void;invalid:boolean;className:string;id?:string;label?:string;maxLength?:number}) {
 const t=useTranslations('Apps'),input=useRef<HTMLTextAreaElement>(null),[preview,setPreview]=useState(false);
 const showingPreview=preview&&!invalid;
 useEffect(()=>{if(invalid)input.current?.focus();},[invalid]);
 const format=(kind:DescriptionFormat)=>{
  const field=input.current;if(!field)return;
  const next=formatAppDescription(value,field.selectionStart,field.selectionEnd,kind);
  if(next.value.length>maxLength)return;
  onChange(next.value);
  requestAnimationFrame(()=>{field.focus();field.setSelectionRange(next.start,next.end);});
 };
 return <div className="min-w-0 text-sm">
  <label htmlFor={id}>{label ?? t('fields.description')}</label>
  <div className="mt-2 flex flex-wrap items-center gap-1" role="group" aria-label={t('formatting.label')}>
   {([{kind:'bold',Icon:Bold},{kind:'heading',Icon:Heading2},{kind:'bullets',Icon:List},{kind:'numbered',Icon:ListOrdered}] as const).map(({kind,Icon})=><button key={kind} type="button" disabled={showingPreview} title={t(`formatting.${kind}`)} aria-label={t(`formatting.${kind}`)} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-text-primary hover:border-gold disabled:opacity-40" onClick={()=>format(kind)}><Icon size={18} aria-hidden="true"/></button>)}
   <button type="button" aria-pressed={showingPreview} className="min-h-11 rounded-lg px-3 text-gold" onClick={()=>setPreview(v=>!v)}>{showingPreview?t('edit'):t('formatting.preview')}</button>
  </div>
  <textarea ref={input} id={id} rows={8} maxLength={maxLength} value={value} aria-invalid={invalid} aria-describedby={`${id}-help`} hidden={showingPreview} onFocus={()=>setPreview(false)} onChange={e=>onChange(e.target.value)} className={`${className} mt-2`} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){e.preventDefault();format('bold');}}}/>
  {showingPreview&&<div className="mt-2 min-h-40 rounded-xl border border-border bg-bg-primary p-4" role="region" aria-label={t('formatting.preview')}><AppDescription text={value}/></div>}
  <p id={`${id}-help`} className="mt-2 text-xs leading-relaxed text-text-muted">{t('formatting.help')}</p>
 </div>;
}
