"use client";
import {useState,type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import WorkspaceMoodboardDialog from './WorkspaceMoodboardDialog';
import type {WorkspaceMoodboard,WorkspaceMoodboardCard} from '@/lib/browser-workspace-moodboard';
import WorkspaceMoodboardCanvas from './WorkspaceMoodboardCanvas';
import s from './WorkspaceMoodboardWorkflow.module.css';
export default function WorkspaceMoodboardCompare({board,renderCard,onClose}:{board:WorkspaceMoodboard;renderCard:(card:WorkspaceMoodboardCard)=>ReactNode;onClose:()=>void}){
 const t=useTranslations('MoodboardWorkflow'),[left,setLeft]=useState(board.groups?.[0]?.id??''),[right,setRight]=useState(board.groups?.[1]?.id??'');
 return <WorkspaceMoodboardDialog title={t('compare')} onClose={onClose} className={s.compareDialog}><div className={s.comparison}>{[left,right].map((id,i)=><section key={i}><label>{t(i===0?'lookA':'lookB')}<select aria-label={t(i===0?'lookA':'lookB')} value={id} onChange={e=>(i===0?setLeft:setRight)(e.target.value)}>{board.groups?.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label><WorkspaceMoodboardCanvas board={board} frame={id} selection={[]} onSelect={()=>{}} onChange={()=>{}} disabled preview renderCard={renderCard} focus={0}/></section>)}</div></WorkspaceMoodboardDialog>;
}
