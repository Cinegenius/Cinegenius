"use client";

import { ArrowUpRight, Play, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { companyClipUrl } from "@/lib/company-video";
import type { HomeReel } from "@/lib/home-showreels";
import MediaImage from "./MediaImage";
import styles from "./GalleryReels.module.css";

function isGalleryItem(item: HomeReel | null): item is HomeReel {
  if (!item || typeof item.poster !== "string" ||
      typeof item.title !== "string" || !item.title.trim() || typeof item.author !== "string" || !item.author.trim() ||
      typeof item.href !== "string" || !/^\/(profile|companies)\/[^/\\?#]+$/.test(item.href)) return false;
  const video = item.vimeo;
  if (!video) return !!companyClipUrl(item.poster);
  return typeof video.id === "string" && /^[1-9]\d{0,14}$/.test(video.id) &&
    item.poster === "vimeo:" + video.id && typeof video.image === "string" &&
    video.image.startsWith("data:image/webp;base64,");
}

function appendReels(current: HomeReel[], incoming: HomeReel[]) {
  const seen = new Set(current.map(item => item.poster));
  const items = [...current];
  for (const item of incoming) {
    if (!isGalleryItem(item) || seen.has(item.poster)) continue;
    seen.add(item.poster);
    items.push(item);
  }
  return items;
}

function firstPage(source: HomeReel[]) {
  return { source, items: appendReels([], source.filter(item => !item?.vimeo)), next: 0 as number | null, failed: false };
}

export default function GalleryReels({ reels, standalone = false }: { reels: HomeReel[]; standalone?: boolean }) {
  const t = useTranslations();
  const [feed, setFeed] = useState(() => firstPage(reels));
  const [failed, setFailed] = useState<string[]>([]);
  const [active, setActive] = useState<HomeReel | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const page = feed.next;
    if (page === null || feed.failed) return;
    const controller = new AbortController();
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    async function load(cursor: number, canWait = true): Promise<void> {
      const url = standalone ? "/api/home/vimeo?gallery=1&page=" + cursor : "/api/home/vimeo?gallery=1&latest=8";
      const response = await fetch(url, {
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      });
      if (response.status === 429 && canWait) {
        const seconds = Number(response.headers?.get("Retry-After"));
        if (Number.isInteger(seconds) && seconds > 0 && seconds <= 60 && !controller.signal.aborted) {
          // Continue the same page once the server's request window reopens.
          retryTimer = setTimeout(() => { void load(cursor, false).catch(onError); }, seconds * 1000);
          return;
        }
      }
      if (!response.ok) throw new Error();
      const batch = await response.json();
      // Even an empty page can be followed by publicly visible work.
      if (!Array.isArray(batch?.reels) || (batch.next !== null &&
          (!Number.isSafeInteger(batch.next) || batch.next <= cursor))) throw new Error();
      if (!controller.signal.aborted) {
        const items = appendReels(standalone ? feed.items : [], batch.reels);
        setFeed({ ...feed, items: standalone ? items : items.slice(0, 8), next: standalone ? batch.next : null });
      }
    }
    function onError() {
      if (!controller.signal.aborted) setFeed({ ...feed, failed: true });
    }
    void load(page).catch(onError);
    return () => {
      controller.abort();
      clearTimeout(retryTimer);
    };
  }, [feed, standalone]);

  // A refreshed server selection may belong to a different viewer.
  if (feed.source !== reels) {
    setFeed(firstPage(reels));
    setActive(null);
    setFailed([]);
    return null;
  }
  const { items } = feed;
  if (!items.length && !feed.failed) {
    if (!standalone && feed.next !== null) {
      return (
        <div className={`site-container ${styles.reels}`} role="status">
          <h2 id="gallery-videos">{t("Ui.text_c9a9639463c219")}</h2>
          <span className="sr-only">{t("Ui.text_9767238939207a")}</span>
          <div className={styles.row} aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => <span className={styles.placeholder} key={i} />)}
          </div>
        </div>
      );
    }
    return standalone ? (
      <p className="site-container" role="status">
        {feed.next === null ? t("home.framesNoVideos") : t("Ui.text_9767238939207a")}
      </p>
    ) : null;
  }
  const provider = t("Ui.text_a7a93fd1930a61");
  return (
    <section className={`site-container ${styles.reels}`} aria-labelledby="gallery-videos">
      <h2 id="gallery-videos" className={standalone ? "sr-only" : undefined}>{t("Ui.text_c9a9639463c219")}</h2>
      {items.length > 0 && <ul className={styles.row}>
        {items.map(item => (
          <li key={item.poster}>
            <button type="button" className={styles.preview} aria-haspopup="dialog"
              aria-label={[t("home.framesPlay"), item.title, item.vimeo && provider].filter(Boolean).join(" · ")}
              onClick={event => {
                // Safari does not always focus a clicked button. Give the native dialog a return target.
                event.currentTarget.focus({ preventScroll: true });
                setUnavailable(false);
                setActive(item);
                dialog.current?.showModal();
              }}>
              <span className={styles.poster}>
                {!failed.includes(item.poster) && <MediaImage src={item.vimeo?.image ?? item.poster} alt="" fill mediaSize="thumbnail"
                  sizes="(max-width: 719px) 48vw, (max-width: 959px) 32vw, 400px"
                  onError={() => setFailed(previous => [...previous, item.poster])} />}
                <span className={styles.play}><Play size={19} fill="currentColor" aria-hidden="true" /></span>
                {item.vimeo && <span className={styles.provider}>{provider}</span>}
              </span>
              <strong dir="auto" title={item.title}>{item.title === item.author ? t("CompanyVideos.publicTitle") : item.title}</strong>
            </button>
            <Link className={styles.author} href={item.href} prefetch={false}
              aria-label={`${t("home.framesProfile")} · ${item.author}`}>
              <span dir="auto" title={item.author}>{item.author}</span><ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>}
      {feed.failed && <div role="status" className={styles.retry}>
        {t("MoodboardWorkflow.loadFailed")}
        <button type="button" onClick={() => setFeed({ ...feed, failed: false })}>{t("CompanyVideos.retry")}</button>
      </div>}
      <dialog ref={dialog} className={styles.viewer} aria-label={active?.title ?? t("CompanyVideos.video")}
        onClose={() => setActive(null)}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div className={styles.bar}>
          <strong dir="auto">{active?.title}</strong>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t("HomeNews.close")}>
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        {active && <>
          {unavailable ? (
            <div className={styles.error} role="status">
              <p>{t("CompanyVideos.unavailable")}</p>
              <button type="button" onClick={() => setUnavailable(false)}>{t("CompanyVideos.retry")}</button>
            </div>
          ) : active.vimeo ? (
            <iframe title={`${active.title} · ${provider}`} src={`https://player.vimeo.com/video/${active.vimeo.id}?autoplay=1&dnt=1`}
              referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen onError={() => setUnavailable(true)} />
          ) : (
            <video poster={failed.includes(active.poster) ? undefined : active.poster} src={companyClipUrl(active.poster)} controls autoPlay playsInline
              aria-label={active.title} onError={() => setUnavailable(true)} />
          )}
          {active.vimeo && <a className={styles.original} href={"https://vimeo.com/" + active.vimeo.id}
            target="_blank" rel="noopener noreferrer">
            {t("CompanyVideos.watchOn", { provider })}<ArrowUpRight size={16} aria-hidden="true" />
          </a>}
        </>}
      </dialog>
    </section>
  );
}
