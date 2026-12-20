'use client';

import {useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {ArrowRight,ArrowUpRight,CalendarDays,ChevronDown,ChevronRight,GraduationCap,MapPin,Users} from 'lucide-react';
import {schoolExternalUrl,type SchoolCourse} from '@/lib/schools';
import s from './School.module.css';

type Props = {items:SchoolCourse[]; city?:string; website?:string|null; compact?:boolean; selected?:string};
export default function SchoolCourses({items,city,website,compact,selected}:Props) {
  const t = useTranslations('Schools'), org = useTranslations('Organizations'), locale = useLocale();
  const courses = [...items].sort((a,b)=>(a.start || 'z').localeCompare(b.start || 'z'));
  const [year,setYear] = useState('');
  const years = [...new Set(courses.flatMap(c => c.start ? [c.start.slice(0,4)] : []))];
  const visible = compact ? courses.slice(0,3) : courses.filter(c => !year || c.start?.startsWith(year));
  const [open,setOpen] = useState<string|null>(selected ?? visible[0]?.id);
  const current = visible.find(c => c.id === open);
  const date = (value:string, options:Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
  function facts(course:SchoolCourse) {
    const fields = ['languages','qualification','experience','equipment','price'] as const;
    if (!fields.some(k => course[k])) return null;
    return <section className={s.panel}><h2>{t('facts')}</h2><dl className={s.facts}>
      {fields.map(k => course[k] && <div key={k}><dt>{t(k)}</dt><dd>{course[k]}</dd></div>)}
    </dl></section>;
  }
  const content = <section className={compact ? s.panel : s.list}>
    <div className={s.heading}><h2>{t('courses')}</h2>
      {compact ? <a href="#courses">{t('all')} ({courses.length}) <ArrowRight size={16}/></a> : years.length > 1 &&
        <select aria-label={t('year')} value={year} onChange={e=>{
          setYear(e.target.value);
          setOpen(courses.find(c => !e.target.value || c.start?.startsWith(e.target.value))?.id ?? null);
        }}><option value="">{t('all')}</option>{years.map(y => <option key={y}>{y}</option>)}</select>}
    </div>
    {visible.map(c=>{
      const url = schoolExternalUrl(c.applicationUrl) || schoolExternalUrl(website);
      const expanded = c.id === current?.id;
      const place = c.venue || (c.format === 'online' ? '' : city);
      const badge = <span className={s.badge}>{c.start ? <><strong>{date(c.start,{day:'2-digit'})}</strong>{date(c.start,{month:'short'})}</> : <GraduationCap aria-hidden size={23}/>}</span>;
      const label = <span className={s.rowText}>{!compact && <small>{t('courseKinds.'+c.kind)}</small>}
        <strong>{c.title}</strong>
        {compact && <small>{[t('courseKinds.'+c.kind),c.duration,place,(!place || c.format!=='onsite') && org('format.'+c.format)].filter(Boolean).join(' · ')}</small>}
      </span>;
      const price = c.price && <b className={s.price}>{c.price}</b>;
      if (compact) return <a key={c.id} className={s.row} href={'#courses/'+c.id}>{badge}{label}{price}<ChevronRight aria-hidden size={16}/></a>;
      return <article key={c.id} className={s.panel}>
        <h3><button type="button" className={s.row} aria-expanded={expanded} onClick={()=>setOpen(expanded ? null : c.id)}>
          {badge}{label}{price}<ChevronDown className={expanded ? 'rotate-180':''} size={18}/>
        </button></h3>
        {expanded && <div className={s.body}>
          <div className={s.meta}>
            {c.start && <span><CalendarDays size={16}/>{date(c.start,{dateStyle:'medium'})}{c.end && c.end!==c.start && ' – '+date(c.end,{dateStyle:'medium'})}</span>}
            {c.duration && <span>{c.duration}</span>}
            <span><MapPin size={15}/>{[place,org('format.'+c.format)].filter(Boolean).join(' · ')}</span>
            {c.places && <span><Users size={16}/>{t('places')} · {c.places}</span>}
          </div>
          {c.description && <p className="whitespace-pre-line">{c.description}</p>}
          {c.teacher && <div className={s.row}><span className={s.avatar}>{c.teacher.slice(0,1)}</span><div><b>{c.teacher}</b><small>{t('teacher')}</small></div></div>}
          <div className={s.mobileFacts}>{facts(c)}</div>
          {url && <div className={s.enroll}><a className={s.primary} href={url} target="_blank" rel="noopener noreferrer">{t('applicationUrl')} <ArrowUpRight size={17}/></a><small>{t('external')}</small></div>}
        </div>}
      </article>;
    })}
  </section>;
  if (compact) return content;
  const side = current && facts(current);
  return <div className={side ? s.split : s.list}>{content}{side && <aside className={s.desktopFacts}>{side}</aside>}</div>;
}
