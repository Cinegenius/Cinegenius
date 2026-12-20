'use client';
import ProfileLinks from '@/components/ProfileLinks';
import {useId, useState} from 'react';
import {useTranslations} from 'next-intl';
import SchoolCourses from './SchoolCourses';
import SchoolGallery from './SchoolGallery';
import styles from './School.module.css';
import {GraduationCap} from 'lucide-react';
import AppDescription from '@/components/apps/AppDescription';
import {schoolSubjectIds} from '@/lib/school-subjects';
import CompanyLogo from '@/components/CompanyLogo';
import ListingImage from '@/components/ListingImage';
import Lightbox from '@/components/Lightbox';
import {schoolImages, schoolExternalUrl, type SchoolDetails} from '@/lib/schools';

export default function SchoolPresentation({school, name, logo, city, description, website, profileLinks, review = false, preview = false}: {school: SchoolDetails; name: string; logo?: string | null; city?: string; description: string; website?: string | null; profileLinks?: unknown; review?: boolean; preview?: boolean}) {
  const t = useTranslations('Schools');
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
        <ProfileLinks value={profileLinks} website={websiteLink}/>
      </div>
      {!!subjects.length && <ul aria-label={t('subjects')} className="mt-5 flex flex-wrap gap-2">{subjects.map(id => <li key={id} className="rounded-full border border-gold/25 bg-gold/10 px-3 py-2 text-xs text-gold">{t(`disciplines.${id}`)}</li>)}</ul>}
      {description && <div className="mt-6"><AppDescription text={description}/></div>}</div>
    </section>
    <nav aria-label={t('overview')} className="my-5 flex gap-5 overflow-x-auto border-b border-border text-sm text-text-secondary">
      <a href={`#${sectionId("overview")}`} className="flex min-h-11 shrink-0 items-center text-gold">{t('overview')}</a>
      {!!school.courses.length && <a href={`#${sectionId("courses")}`} className="flex min-h-11 shrink-0 items-center">{t('courses')}</a>}
      {(images.length > 0 || showreelLink) && <a href={`#${sectionId("films")}`} className="flex min-h-11 shrink-0 items-center">{t('images')}</a>}
      {!review && !preview && <a href="#school-exchange" className="flex min-h-11 shrink-0 items-center">{t('exchange')}</a>}
    </nav>
    {!!school.courses.length && <div className={styles.editor} id={sectionId('courses')}><SchoolCourses items={school.courses} city={city} website={websiteLink}/></div>}
    {(images.length>0 || showreelLink) && <div className={styles.editor} id={sectionId('films')}><SchoolGallery school={school} review={review}/></div>}
    {school.projectIds?.map(id=><a className="flex min-h-11 break-all text-sm text-gold" key={id} target="_blank" rel="noopener noreferrer" href={'/projects/'+id}>/projects/{id}</a>)}
    {active !== null && <Lightbox images={gallery} activeIndex={active} alt={name} manageFocus onClose={() => setActive(null)} onPrev={() => setActive((active + gallery.length - 1) % gallery.length)} onNext={() => setActive((active + 1) % gallery.length)}/>}
  </div>;
}
