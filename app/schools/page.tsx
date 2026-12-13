import {publicPageMetadata} from '@/lib/public-page-metadata';
import Link from 'next/link';
import {getLocale, getTranslations} from 'next-intl/server';
import {GraduationCap, ArrowRight} from 'lucide-react';
import CompanyLogo from '@/components/CompanyLogo';
import PageHeader from '@/components/PageHeader';
import {schoolDirectory, type SchoolCard} from '@/lib/school-directory';
import {SCHOOL_KINDS, type SchoolKind} from '@/lib/schools';
import {SCHOOL_SUBJECTS, isSchoolSubject, schoolSubjectIds, schoolMatchesSearch} from '@/lib/school-subjects';
import {countryName} from '@/lib/places/core';
export const dynamic = 'force-dynamic';
export async function generateMetadata(){const t=await getTranslations('Schools');return publicPageMetadata('/schools',t('directory'),t('description'));}

export default async function SchoolsPage({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const [params, rows, t, locale, shared] = await Promise.all([searchParams, schoolDirectory(), getTranslations('Schools'), getLocale(), getTranslations('OrganizationDiscovery')]);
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
  const cards = (items: SchoolCard[]) => <div className={grouped ? "flex snap-x gap-3 overflow-x-auto pb-3 md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" : "grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"}>{items.map(item => <Link href={`/schools/${encodeURIComponent(item.slug)}`} key={item.id} className={`flex min-w-0 snap-start shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-bg-secondary transition-colors hover:border-gold/50 ${grouped ? "w-56 md:w-auto" : "w-auto"}`}>
    <div className="relative flex h-28 items-center justify-center border-b border-border bg-bg-primary">{item.logo_url ? <CompanyLogo src={item.logo_url} name={item.name} background={item.logoBackground ?? "none"} className="h-full w-full p-4"/> : <GraduationCap size={40} className="text-gold"/>}</div>
    <div className="flex flex-1 flex-col p-3"><h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-text-primary">{item.name}</h3><p className="mt-2 line-clamp-2 min-h-8 text-xs leading-4 text-text-muted">{[item.city,item.place_country_code ? countryName(item.place_country_code,locale) : ''].filter(Boolean).join(' · ')}</p></div>
  </Link>)}</div>;
  return <main className="min-h-screen"><PageHeader badge="CineGenius" image="/photo-bg.jpg" title={t('directory')} description={t('description')}><Link href="/schools/manage" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-semibold text-black">{t('create')}<ArrowRight size={17}/></Link></PageHeader>
    <section className="site-container pb-28">
      <Link href="/projects/neu" className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm text-gold">{t('studentProjects')}<ArrowRight size={16}/></Link>
      <form method="get" action="/schools" className="mb-8 grid gap-3 rounded-2xl border border-border bg-bg-secondary p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="min-w-0 text-xs text-text-muted">{t('search')}<input name="q" defaultValue={q} maxLength={120} className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary"/></label>
        <label className="min-w-0 text-xs text-text-muted">{t('subjects')}<select name="subject" defaultValue={subject} className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary"><option value="">{t('allSubjects')}</option>{SCHOOL_SUBJECTS.filter(id => id === subject || rows.some(row => schoolSubjectIds(row.subjectIds).includes(id))).map(id => <option key={id} value={id}>{t(`disciplines.${id}`)}</option>)}</select></label>
        <label className="min-w-0 text-xs text-text-muted">{t('kind')}<select name="kind" defaultValue={kind} className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary"><option value="">{t('allKinds')}</option>{SCHOOL_KINDS.filter(k => k === kind || rows.some(r => r.kind === k)).map(k => <option key={k} value={k}>{t(`kinds.${k}`)}</option>)}</select></label>
        <label className="min-w-0 text-xs text-text-muted">{t('country')}<select name="country" defaultValue={country} className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary"><option value="">{t('allCountries')}</option>{countries.map(code => <option key={code} value={code}>{countryName(code,locale)}</option>)}</select></label>
        <button className="min-h-11 self-end rounded-xl border border-border px-4 text-sm text-gold">{t('search')}</button>
      </form>
      {!filtered.length && <p className="rounded-xl border border-border bg-bg-secondary p-6 text-sm text-text-secondary">{t('empty')}</p>}
      {grouped ? SCHOOL_KINDS.map(k => { const list = filtered.filter(row => row.kind === k); return list.length ? <section key={k} className="mb-7"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-display text-xl text-text-primary">{t(`kinds.${k}`)}</h2><Link href={href(k)} className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm text-gold">{t('all')}<ArrowRight size={16}/></Link></div>{cards(list.slice(0,6))}</section> : null; }) : <>{cards(filtered.slice((page-1)*36, page*36))}<nav className="mt-5 flex gap-6" aria-label={shared('pages')}>{page > 1 && <Link className="min-h-11 text-gold" href={href(kind,page-1)}>{shared('previous')}</Link>}{page*36 < filtered.length && <Link className="min-h-11 text-gold" href={href(kind,page+1)}>{shared('next')}</Link>}</nav></>}
    </section>
  </main>;
}
