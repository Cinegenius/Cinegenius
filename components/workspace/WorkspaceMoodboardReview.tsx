"use client";
import {useEffect,useState} from 'react';
import {useTranslations} from 'next-intl';
import type {WorkspaceBoardFeedback} from '@/lib/browser-workspace-moodboard';
import s from './WorkspaceMoodboardWorkflow.module.css';
export default function WorkspaceMoodboardReview({items,disabled,onChange,onPending}:{items:WorkspaceBoardFeedback[];disabled:boolean;onChange:(items:WorkspaceBoardFeedback[])=>void;onPending:(value:boolean)=>void}){
 const t=useTranslations('MoodboardWorkflow'),[text,setText]=useState(''),[all,setAll]=useState(false);
 useEffect(()=>{onPending(!!text.trim());return()=>onPending(false);},[text,onPending]);
 return <section className={s.review}><h3>{t('feedback')}</h3><p>{t('feedbackHint')}</p><label className={s.check}><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>{t('showResolved')}</label><ul>{items.filter(i=>all||!i.resolved).map(item=><li key={item.id}><p>{item.text}</p><button disabled={disabled} aria-pressed={item.resolved} onClick={()=>onChange(items.map(i=>i.id===item.id?{...i,resolved:!i.resolved}:i))}>{t(item.resolved?'reopen':'resolve')}</button></li>)}</ul><label>{t('newFeedback')}<textarea aria-label={t('newFeedback')} value={text} maxLength={2000} disabled={disabled} onChange={e=>setText(e.target.value)}/></label><button disabled={disabled||!text.trim()||items.length>=32} onClick={()=>{onChange([...items,{id:crypto.randomUUID(),text:text.trim(),resolved:false}]);setText('');}}>{t('addFeedback')}</button>{text&&<button disabled={disabled} onClick={()=>setText('')}>{t('close')}</button>}</section>;
}
