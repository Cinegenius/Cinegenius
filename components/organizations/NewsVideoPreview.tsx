"use client";

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {Play} from 'lucide-react';
import type {OwnedNewsVideoData} from '@/lib/owned-news-videos';
import OwnedNewsVideo from './OwnedNewsVideo';
import styles from './NewsVideoPreview.module.css';

/** Only receives an already approved entry and its exact owned-film binding. */
export default function NewsVideoPreview({video, entryId, title, poster, children}: {
 video: OwnedNewsVideoData; entryId: string; title: string; poster: string | null; children: ReactNode;
}) {
 const t = useTranslations('HomeNews');
 const ui = useTranslations();
 const [started, setStarted] = useState(false);
 const player = useRef<HTMLVideoElement>(null);
 useEffect(() => {if (started) player.current?.focus({preventScroll:true});}, [started]);
 useEffect(() => {const element = player.current; return () => {element?.pause();};}, []);
 function play() {
  setStarted(true);
  // A real click starts playback. If a browser declines, native controls remain.
  void player.current?.play().catch(() => {});
 }
 return <div className={styles.preview} data-news-video-inline={started ? 'playing' : 'ready'}>
  <button type="button" className={styles.trigger} onClick={play} aria-label={`${t('playVideo')}: ${title}`} data-news-video-play hidden={started}>
   <span className={styles.poster}>{children}<span className={styles.play} aria-hidden="true"><Play size={24} fill="currentColor"/></span></span>
   <span className={styles.duration} aria-hidden="true">{t('video')} · {`${Math.floor(video.duration / 60)}:${String(video.duration % 60).padStart(2, '0')}`}</span>
  </button>
  <div hidden={!started}><OwnedNewsVideo {...video} entryId={entryId} title={title} poster={poster} videoRef={player} labels={{music:ui('Ui.text_8ff93160579529'), photo:ui('Ui.text_494e0843d958b9')}} className={styles.player}/></div>
 </div>;
}
