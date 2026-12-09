"use client";

import {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {workspaceText} from '@/lib/browser-workspace-document';

/** Keep incomplete numeric/text input visible; never silently replace an invalid
 * edit with the previous value or send NaN/empty required fields to storage. */
export default function WorkspaceField({label,value,onCommit,type='text',maxLength,disabled=false,min,max,commitOnBlur=false}: {
  label: string; value: string | number; onCommit: (value: string) => void;
  type?: 'text'|'number'|'textarea'; maxLength?: number; disabled?: boolean;
  min?: number; max?: number; step?: number;
  commitOnBlur?: boolean;
}) {
  const t=useTranslations('BrowserWorkspace'), id=useId(),[draft,setDraft]=useState<{base: string; text: string}|null>(null),[invalid,setInvalid]=useState(false);
  const {register,notify}=useFormNavigation(),pending=useRef(false);
  const base=String(value),text=draft?.base===base?draft.text:base;
  useLayoutEffect(()=>{pending.current=text!==base;},[text,base]);
  useEffect(()=>register(Symbol('workspace-field'),{unsafe:()=>pending.current,discard:async()=>{pending.current=false;setDraft(null);setInvalid(false);}}),[register]);
  useEffect(()=>notify(),[text,base,notify]);
  const commit=(nextText=text)=>{
    if(nextText===base){pending.current=false;setDraft(null);setInvalid(false);return;}
    try {
      if(maxLength!==undefined)workspaceText(nextText,maxLength);
      if(type==='number'&&(!nextText.trim()||!Number.isFinite(Number(nextText))||min!==undefined&&Number(nextText)<min||max!==undefined&&Number(nextText)>max))throw new Error('invalid');
      onCommit(nextText);pending.current=false;setDraft(null);setInvalid(false);
    } catch {pending.current=true;setDraft({base,text:nextText});setInvalid(true);}
  };
  const common={id,value:text,disabled,'aria-label':label,onChange:(event: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>{if(commitOnBlur){pending.current=event.target.value!==base;setDraft({base,text:event.target.value});setInvalid(false);}else commit(event.target.value);},onBlur:()=>commit(),'aria-invalid':invalid,'aria-describedby':invalid?id+'-error':undefined};
  // Imported geometry can have arbitrary precision. A stepped HTML constraint
  // rejects valid values (including 0.6 when min=0.05 and step=0.1).
  return <label htmlFor={id}>{label}{type==='textarea'?<textarea {...common}/>:<input {...common} type={type} min={min} max={max} step={type==='number'?'any':undefined} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();commit();}if(event.key==='Escape'){setDraft(null);setInvalid(false);}}}/>}{invalid&&<span id={id+'-error'} role="alert">{t('editInvalid')}</span>}</label>;
}
