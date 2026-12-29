"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { companyClipUrl } from "@/lib/company-video";
import type { HomeReel } from "@/lib/home-showreels";
import { selectHomeDiscoveryPhotos } from "@/lib/home-discovery";
import { FRESH_FRAME_GAP, FRESH_FRAME_MIN_WIDTH, nextFrameOffset, selectPortraitFrames, type FrameDimensions } from "@/lib/fresh-frame-layout";
import { communityPreviewUrl } from "@/lib/community-preview";
import { markPhotoNavigation, photoHref } from "@/lib/photo-link";
import type { DiscoverPhoto } from "./HomePhotoDiscovery";
import ResilientPublicImage from "./ResilientPublicImage";
import styles from "./FreshFrames.module.css";

type Frame = HomeReel & { photo?: string; editorial?: boolean };

function FreshFramesHeading() {
  const t = useTranslations("home");
  const ui = useTranslations();
  const brand = ui("Ui.text_00d91ff46043ce").split(" ");
  return <div className={styles.heading}>
    <h2 id="frames-title" lang="en" dir="ltr">{brand[0]} <span>{brand.slice(1).join(" ")}<i>.</i></span></h2>
    <p>{t("framesIntro")}</p>
  </div>;
}

// Reserve the feature and thumbnail row without requesting a temporary cover.
export function FreshFramesLoading() {
  return <section className={styles.frames} aria-labelledby="frames-title" aria-busy="true">
    <div className={styles.hero}>
      <FreshFramesHeading />
      <div className={styles.screen} aria-hidden="true" />
      <div className={styles.links} aria-hidden="true" />
    </div>
    <div className={styles.more} aria-hidden="true">
      <div className={styles.bar} />
      <div className={styles.rail}>
        {[0, 1, 2, 3].map(index => <span key={index} className={styles.thumb} />)}
      </div>
    </div>
  </section>;
}

export default function FreshFrames({ photos, reels }: { photos: DiscoverPhoto[]; reels: HomeReel[] }) {
  const t = useTranslations("home");
  const gallery = useTranslations("MediaGallery");
  const ui = useTranslations();
  const provider = ui("Ui.text_a7a93fd1930a61");
  const [vimeo, setVimeo] = useState<HomeReel[]>([]);
  const [selection, setSelection] = useState<string>();
  const [playing, setPlaying] = useState<string>();
  const [broken, setBroken] = useState<string>();
  const [dimensions, setDimensions] = useState<Record<string, FrameDimensions>>({});
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [canScroll, setCanScroll] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const keepFirstVisible = useRef(false);
  const feature = useRef<HTMLDivElement>(null);

  // A slow or unavailable provider must never delay the initial selection.
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/home/vimeo", { signal: controller.signal, cache: "no-store" })
      .then(response => response.ok ? response.json() : [])
      .then(items => {
        if (!controller.signal.aborted && Array.isArray(items) && items.length) {
          // Scroll snap would otherwise follow the former first thumbnail past the new videos.
          keepFirstVisible.current = Math.abs(strip.current?.scrollLeft ?? 0) < 1;
          setVimeo(items);
        }
      })
      .catch(() => { /* Keep the original works. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const element = feature.current;
    if (!element) return;
    function measure() {
      const { width, height } = element!.getBoundingClientRect();
      setScreen(current => current.width === width && current.height === height ? current : { width, height });
    }
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  function rememberDimensions(poster: string, width: number, height: number) {
    setDimensions(current => {
      const previous = current[poster];
      // A smaller thumbnail must not replace the more precise detail ratio.
      if (previous && Math.max(previous.width, previous.height) >= Math.max(width, height)) return current;
      return { ...current, [poster]: { width, height } };
    });
  }
  const stills: Frame[] = selectHomeDiscoveryPhotos(photos)
    .filter(photo => photo.fit !== "contain")
    .map(photo => ({
      poster: photo.imageUrl, author: photo.author, title: photo.caption?.trim() || photo.author,
      href: photo.authorHref || photo.sourceHref || photoHref(photo.profileId, photo.imageUrl),
      photo: photoHref(photo.profileId, photo.imageUrl),
    }));
  const works: Frame[] = [...reels, ...stills];
  works.splice(1, 0, ...vimeo);
  const active: Frame = works.find(work => work.poster === selection) ?? works[0] ?? {
    poster: "/fresh-frames/editorial.webp", title: "", author: "", href: "/photo", editorial: true,
  };
  const isClip = !active.photo && !active.editorial;
  const featured = selectPortraitFrames(works, active, dimensions, screen);
  const visiblePosters = new Set(featured.map(item => item.poster));
  const more = works.filter(work => !visiblePosters.has(work.poster));

  // Loading a portrait can make several more works fit without scrolling.
  useEffect(() => {
    const rail = strip.current;
    if (!rail) return;
    if (keepFirstVisible.current) {
      rail.scrollTo({ left: 0, behavior: "instant" });
      keepFirstVisible.current = false;
    }
    const measure = () => setCanScroll(rail.scrollWidth > rail.clientWidth + 1);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(rail);
    window.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); };
  }, [more.length, dimensions, selection, vimeo]);

  function select(item: Frame) {
    setSelection(item.poster);
    setPlaying(undefined);
    setBroken(undefined);
    feature.current?.focus({ preventScroll: true });
    feature.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function move(direction: -1 | 1) {
    const rail = strip.current;
    if (!rail) return;
    const rtl = getComputedStyle(rail).direction === "rtl";
    const edge = rtl ? "right" : "left";
    const sign = rtl ? -1 : 1;
    const origin = rail.getBoundingClientRect()[edge];
    const current = rail.scrollLeft * sign;
    const starts = Array.from(rail.children, child =>
      current + (child.getBoundingClientRect()[edge] - origin) * sign);
    const target = nextFrameOffset(starts, current, rail.scrollWidth - rail.clientWidth, direction);
    rail.scrollTo({ left: target * sign, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function image(item: Frame) {
    return <ResilientPublicImage loading="eager" src={item.photo ? communityPreviewUrl(item.poster, "detail") : item.vimeo?.image ?? item.poster} alt=""
      imageClassName="h-full w-full object-contain" onDimensions={(width, height) => rememberDimensions(item.poster, width, height)} />;
  }

  function caption(item: Frame) {
    const description = [item.title !== item.author ? item.author : "", item.role, item.vimeo && provider].filter(Boolean).join(" · ");
    return item.title && <span className={styles.caption}>
      <strong dir="auto">{item.title}</strong>{description && <span dir="auto">{description}</span>}
    </span>;
  }

  return <section className={styles.frames} aria-labelledby="frames-title">
    <div className={styles.hero}>
      <FreshFramesHeading />
      <div className={styles.screen} ref={feature} tabIndex={-1} aria-live="polite">
        {isClip ? playing === active.poster ?
          active.vimeo ?
          <iframe key={active.poster} title={active.title + " · " + provider}
            src={`https://player.vimeo.com/video/${active.vimeo.id}?autoplay=1&dnt=1`}
            referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /> :
          <video key={active.poster} poster={active.poster} src={companyClipUrl(active.poster)} controls playsInline autoPlay
            aria-label={active.title} onError={() => { setPlaying(undefined); setBroken(active.poster); }} /> :
          <button onClick={() => setPlaying(active.poster)} type="button" aria-label={[t("framesPlay"), active.title, active.vimeo && provider].filter(Boolean).join(" · ")}>
            {image(active)}<span className={styles.play}><Play size={27} aria-hidden="true" fill="currentColor" /></span>
            {broken === active.poster ? <span className={styles.caption}>{gallery("unavailable")}</span> : caption(active)}
          </button> : featured.length > 1 ?
          <div className={styles.photoGroup} style={{ gap: FRESH_FRAME_GAP }}>
            {featured.map(item => <Link key={item.poster} href={item.photo!} prefetch={false} onClick={() => markPhotoNavigation()}
              aria-label={item.title || gallery("gallery")} style={{ width: Math.max(FRESH_FRAME_MIN_WIDTH, screen.height * dimensions[item.poster].width / dimensions[item.poster].height) }}>
              {image(item)}{caption(item)}
            </Link>)}
          </div> :
          <Link href={active.photo || active.href} prefetch={false} onClick={() => markPhotoNavigation()}
            aria-label={active.title || gallery("gallery")}>{image(active)}{caption(active)}</Link>}
      </div>
      <div className={styles.links}>
        {!active.editorial && <Link href={active.href} prefetch={false} className={styles.profile}>
          <span>{t("framesProfile")}<small dir="auto">{active.author}</small></span><ArrowUpRight size={23} aria-hidden="true" />
        </Link>}
        {active.vimeo && playing === active.poster && <div className={styles.playerLinks}>
          <button type="button" aria-label={ui("HomeNews.close")} onClick={() => select(active)}><X size={20} aria-hidden="true" /></button>
          <a href={"https://vimeo.com/" + active.vimeo.id} target="_blank" rel="noopener noreferrer">
            {ui("CompanyVideos.watchOn", { provider })}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>}
        <Link href="/photo" prefetch={false} className={active.editorial ? styles.profile : styles.gallery}>
          {gallery("gallery")}<ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
    </div>
    {more.length > 0 && <div className={styles.more}>
      <div className={styles.bar}>
        <h3>{t("framesMore")}</h3>
        {canScroll && <div className={styles.arrows}>
          <button type="button" aria-label={gallery("previous")} onClick={() => move(-1)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <button type="button" aria-label={gallery("next")} onClick={() => move(1)}><ArrowRight size={20} aria-hidden="true" /></button>
        </div>}
      </div>
      <div className={styles.rail} ref={strip}>
        {more.map(item => {
          const size = dimensions[item.poster];
          return <button type="button" key={item.poster} aria-pressed={item.poster === active.poster}
            style={size ? { width: `calc(var(--thumb-height) * ${size.width / size.height})` } : undefined}
            onClick={() => select(item)}>
            <span className={styles.thumb}>
              <ResilientPublicImage src={item.photo ? communityPreviewUrl(item.poster) : item.vimeo?.image ?? item.poster} alt="" imageClassName="h-full w-full object-cover"
                onDimensions={(width, height) => rememberDimensions(item.poster, width, height)} />
              {!item.photo && <span className={styles.play}><Play size={13} fill="currentColor" aria-hidden="true" /></span>}
            </span>
            <strong dir="auto">{item.title}</strong>
            {(item.vimeo || item.author !== item.title) && <small dir="auto">{[item.vimeo && provider, item.author !== item.title && item.author].filter(Boolean).join(" · ")}</small>}
          </button>;
        })}
      </div>
    </div>}
  </section>;
}
