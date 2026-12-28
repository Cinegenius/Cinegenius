'use client';

import {startTransition, useOptimistic, useRef, useState} from 'react';
import {useRouter} from 'next/navigation';
import {SlidersHorizontal} from 'lucide-react';
import DirectoryChoices from '@/components/DirectoryChoices';
import {schoolHref, type SchoolFilters} from './school-filters';
import styles from './Schools.module.css';

type Group = {label: string; options: {value: string; label: string}[]};
type Props = {
  label: string;
  applied: SchoolFilters;
  subjects: Group;
  kinds: Group;
  countries: Group;
};

export default function SchoolFilterToggle({label, applied, subjects, kinds, countries}: Props) {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useOptimistic(applied);
  const button = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const count = filters.subject.length + filters.kind.length + Number(!!filters.country);
  function change(values: Partial<SchoolFilters>) {
    const input = button.current?.form?.elements.namedItem('q');
    const q = input instanceof HTMLInputElement ? input.value.trim().slice(0,120) : filters.q;
    const next = {...filters, ...values, q};
    startTransition(() => {
      setFilters(next);
      router.push(schoolHref(next), {scroll:false});
    });
  }
  return <>
    <button type="button" ref={button} form="school-search" className={styles.filterToggle}
      aria-controls="school-options" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <SlidersHorizontal size={19} aria-hidden="true"/>
      <span>{label}</span>
      {count > 0 && <b>{count}</b>}
    </button>
    <div className={styles.chooser}>
      <DirectoryChoices {...subjects} values={filters.subject} onChange={subject => change({subject})}/>
      <div id="school-options" hidden={!open}>
        <DirectoryChoices {...kinds} values={filters.kind} onChange={kind => change({kind})}/>
        <DirectoryChoices {...countries} multiple={false} values={filters.country ? [filters.country] : []}
          onChange={([country = '']) => change({country})}/>
      </div>
    </div>
  </>;
}
