'use client';

import {useRef, useState, useSyncExternalStore} from 'react';
import {useTranslations} from 'next-intl';
import {Bookmark, X} from 'lucide-react';
import Link from 'next/link';
import styles from './NewsEditorial.module.css';

type Item = {href: string; title: string};
const changed = 'cg-news-bookmarks-changed';
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener('storage', update);
  };
}

function read(key: string) {
  try { return localStorage.getItem(key) ?? '[]'; } catch { return null; }
}

function items(raw: string | null): Item[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(item => typeof item?.title === 'string'
      && typeof item.href === 'string' && /^\/news\/[^/\\?#\s]+\/[^/\\?#\s]+$/.test(item.href)
      && !item.href.split('/').some((segment: string) => /^([.]|%2e){1,2}$/i.test(segment))) : [];
  } catch { return []; }
}

// Only links to public articles, partitioned like the existing news preferences.
// The destination still checks publication status when the reader opens it.
export default function NewsBookmarks({scope, article}: {scope: string; article?: Item}) {
  const t = useTranslations('HomeNews');
  const key = 'cg:news:saved:' + scope;
  const raw = useSyncExternalStore(subscribe, () => read(key), () => '[]');
  const saved = items(raw);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);

  function toggle(item: Item) {
    try {
      const current = items(localStorage.getItem(key));
      const rest = current.filter(entry => entry.href !== item.href);
      const next = rest.length === current.length ? [item, ...current] : rest;
      if (next.length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      setError(false);
      window.dispatchEvent(new Event(changed));
    } catch { setError(true); }
  }

  if (article) {
    const active = saved.some(item => item.href === article.href);
    const action = active ? t('remove') : t('saveHere');
    const label = action + ' · ' + article.title;
    return <div className={styles.mark}>
      <button type="button" aria-pressed={active} aria-label={label} title={action} onClick={() => toggle(article)}>
        <Bookmark size={19} aria-hidden="true" fill={active ? 'currentColor' : 'none'}/>
      </button>
      {error && <span role="alert">{t('savedUnavailable')}</span>}
    </div>;
  }

  return <>
    <button type="button" className={styles.saved} onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" title={t('saved')}>
      <Bookmark size={17} aria-hidden="true"/><span>{t('saved')}{saved.length > 0 && ' (' + saved.length + ')'}</span>
    </button>
    <dialog ref={dialog} className={styles.readingList} aria-label={t('saved')}>
      <div><strong>{t('saved')}</strong><button type="button" aria-label={t('close')} onClick={() => dialog.current?.close()}><X size={20}/></button></div>
      {error || raw === null ? <p role="alert">{t('savedUnavailable')}</p> : saved.length === 0 && <p>{t('emptySaved')}</p>}
      {saved.map(item => <div key={item.href}>
        <Link href={item.href} prefetch={false} onClick={() => dialog.current?.close()}>{item.title}</Link>
        <button type="button" aria-label={t('remove') + ' · ' + item.title} onClick={() => toggle(item)}><X size={18}/></button>
      </div>)}
    </dialog>
  </>;
}
