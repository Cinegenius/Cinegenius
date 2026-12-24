'use client';

import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {Award,Layers,LayoutGrid,ArrowLeft,ArrowRight,ArrowUpRight,ChevronDown,ChevronRight,Globe,GraduationCap,MapPin,Play,Share2} from 'lucide-react';
import CompanyLogo from '@/components/CompanyLogo';
import ProfileLinks from '@/components/ProfileLinks';
import AppDescription from '@/components/apps/AppDescription';
import MediaImage from '@/components/MediaImage';
import {schoolImages,type SchoolDetails} from '@/lib/schools';
import type {SchoolFilm,SchoolPerson} from '@/lib/schools';
import SchoolCourses from './SchoolCourses';
import SchoolGallery from './SchoolGallery';
import SchoolFollowing from './SchoolFollowing';
import s from './School.module.css';
import look from './Institution.module.css';

function subscribe(update:()=>void) {
  window.addEventListener('hashchange',update);
  return ()=>window.removeEventListener('hashchange',update);
}

// Keep the overview to one brief thought. Full text retains its original formatting.
function schoolIntro(text:string) {
  const plain = text.replace(/^(?:#{1,3}|[-*•])\s+/gm,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
  const start = Array.from(plain).slice(0,170).join('');
  const sentence = start.match(/^.{60,}?(?:[.!?](?=\s|$)|[。！？])/u)?.[0];
  if (sentence) return sentence;
  const words = start.replace(/\s+\S*$/u,'').trim();
  return (words.length >= 90 ? words : start.trimEnd())+'…';
}

function People({people}:{people:SchoolPerson[]}) {
  const t=useTranslations('Schools');
  return <section className={s.panel}><h2>{t('crew')}</h2>
    {people.map(({name,slug,role},i)=>{
      const content = <><span className={s.avatar}>{name.slice(0,1)}</span><span className={s.rowText}><b>{name}</b><small>{role}</small></span></>;
      return slug ? <Link className={s.row} key={i} href={'/profile/'+encodeURIComponent(slug)}>{content}<ChevronRight size={16}/></Link> : <div key={i} className={s.row}>{content}</div>;
    })}
  </section>;
}
function FilmList({films,compact}:{films:SchoolFilm[];compact?:boolean}) {
  const t=useTranslations('Schools');
  if (!films.length) return null;
  return <section className={s.panel}><div className={s.heading}><h2>{t('films')}</h2>{compact && <a href="#films">{t('all')}<ArrowRight size={16}/></a>}</div>
    {films.slice(0,compact?2:films.length).map(f=><a key={f.id} className={s.row} href={'#films/'+f.id}>
      {f.poster && <MediaImage src={f.poster} alt="" width={76} height={52} className="h-14 w-16 rounded-lg object-contain"/>}
      <span className={s.rowText}><strong>{f.title}</strong><small>{f.year}</small></span><ChevronRight size={16}/>
    </a>)}
  </section>;
}

type Props={school:SchoolDetails;slug:string;name:string;city?:string;description:string;logo?:string|null;website?:string|null;profileLinks?:unknown;films:SchoolFilm[];children?:ReactNode;notice?:ReactNode};
export default function SchoolProfile({school,slug,name,city,description,logo,website,profileLinks,films,children,notice}:Props) {
  const t=useTranslations('Schools');
  const [expanded,setExpanded]=useState(false);
  const [subjectsOpen,setSubjectsOpen]=useState(false);
  const [shareMessage,setShareMessage]=useState('');
  const [hash,selected]=useSyncExternalStore(subscribe,()=>window.location.hash.slice(1),()=>'').split('/');
  const portrait = schoolImages(school)[0];
  const people = films.flatMap(f=>f.crew);
  const film = films.find(f=>f.id===selected) ?? films[0];
  const tabs = {overview:t('overview'),courses:school.courses.length && t('courses'),films:films.length && t('films'),
    people:people.length && t('crew'),media:!!(schoolImages(school).length || school.showreel) && t('images')};
  const tab = Object.hasOwn(tabs,hash) && tabs[hash as keyof typeof tabs] ? hash : 'overview';
  const navigation=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const bar = navigation.current;
    if (!bar || !hash || hash==='school-exchange') return;
    const header = document.querySelector('.site-header-row');
    if (bar.getBoundingClientRect().top < (header?.getBoundingClientRect().bottom ?? 64)) {
      bar.scrollIntoView({block:'start',behavior:'instant'});
    }
    bar.querySelector('[aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[hash,selected]);
  const courseProps={items:school.courses,city,website};
  const fields=[...new Set([...(school.subjectIds??[]).map(id=>t('disciplines.'+id)),...school.subjects.split('·').map(v=>v.trim()).filter(Boolean)])];
  const org=useTranslations('Organizations');
  const firstCourse=[...school.courses].sort((a,b)=>(a.start || 'z').localeCompare(b.start || 'z'))[0];
  const spotlight=tab==='overview' && !!(portrait || firstCourse);
  // Some course titles include a separate level. Keep both halves verbatim.
  const titleParts=firstCourse?.title.split(/\s+\|\s+/u);
  const hasLevel=titleParts?.length===2 && titleParts[1].length<=28;
  const qualification=firstCourse?.qualification && school.courses.every(c=>c.qualification===firstCourse.qualification)
    ? firstCourse.qualification : null;
  async function share() {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) await navigator.share({url,title:name});
      else { await navigator.clipboard.writeText(url); setShareMessage(t('copied')); }
    } catch(error) { if (!(error instanceof Error && error.name==='AbortError')) setShareMessage(url); }
  }
  return <div data-school-surface="" data-school-showcase={spotlight} className={s.school+' '+look.institution}>
    <div className={s.banner}><div className="site-container">
      <div className={s.tools}>
        <Link href="/schools"><ArrowLeft size={17}/>{t('directory')}</Link>
        <button type="button" aria-label={t('share')} onClick={share}><Share2 size={17}/><span>{t('share')}</span></button>
      </div>
      {shareMessage && <p role="status" className="select-all text-end text-sm">{shareMessage}</p>}
      <div className={s.identity}>
        <div className={s.logo}>
          {portrait && <a href="#media" aria-label={t('images')} className={s.portrait}>
            <MediaImage src={portrait} alt="" fill sizes="(max-width:640px) 36vw, 380px" className="object-cover" />
          </a>}
          {logo ? <CompanyLogo src={logo} name={name} background={school.logoBackground ?? 'none'} className="h-full w-full p-2"/> : <GraduationCap size={38}/>}</div>
        <div><h1>{name}</h1><div className={s.meta}>{city && <span><MapPin size={16}/>{city}</span>}<span><GraduationCap size={17}/>{t('kinds.'+school.kind)}</span></div></div>
        <div className={s.actions}>
          {website && <a href={website} target="_blank" rel="noopener noreferrer"><Globe size={16}/>{t('website')} <ArrowUpRight size={16}/></a>}
          <SchoolFollowing item={{slug,name}}/>
        </div>
      </div>
    </div></div>
    <div ref={navigation} className={s.navigation}><nav className="site-container" aria-label={name}>
      {Object.entries(tabs).filter(([,label])=>!!label).map(([key,label])=><a aria-current={tab===key?'page':undefined} href={'#'+key} key={key}>{label}</a>)}
    </nav></div>
    <div className={'site-container '+s.content}>
      {tab==='overview' && <>
        <div className={s.grid}>
          {spotlight && <>
            <div className={look.showcase}>
              {logo && <div className={look.mark}><CompanyLogo src={logo} name={name} background={school.logoBackground ?? 'none'} className="h-full w-full p-4"/></div>}
              {portrait ? <a href="#media" className={look.visual}>
                <MediaImage src={portrait} alt="" fill sizes="(max-width:900px) 95vw, 560px"/>
                <span className={look.caption}><LayoutGrid size={15}/>{t('images')}</span>
              </a> : <a href={'#courses/'+firstCourse.id} className={look.visual+' '+look.poster}>
                <span><GraduationCap size={21}/>{hasLevel ? titleParts[0] : fields[0] || t('courseKinds.'+firstCourse.kind)}</span>
                <strong data-short={hasLevel}>{hasLevel ? titleParts[1] : firstCourse.title}</strong>
                <span className={look.caption}><LayoutGrid size={15}/>{t('courses')}</span>
              </a>}
            </div>
            <dl className={look.summary}>
              {city && <div><dt><MapPin size={18}/>{org('city')}</dt><dd>{city}</dd></div>}
              {fields.length>0 && <div><dt><Layers size={18}/>{t('subjects')}</dt><dd>{fields[0]}{fields.length>1 && ' +'+(fields.length-1)}</dd></div>}
              {firstCourse && <div><dt><GraduationCap size={18}/>{t('courses')}</dt><dd>{school.courses.length}</dd></div>}
              <div><dt><Award size={18}/>{t(qualification?'qualification':'kind')}</dt><dd>{qualification || t('kinds.'+school.kind)}</dd></div>
            </dl>
          </>}
          <div className={s.stack}>
            <section className={s.panel+' '+s.about}><h2>{t('about')}</h2>
              {!expanded && description?.length>275 && <p className={s.intro}>{schoolIntro(description)}</p>}
              {description && <AppDescription text={!expanded && description.length>275 ? description.slice(0,270).replace(/\s+\S*$/,'')+'…' : description}/>}
              {description?.length>275 && <button type="button" className={s.link} onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{t(expanded?'less':'more')} <ChevronDown size={16} className={expanded?'rotate-180':''}/></button>}
              <ProfileLinks value={profileLinks}/>
              {!!fields.length && <>
                <button type="button" className={s.subjectToggle} aria-expanded={subjectsOpen} aria-controls="school-subjects" onClick={()=>setSubjectsOpen(!subjectsOpen)}>
                  <span>{t('subjects')} ({fields.length})</span><ChevronDown aria-hidden size={17} className={subjectsOpen?'rotate-180':''}/>
                </button>
                <div id="school-subjects" className={s.tags}>{fields.map(label=><span key={label}>{label}</span>)}</div>
              </>}
            </section>
            <SchoolGallery school={school} compact/>
            <FilmList films={films} compact/>
          </div>
          <div className={s.stack}>
            {!!school.courses.length && <SchoolCourses {...courseProps} compact/>}
            {notice}
          </div>
        </div>
        {children}
      </>}
      {tab==='courses' && <SchoolCourses {...courseProps} key={selected ?? 'all'} selected={selected}/>}
      {tab==='media' && <SchoolGallery school={school}/>}
      {tab==='people' && <People people={people}/>}
      {tab==='films' && film && <div className={s.split}>
        <div className={s.stack}><article className={s.panel}>
          <div className={s.feature}>{film.poster && <figure><MediaImage src={film.poster} alt="" width={160} height={215} className="rounded-lg object-contain"/>{film.credit && <figcaption>{film.credit}</figcaption>}</figure>}
            <div><small>{film.year}</small><h2>{film.title}</h2>
              {film.trailer && <a className={s.primary} href={film.trailer} target="_blank" rel="noopener noreferrer"><Play size={16}/>{t('trailer')}</a>}
            </div>
          </div>
          {film.text && <p>{film.text}</p>}
          <Link className={s.link} href={'/projects/'+film.id}>{t('production')}<ArrowRight size={16}/></Link>
        </article><SchoolGallery school={school} compact/></div>
        <div className={s.stack}>{!!film.crew.length && <People people={film.crew}/>}<FilmList films={films.filter(f=>f.id!==film.id)}/></div>
      </div>}
    </div>
  </div>;
}
