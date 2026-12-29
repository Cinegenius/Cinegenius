"use client";

import { ArrowUpRight, Play, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { companyClipUrl } from "@/lib/company-video";
import type { HomeReel } from "@/lib/home-showreels";
import MediaImage from "./MediaImage";
import styles from "./GalleryReels.module.css";

function isVimeoPreview(item: HomeReel | null): item is HomeReel {
  const video = item?.vimeo;
  return Boolean(video && typeof video.id === "string" && /^[1-9]\d{0,14}$/.test(video.id) &&
    item.poster === "vimeo:" + video.id && typeof video.image === "string" &&
    video.image.startsWith("data:image/webp;base64,") &&
    typeof item.title === "string" && item.title.trim() && typeof item.author === "string" && item.author.trim() &&
    typeof item.href === "string" && /^\/(profile|companies)\/[^/\\?#]+$/.test(item.href));
}

export default function GalleryReels({ reels }: { reels: HomeReel[] }) {
  const t = useTranslations();
  const [vimeo, setVimeo] = useState<HomeReel[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [active, setActive] = useState<HomeReel | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/home/vimeo?gallery=1", { cache: "no-store", signal: controller.signal })
      .then(response => response.ok ? response.json() : [])
      .then(items => {
        if (!controller.signal.aborted && Array.isArray(items)) setVimeo(items.filter(isVimeoPreview));
      })
      .catch(() => { /* The checked uploads are independent of Vimeo. */ });
    return () => controller.abort();
  }, []);

  const uploads = reels.filter(item => !item.vimeo && companyClipUrl(item.poster));
  const items = [...uploads, ...vimeo].filter(item => !failed.includes(item.poster)).slice(0, 8);
  if (!items.length && !active) return null;
  const provider = t("Ui.text_a7a93fd1930a61");
  return (
    <section className={`site-container ${styles.reels}`} aria-labelledby="gallery-videos">
      <h2 id="gallery-videos">{t("Ui.text_c9a9639463c219")}</h2>
      <ul className={styles.row}>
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
                <MediaImage src={item.vimeo?.image ?? item.poster} alt="" fill mediaSize="thumbnail"
                  sizes="(max-width: 719px) 48vw, (max-width: 959px) 32vw, 400px"
                  onError={() => setFailed(previous => [...previous, item.poster])} />
                <span className={styles.play}><Play size={19} fill="currentColor" aria-hidden="true" /></span>
                {item.vimeo && <span className={styles.provider}>{provider}</span>}
              </span>
              <strong dir="auto">{item.title === item.author ? t("CompanyVideos.publicTitle") : item.title}</strong>
            </button>
            <Link className={styles.author} href={item.href} prefetch={false}
              aria-label={`${t("home.framesProfile")} · ${item.author}`}>
              <span dir="auto">{item.author}</span><ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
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
            <video poster={active.poster} src={companyClipUrl(active.poster)} controls autoPlay playsInline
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
