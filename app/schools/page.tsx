import SchoolFollowing from '@/components/schools/SchoolFollowing';
import {publicPageMetadata} from '@/lib/public-page-metadata';
import Link from 'next/link';
import {getLocale, getTranslations} from 'next-intl/server';
import {ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, Clapperboard, GraduationCap, MapPin, Search} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import CompanyLogo from '@/components/CompanyLogo';
import PageHeader from '@/components/PageHeader';
import {schoolAgenda, schoolDirectory, type SchoolCard} from '@/lib/school-directory';
import {SCHOOL_KINDS, type SchoolKind} from '@/lib/schools';
import {SCHOOL_SUBJECTS, isSchoolSubject, schoolSubjectIds, schoolMatchesSearch} from '@/lib/school-subjects';
import {countryName} from '@/lib/places/core';
import styles from './Schools.module.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(){const t=await getTranslations('Schools');return publicPageMetadata('/schools',t('directory'),t('description'));}

export default async function SchoolsPage({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const [params, rows, t, locale, shared, ui] = await Promise.all([searchParams, schoolDirectory(), getTranslations('Schools'), getLocale(), getTranslations('OrganizationDiscovery'), getTranslations()]);
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 120) : '';
  const kind = SCHOOL_KINDS.includes(params.kind as SchoolKind) ? params.kind as SchoolKind : '';
  const subject = isSchoolSubject(params.subject) ? params.subject : '';
  const country = typeof params.country === 'string' && /^[A-Z]{2}$/.test(params.country) ? params.country : '';
  const requestedPage = Math.max(1, Math.min(10000, Number.parseInt(String(params.page), 10) || 1));
  const countries = [...new Set([...rows.map(r => r.place_country_code).filter((v): v is string => !!v), ...(country ? [country] : [])])].sort((a,b) => countryName(a,locale).localeCompare(countryName(b,locale),locale));
  const filtered = rows.filter(r => (!country || r.place_country_code === country) && (!kind || r.kind === kind) && (!subject || schoolSubjectIds(r.subjectIds).includes(subject)) && (!q || schoolMatchesSearch(r, q, id => t(`disciplines.${id}`)))).sort((a,b) => a.name.localeCompare(b.name, locale) || a.id.localeCompare(b.id));
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(filtered.length / 36)));
  const grouped = !q && !kind && !subject;
  const href = (selection: string, p = 1) => `/schools?${new URLSearchParams({...(q ? {q} : {}), ...(subject ? {subject} : {}), ...(country ? {country} : {}), ...(selection ? {kind: selection} : {}), ...(p > 1 ? {page: String(p)} : {})})}`;
  const subjects = SCHOOL_SUBJECTS.filter(id => id === subject || rows.some(row => row.subjectIds?.includes(id)));
  const kinds = SCHOOL_KINDS.filter(id => id === kind || rows.some(row => row.kind === id));
  const hasFilters = !!(q || subject || country || kind);
  const groups = grouped ? SCHOOL_KINDS.map(id => ({id, items: filtered.filter(row => row.kind === id)}))
    .filter(group => group.items.length) : [];
  const multipleGroups = groups.length > 1;

  const solo = filtered.length === 1;
  const preview = solo ? filtered : groups.flatMap(group => group.items.slice(0,6));
  const courses = await schoolAgenda(preview);
  const dateDay = new Intl.DateTimeFormat(locale, {day:'2-digit', timeZone:'UTC'});
  const dateMonth = new Intl.DateTimeFormat(locale, {month:'short', timeZone:'UTC'});

  function cards(items: SchoolCard[]) {
    const Name = grouped ? 'h3' : 'h2';
    return <div className={styles.results}>
      {items.map(item => {
        const place = [item.city, item.place_country_code && countryName(item.place_country_code, locale)].filter(Boolean).join(' · ');
        const fields = schoolSubjectIds(item.subjectIds);
        return <Link key={item.id} href={`/schools/${encodeURIComponent(item.slug)}`} className={styles.school} data-school-card="">
          {item.cover && <div className={styles.cover}><MediaImage src={item.cover} alt="" fill mediaSize="thumbnail"
              sizes={solo ? "(max-width:520px) 95vw, 480px" : "(max-width:1040px) 47vw, 24vw"} className="object-cover"/></div>}
          <div className={styles.logo}>
            {item.logo_url
              ? <CompanyLogo src={item.logo_url} name={item.name} background={item.logoBackground ?? 'none'} className="h-full w-full p-2"/>
              : <GraduationCap size={36} aria-hidden="true"/>}
          </div>
          <div className={styles.copy}>
            {!multipleGroups && <p className={styles.kind}>{t(`kinds.${item.kind}`)}</p>}
            <Name>{item.name}</Name>
            {place && <p className={styles.location}><MapPin size={15} aria-hidden="true"/>{place}</p>}
            {fields.length > 0 && <ul className={styles.subjects} aria-label={t('subjects')}>
              {fields.map(id => <li key={id}>{t(`disciplines.${id}`)}</li>)}
            </ul>}
          </div>
          <span className={styles.open}><span>{ui('profile.viewProfile')}</span><ArrowRight size={19} aria-hidden="true"/></span>
        </Link>;
      })}
    </div>;
  }

  return <div data-school-surface="" data-frame-directory="schools" className={styles.directory}>
    <PageHeader badge={ui('nav.jobsEducation')} directoryTitle={ui('nav.schools')} title={t('directory')} description={t('description')}
      cta={{label:t('create'), href:'/schools/manage'}}/>
    <div className="site-container">
      <SchoolFollowing/>
      <form method="get" action="/schools" className={styles.filters} role="search" aria-label={t('directory')}>
        <label className={styles.query}>
          <Search size={19} aria-hidden="true"/><span className="sr-only">{t('search')}</span>
          <input type="search" name="q" defaultValue={q} placeholder={t('search')} maxLength={120}/>
        </label>
        {subjects.length > 0 && <label>
          <span className="sr-only">{t('subjects')}</span>
          <select name="subject" defaultValue={subject}>
            <option value="">{t('allSubjects')}</option>
            {subjects.map(id => <option key={id} value={id}>{t(`disciplines.${id}`)}</option>)}
          </select><ChevronDown size={16} aria-hidden="true"/>
        </label>}
        {kinds.length > 0 && <label>
          <span className="sr-only">{t('kind')}</span>
          <select name="kind" defaultValue={kind}>
            <option value="">{t('allKinds')}</option>
            {kinds.map(id => <option key={id} value={id}>{t(`kinds.${id}`)}</option>)}
          </select><ChevronDown size={16} aria-hidden="true"/>
        </label>}
        {countries.length > 0 && <label>
          <span className="sr-only">{t('country')}</span>
          <select name="country" defaultValue={country}>
            <option value="">{t('allCountries')}</option>
            {countries.map(code => <option key={code} value={code}>{countryName(code,locale)}</option>)}
          </select><ChevronDown size={16} aria-hidden="true"/>
        </label>}
        <button type="submit">{t('search')}</button>
      </form>
      {hasFilters && <Link className={styles.reset} href="/schools">{ui('common.resetFilters')}</Link>}
      {!filtered.length && <p className={styles.empty}>{t('empty')}</p>}
      {filtered.length > 0 && <div className={styles.collection} data-school-results="" data-solo={solo || undefined}>
        {grouped ? groups.map(({id, items}) => <section className={styles.group} key={id} data-school-group={id}>
          {multipleGroups && <h2 className={styles.nativeTitle}>{t(`kinds.${id}`)}</h2>}
          <h2 className={styles.bar} data-school-heading=""><GraduationCap size={21} aria-hidden="true"/>{t(`groups.${id}`)}</h2>
          {cards(items.slice(0,6))}
          {items.length > 6 && <Link href={href(id)} className={styles.all}>{t('all')}<ArrowRight size={16} aria-hidden="true"/></Link>}
        </section>) : <>
          {cards(filtered.slice((page-1)*36, page*36))}
          {filtered.length > 36 && <nav className={styles.pages} aria-label={shared('pages')}>
            {page > 1 && <Link href={href(kind,page-1)}>{shared('previous')}</Link>}
            {page*36 < filtered.length && <Link href={href(kind,page+1)}>{shared('next')}</Link>}
          </nav>}
        </>}
        {courses.length > 0 && <section className={styles.agenda} data-school-agenda="">
          <h2 className={styles.bar} data-school-heading=""><CalendarDays size={21} aria-hidden="true"/>{t('courses')}</h2>
          {courses.map(({school,id,title,start,kind}) => {
            const when = start && new Date(start+'T00:00:00Z');
            return <Link key={school.id+':'+id} href={'/schools/'+encodeURIComponent(school.slug)+'#courses/'+id}>
              {when ? <time dateTime={start}><b>{dateDay.format(when)}</b>{dateMonth.format(when)}</time>
                : <GraduationCap size={22} aria-hidden="true"/>}
              <span><strong>{title}</strong><small>{[school.name, school.city, t('courseKinds.'+kind)].filter(Boolean).join(' · ')}</small></span>
              <ArrowUpRight size={19} aria-hidden="true"/>
            </Link>;
          })}
        </section>}
      </div>}
      <div className={styles.student}>
        <Link href="/projects/neu"><Clapperboard size={20} aria-hidden="true"/>{t('studentProjects')}<ArrowUpRight size={17} aria-hidden="true"/></Link>
      </div>
    </div>
  </div>;
}
