'use client';

import {useAuth} from '@clerk/nextjs';
import Link from 'next/link';
import {useState, useSyncExternalStore} from 'react';
import {Check, Plus} from 'lucide-react';
import {useTranslations} from 'next-intl';

type Item = {slug:string; name:string};
const changed = 'cg-school-follow';
function subscribe(update:()=>void) {
  window.addEventListener(changed,update);
  window.addEventListener('storage',update);
  return () => {
    window.removeEventListener(changed,update);
    window.removeEventListener('storage',update);
  };
}
function read(key:string) {
  try { return localStorage.getItem(key) ?? '[]'; } catch { return '[]'; }
}
function decode(raw:string):Item[] {
  try {
    const items = JSON.parse(raw);
    return Array.isArray(items) ? items.filter(i => typeof i?.name === 'string' && typeof i.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(i.slug)) : [];
  } catch { return []; }
}
export default function SchoolFollowing({item}:{item?:Item}) {
  const {userId,isLoaded} = useAuth();
  const t = useTranslations('Schools');
  const [error,setError] = useState(false);
  const key = 'cg:schools:following:' + (userId ?? 'guest');
  const raw = useSyncExternalStore(subscribe,()=>isLoaded ? read(key) : '[]',()=>'[]');
  const items = decode(raw);
  if (!item) return items.length ? <section className="my-5 flex flex-wrap items-center gap-3"><h2 className="font-bold">{t('following')} · {t('device')}</h2>
    {items.map(i => <Link className="inline-flex min-h-11 items-center underline" href={'/schools/'+i.slug} key={i.slug}>{i.name}</Link>)}</section> : null;
  const active = items.some(i => i.slug === item.slug);
  return <><button type="button" disabled={!isLoaded} title={t('device')} aria-pressed={active} onClick={() => {
    try {
      const list = decode(read(key)).filter(i => i.slug !== item.slug);
      localStorage.setItem(key,JSON.stringify(active ? list : [item,...list]));
      window.dispatchEvent(new Event(changed));
      setError(false);
    } catch { setError(true); }
  }}>{active ? <Check size={18}/> : <Plus size={18}/>}{t(active?'following':'follow')}</button>
  {error && <span role="alert">{t('storageError')}</span>}</>;
}
