"use client";
import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Check,Plus} from 'lucide-react';
import {BOARD_TEMPLATES,BOARD_TEMPLATE_AUDIENCE,templateSections,type BoardTemplate} from '@/lib/workspace-moodboard-layout';
import s from './WorkspaceMoodboardControls.module.css';

const shared=new Set<string>(BOARD_TEMPLATES.filter(k=>BOARD_TEMPLATE_AUDIENCE[k]!=='department'));
export default function WorkspaceMoodboardTemplates({disabled,onApply}:{disabled:boolean;onApply:(template:BoardTemplate)=>void}){
 const t=useTranslations('MoodboardUsability'),st=useTranslations('MoodboardStudio');
 const [audience,setAudience]=useState<'department'|'team'>('department'),[selected,setSelected]=useState<BoardTemplate>('camera');
 const templates=BOARD_TEMPLATES.filter(k=>shared.has(k)===(audience==='team'));
 return <><p>{t('templatesHint')}</p><div className={s.templateFilters} role="group" aria-label={t('templatesTitle')}>
 {(['department','team'] as const).map(k=><button key={k} type="button" aria-pressed={audience===k} onClick={()=>{setAudience(k);setSelected(BOARD_TEMPLATES.find(x=>shared.has(x)===(k==='team'))!);}}>{t(k==='team'?'teamTemplates':'departmentTemplates')}</button>)}
 </div><div className={s.templates}>{templates.map(k=><button key={k} type="button" className={s.template} aria-pressed={selected===k} onClick={()=>setSelected(k)}>
 <div className={s.templatePreview} aria-hidden="true">{templateSections[k].map((section,i)=><div key={`${section}-${i}`} style={{borderColor:['#c8f42a66','#80b8d977','#d6a3d177'][i%3]}}><b>{st('section_'+section)}</b><i/><span/><span/></div>)}</div>
 <strong>{st('template_'+k)}{selected===k&&<Check size={18}/>}</strong><span>{t('templateDescription_'+k)}</span><small>{t('templateSections',{count:templateSections[k].length})}</small>
 </button>)}</div><p>{t('templateTeamHint')}</p><div className={s.actions}><button type="button" disabled={disabled||!templates.includes(selected)} onClick={()=>onApply(selected)}><Plus size={18}/>{t('useTemplate')} · {st('template_'+selected)}</button></div></>;
}
