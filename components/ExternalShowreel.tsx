"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ProfileReel } from "@/lib/profile-reels";
import styles from "./ExternalShowreel.module.css";

export { matchesReel, profileReels } from "@/lib/profile-reels";

type Props = {
  reels: readonly ProfileReel[];
  profileId?: string;
  companyId?: string;
  showHeading?: boolean;
  preview?: ReactNode;
};

export default function ExternalShowreel(props: Props) {
  if (!props.reels.length) return null;
  const owner = props.profileId ? `profile=${encodeURIComponent(props.profileId)}`
    : props.companyId ? `company=${encodeURIComponent(props.companyId)}` : null;
  // Native layouts and legacy listings keep the original compact controls.
  return owner ? <Portfolio key={owner} owner={owner} reels={props.reels} showHeading={props.showHeading} />
    : <CompactShowreel {...props} />;
}

function CompactShowreel({reels, preview}: Props) {
  const t = useTranslations();
  const frameId = useId();
  const [active, setActive] = useState<string | null>(null);

  const heading = t("CompanyVideos.publicTitle");
  const videoLabel = (index: number) => index === 0 ? heading : t("Ui.text_7c5f4551b266c9", { value1: String(index + 1) });
  return (
    <div className={styles.list} data-external-showreel="">
      {reels.map((reel, index) => {
        const open = active === reel.href;
        const label = videoLabel(index);
        const title = reel.title || label;
        const play = index === 0 ? t("CompanyVideos.playReel") : t("HomeNews.playVideo");
        return (
          <div key={reel.href} data-reel-row="" data-open={open || undefined} className={styles.row}>
            <div className={styles.controls}>
              <button type="button" className={styles.trigger} aria-expanded={open}
                aria-controls={open ? frameId : undefined}
                aria-label={`${open ? t("HomeNews.close") : play} · ${title} · ${reel.provider}`}
                onClick={() => setActive(open ? null : reel.href)}>
                {index === 0 && preview && <span className={styles.preview} aria-hidden="true">{preview}</span>}
                <span className={styles.icon}>
                  {open ? <X size={21} aria-hidden="true" /> : <Play size={19} fill="currentColor" aria-hidden="true" />}
                </span>
                <span>
                  <span className={styles.meta}>{reel.title ? `${label} · ` : ""}{reel.provider}</span>
                  <strong>{title}</strong>
                </span>
              </button>
              <a className={styles.original} href={reel.href} target="_blank" rel="noopener noreferrer">
                {t("CompanyVideos.watchOn", { provider: reel.provider })}
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            </div>
            {open && (
              <iframe id={frameId} className={styles.frame}
                title={`${title} · ${reel.provider}`} src={reel.embed}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
            )}
          </div>
        );
      })}
    </div>
  );
}

type Poster = { href: string; title: string; image: string; duration?: number };

const publicVimeo = /^https:\/\/vimeo\.com\/[1-9]\d{0,14}$/;

const youtubeVideo = /^https:\/\/www\.youtube\.com\/watch\?v=[a-zA-Z0-9_-]{11}$/;
function supportsPreview(href: string) {
  return publicVimeo.test(href) || youtubeVideo.test(href);
}

function useVideoPosters(owner: string, reels: readonly ProfileReel[]) {
  const [loaded, setLoaded] = useState<{ key: string; posters: Map<string, Poster> } | null>(null);
  const key = reels.map(reel => reel.href).filter(supportsPreview).join("\n");
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    async function load() {
      // Only the owner identifier is sent. Never use a provider URL for an image.
      const response = await fetch(`/api/profile/vimeo?${owner}`, {
        cache: "no-store", mode: "same-origin", signal: controller.signal,
      });
      if (!response.ok) return;
      const { videos } = await response.json();
      if (!Array.isArray(videos) || controller.signal.aborted) return;
      const items = new Map<string, Poster>();
      for (const item of videos) {
        if (typeof item?.href === "string" && supportsPreview(item.href)
          && typeof item.image === "string" && item.image.startsWith("data:image/webp;base64,")
          && typeof item.title === "string") items.set(item.href, item);
      }
      setLoaded({ key, posters: items });
    }
    // Poster metadata is optional. Keep every original link playable on failure.
    void load().catch(() => {});
    return () => controller.abort();
  }, [owner, key]);
  return loaded?.key === key ? loaded.posters : undefined;
}

function runtime(seconds: number) {
  const value = Math.floor(seconds);
  const mm = Math.floor(value / 60);
  const ss = String(value % 60).padStart(2, "0");
  return mm < 60 ? `${mm}:${ss}` : `${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, "0")}:${ss}`;
}

function durationLabel(poster?: Poster) {
  const seconds = poster?.duration;
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 1 ? runtime(seconds) : null;
}

function PosterPlay({ poster, onError, featured }: { poster?: Poster; onError: () => void; featured?: boolean }) {
  const duration = featured && durationLabel(poster);
  return <>
    {/* The profile route supplies already resized, inline WebP data. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {poster && <img className={styles.still} alt="" src={poster.image} onError={onError} />}
    <span className={styles.play}><Play size={24} fill="currentColor" aria-hidden="true" /></span>
    {duration && <span dir="ltr" className={styles.duration}>{duration}</span>}
  </>;
}

function Portfolio({ reels, owner, showHeading = true }: Pick<Props, "reels" | "showHeading"> & { owner: string }) {
  const t = useTranslations();
  const frameId = useId();
  const posters = useVideoPosters(owner, reels);
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const [selection, setSelection] = useState<{ href: string; playing: boolean } | null>(null);
  const control = useRef<HTMLButtonElement>(null);
  const feature = useRef<HTMLDivElement>(null);
  const films = reels.map((reel, index) => {
    const poster = broken.has(reel.href) ? undefined : posters?.get(reel.href);
    const label = index === 0 ? t("CompanyVideos.publicTitle") : t("Ui.text_7c5f4551b266c9", { value1: String(index + 1) });
    const title = poster?.title || reel.title || label;
    return {
      ...reel, title, label, poster,
      playLabel: `${index === 0 ? t("CompanyVideos.playReel") : t("HomeNews.playVideo")} · ${title} · ${reel.provider}`,
      watchLabel: t("CompanyVideos.watchOn", { provider: reel.provider }),
      onError: () => setBroken(previous => new Set(previous).add(reel.href)),
    };
  });
  const current = films.find(film => film.href === selection?.href) ?? films[0];
  const playing = selection?.playing && selection.href === current.href;
  const others = films.filter(film => film !== current);
  const close = () => setSelection({ href: current.href, playing: false });
  const start = (href: string) => setSelection({ href, playing: true });
  useEffect(() => {
    if (!selection) return;
    control.current?.focus({ preventScroll: true });
    const box = feature.current?.getBoundingClientRect();
    if (box && (box.top < 80 || box.bottom > window.innerHeight)) {
      feature.current?.scrollIntoView({ block: "center" });
    }
  }, [selection]);

  function original(film: typeof current, withName = false) {
    return <a className={styles.host} href={film.href} target="_blank" rel="noopener noreferrer"
      title={film.watchLabel} aria-label={`${film.watchLabel} · ${film.title}`}>
      {withName && film.provider}<ArrowUpRight size={20} aria-hidden="true" />
    </a>;
  }

  function row(film: typeof current) {
    const duration = durationLabel(film.poster);
    return <li key={film.href} data-reel-row="" className={styles.track}>
      <button type="button" className={styles.pick} aria-expanded={false}
        onClick={() => start(film.href)} aria-label={film.playLabel} title={film.title}>
        <span className={styles.thumb} data-poster={!!film.poster}>
          <PosterPlay poster={film.poster} onError={film.onError} />
        </span>
        <span className={styles.description}>
          <strong dir="auto">{film.title}</strong>
          <span>{film.provider}{duration && <bdi dir="ltr"> · {duration}</bdi>}</span>
        </span>
      </button>
      {original(film)}
    </li>;
  }

  return <div data-external-showreel="" className={styles.portfolio}
    onKeyDown={event => { if (playing && event.key === "Escape") close(); }}>
    {showHeading && <header className={styles.heading}>
      <h2>{t("Ui.text_1853eb2e9e5ed2")}<span aria-hidden="true">.</span></h2>
      <small>{t("profile.portfolioVideos", { count: films.length })}</small>
    </header>}
    <div className={styles.gallery} data-featured={!!current.poster || !!playing} data-count={films.length}>
      <div data-reel-row="" data-open={playing || undefined} className={styles.feature} ref={feature}>
        {playing ? <>
          <iframe key={current.href} id={frameId} className={styles.player} title={`${current.title} · ${current.provider}`}
            src={current.embed} referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          <div className={styles.nowPlaying}>
            <button type="button" ref={control} aria-expanded="true" aria-controls={frameId}
              aria-label={`${t("HomeNews.close")} · ${current.title}`} onClick={close}>
              <X size={21} aria-hidden="true" />
            </button>
            <strong dir="auto">{current.title}</strong>
            {original(current, true)}
          </div>
        </> : <>
          <button type="button" ref={control} className={styles.cover} data-poster={!!current.poster}
            aria-expanded={false} onClick={() => start(current.href)} aria-label={current.playLabel} title={current.title}>
            <PosterPlay featured poster={current.poster} onError={current.onError} />
            <span className={styles.caption}>
              {current.title !== current.label && <span className={styles.eyebrow}>{current.label}</span>}
              <strong dir="auto">{current.title}</strong>
            </span>
          </button>
          {original(current, true)}
        </>}
      </div>
      {others.length > 0 && <ul className={styles.queue}>{others.slice(0, 3).map(row)}</ul>}
    </div>
    {others.length > 3 && <ul className={styles.additional}>{others.slice(3).map(row)}</ul>}
  </div>;
}
