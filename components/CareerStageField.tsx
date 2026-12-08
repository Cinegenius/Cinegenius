'use client';
import {useId} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {departments, getDeptLabel} from '@/lib/departments';
import {CAREER_STAGES, careerStageFromCrew, type CareerStage} from '@/lib/career-stage';
export default function CareerStageField({value = 'none', onChange}: {value?: CareerStage; onChange: (v: CareerStage) => void}) {
  const t = useTranslations('CareerStage'), id = useId();
  return <div className="mb-5"><label className="block text-sm text-text-primary" htmlFor={id}>{t('label')}</label><select id={id} value={value} aria-describedby={`${id}-help`} onChange={e => onChange(e.target.value as CareerStage)} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary">{CAREER_STAGES.map(stage => <option key={stage} value={stage}>{t(stage)}</option>)}</select><p id={`${id}-help`} className="mt-2 text-xs leading-5 text-text-muted">{t('help')}</p></div>;
}
export function CareerStageBadge({crew}: {crew: unknown}) {
  const t = useTranslations('CareerStage'), stage = careerStageFromCrew(crew);
  return stage === 'none' ? null : <p className="my-2 text-sm font-medium text-gold">{t(stage)}</p>;
}
export function CareerDepartmentField({value, onChange}: {value: string[]; onChange: (ids: string[]) => void}) {
  const t = useTranslations(), taxonomy = useTranslations('Taxonomy'), animals = useTranslations('FilmAnimals'), locale = useLocale();
  return <fieldset className="mb-5"><legend className="mb-2 text-sm text-text-primary">{t('setup.copy3')}</legend><div className="flex flex-wrap gap-2">{departments.map(dept => <button type="button" key={dept.id} aria-pressed={value.includes(dept.id)} onClick={() => onChange(value.includes(dept.id) ? value.filter(id => id !== dept.id) : [...value, dept.id])} className={`min-h-11 rounded-xl border px-3 py-2 text-sm ${value.includes(dept.id) ? 'border-gold bg-gold/10 text-gold' : 'border-border text-text-secondary'}`}>{getDeptLabel(dept, locale, animals, taxonomy)}</button>)}</div></fieldset>;
}
