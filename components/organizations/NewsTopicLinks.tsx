'use client';

import {useLayoutEffect, useRef} from 'react';
import Link from 'next/link';
import styles from './NewsEditorial.module.css';

type Topic = {value: string; label: string; active: boolean};
type Props = {label: string} & (
 {topics: (Topic & {href: string})[]; onSelect?: undefined; pending?: undefined} |
 {topics: Topic[]; onSelect: (value: string) => void; pending: boolean}
);

/** The website uses links; immediate app filters share their existing apply action. */
export default function NewsTopicLinks(props: Props) {
 const nav = useRef<HTMLElement>(null);
 const active = props.topics.find(topic => topic.active)?.value;
 const immediate = Boolean(props.onSelect);
 useLayoutEffect(() => {
  if (!immediate) return;
  const element = nav.current, selected = element?.querySelector('[aria-current="page"]');
  if (!element || !selected) return;
  const bounds = element.getBoundingClientRect(), item = selected.getBoundingClientRect();
  const delta = item.left < bounds.left ? item.left - bounds.left : item.right > bounds.right ? item.right - bounds.right : 0;
  if (delta) element.scrollLeft += delta;
 }, [active, immediate]);
 return <nav ref={nav} aria-label={props.label} className={styles.topicLinks} data-news-topics>
  {props.onSelect ? props.topics.map(topic => <button key={topic.value} type="button"
   aria-current={topic.active ? 'page' : undefined} disabled={props.pending}
   className="min-h-11" onClick={() => props.onSelect?.(topic.value)}>{topic.label}</button>)
   : props.topics.map(topic => <Link key={topic.value} href={topic.href}
    aria-current={topic.active ? 'page' : undefined} className="min-h-11">{topic.label}</Link>)}
 </nav>;
}
