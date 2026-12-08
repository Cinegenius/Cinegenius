'use client';
import {useId, useState} from 'react';
import {useTranslations} from 'next-intl';
import {ExternalLink, GraduationCap, ArrowUpRight} from 'lucide-react';
import AppDescription from '@/components/apps/AppDescription';
import {schoolSubjectIds} from '@/lib/school-subjects';
import CompanyLogo from '@/components/CompanyLogo';
import ListingImage from '@/components/ListingImage';
import Lightbox from '@/components/Lightbox';
import {schoolImages, schoolExternalUrl, type SchoolDetails} from '@/lib/schools';

export default function SchoolPresentation({school, name, logo, city, description, website, review = false, preview = false}: {school: SchoolDetails; name: string; logo?: string | null; city?: string; description: string; website?: string | null; review?: boolean; preview?: boolean}) {
  const t = useTranslations('Schools'), org = useTranslations('Organizations');
  const [active, setActive] = useState<number | null>(null);
  const unique = useId();
  const sectionId = (name: string) => `school-${name}-${unique}`;
  const Heading = preview || review ? 'h3' : 'h1';
  const images = schoolImages(school);
  const subjects = schoolSubjectIds(school.subjectIds);
  const source = (url: string) => review ? `/api/admin/organizations/media?reference=${encodeURIComponent(url)}` : url;
  const gallery = images.map(source);
  const websiteLink = schoolExternalUrl(website ?? '');
  const showreelLink = schoolExternalUrl(school.showreel);
  return <div className="min-w-0">
    <section id={sectionId("overview")} className="overflow-hidden rounded-2xl border border-border bg-bg-secondary">
      {school.cover && <button type="button" aria-label={t('openImage')} onClick={() => setActive(0)} className="relative block overflow-hidden aspect-[16/7] w-full bg-bg-primary focus-visible:outline-2 focus-visible:outline-gold sm:aspect-[3/1]"><ListingImage ambient src={source(school.cover)} alt={name} fill sizes="(max-width: 768px) 100vw, 1200px" className="object-contain" priority/></button>}
      <div className="p-5 sm:p-7"><div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
        <div className="relative flex h-20 w-32 shrink-0 sm:h-24 sm:w-40 items-center justify-center rounded-xl border border-border bg-bg-primary">{logo ? <CompanyLogo src={source(logo)} name={name} background={school.logoBackground ?? "none"} className="h-full w-full rounded-xl p-3"/> : <GraduationCap className="text-gold" size={40}/>}</div>
        <div className="min-w-0 flex-1"><p className="text-xs text-text-muted">{t(`kinds.${school.kind}`)}{city ? ` · ${city}` : ''}</p><Heading className="mt-1 break-words font-display text-2xl text-text-primary sm:text-4xl">{name}</Heading>{school.subjects && <p className="mt-2 break-words text-sm text-gold">{school.subjects}</p>}</div>
        {websiteLink && <a href={websiteLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm text-gold">{org('website')}<ArrowUpRight size={17}/></a>}
      </div>
      {!!subjects.length && <ul aria-label={t('subjects')} className="mt-5 flex flex-wrap gap-2">{subjects.map(id => <li key={id} className="rounded-full border border-gold/25 bg-gold/10 px-3 py-2 text-xs text-gold">{t(`disciplines.${id}`)}</li>)}</ul>}
      {description && <div className="mt-6"><AppDescription text={description}/></div>}</div>
    </section>
    <nav aria-label={t('overview')} className="my-5 flex gap-5 overflow-x-auto border-b border-border text-sm text-text-secondary">
      <a href={`#${sectionId("overview")}`} className="flex min-h-11 shrink-0 items-center text-gold">{t('overview')}</a>
      {!!school.courses.length && <a href={`#${sectionId("courses")}`} className="flex min-h-11 shrink-0 items-center">{t('courses')}</a>}
      {(images.length > 1 || showreelLink) && <a href={`#${sectionId("films")}`} className="flex min-h-11 shrink-0 items-center">{t('films')}</a>}
      {!review && !preview && <a href="#school-exchange" className="flex min-h-11 shrink-0 items-center">{t('exchange')}</a>}
    </nav>
    {!!school.courses.length && <section id={sectionId("courses")} className="scroll-mt-28 py-4"><h2 className="mb-4 font-display text-2xl text-text-primary">{t('courses')}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{school.courses.map(c => <article key={c.id} className="flex min-w-0 flex-col rounded-xl border border-sky-400/25 bg-sky-950/40 p-5">
        <p className="text-xs text-gold">{t(`courseKinds.${c.kind}`)}</p><h3 className="mb-4 mt-2 break-words text-lg font-semibold text-text-primary">{c.title}</h3>
        <dl className="space-y-2 text-sm text-text-secondary">{(['duration','languages','qualification'] as const).filter(key => c[key]).map(key => <div key={key}><dt className="text-xs text-text-muted">{t(key)}</dt><dd className="break-words">{c[key]}</dd></div>)}<div><dt className="text-xs text-text-muted">{org('formatLabel')}</dt><dd>{org(`format.${c.format}`)}</dd></div></dl>
        {schoolExternalUrl(c.applicationUrl) && <a href={schoolExternalUrl(c.applicationUrl)!} target="_blank" rel="noopener noreferrer" className="mt-auto flex min-h-11 items-center gap-2 pt-4 text-sm text-gold">{t('applicationUrl')}<ExternalLink size={15}/></a>}
      </article>)}</div>
    </section>}
    {(images.length > 1 || showreelLink) && <section id={sectionId("films")} className="scroll-mt-28 py-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl text-text-primary">{t('films')}</h2>{showreelLink && <a href={showreelLink} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 text-sm text-gold">{t('showreel')}<ExternalLink size={15}/></a>}</div>
      <div className="flex snap-x gap-3 overflow-x-auto pb-2">{images.map((url, index) => <button key={url} type="button" className="relative aspect-[4/3] w-64 shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-bg-secondary focus-visible:outline-2 focus-visible:outline-gold" aria-label={t('imageNumber', {number: index + 1})} onClick={() => setActive(index)}><ListingImage ambient src={source(url)} alt="" fill sizes="256px" className="object-contain"/></button>)}</div>
    </section>}
    {active !== null && <Lightbox images={gallery} activeIndex={active} alt={name} manageFocus onClose={() => setActive(null)} onPrev={() => setActive((active + gallery.length - 1) % gallery.length)} onNext={() => setActive((active + 1) % gallery.length)}/>}
  </div>;
}
