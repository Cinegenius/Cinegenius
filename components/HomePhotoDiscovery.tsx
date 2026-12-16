"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Image as ImageIcon, ChevronLeft, ChevronRight, Star, X, Share2 } from "lucide-react";
import PhotoLikeButton from "@/components/PhotoLikeButton";
import ResilientPublicImage from "@/components/ResilientPublicImage";
import { markPhotoNavigation, photoHref } from "@/lib/photo-link";
import { selectHomeDiscoveryPhotos } from "@/lib/home-discovery";
import { communityPreviewUrl } from "@/lib/community-preview";
import { useTranslations } from "next-intl";
import { uiErrorMessage } from "@/lib/ui-error-message";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeAppModalLock } from "@/lib/use-native-app-content-region";


export type DiscoverPhoto = {
  authorHref?: string | null;
  sourceHref?: string;
  sourceTitle?: string;
  imageKind?: string;
  fit?: "contain" | "cover";
  canLike?: boolean;
  canRate?: boolean;
  uploadedAt?: string;
  profileId: string;
  profileSlug: string;
  author: string;
  imageUrl: string;
  caption: string;
  rating: number;
  count: number;
  likeCount?: number;
  likedByMe?: boolean;
};

function Stars({ rating }: { rating: number }) {
  const uiText = useTranslations();

  return <span className="inline-flex items-center gap-0.5" aria-label={uiText("Ui.text_ce0d0c38532e69", { value1: String(rating.toFixed(1)) })}>
    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={13} className={star <= Math.round(rating) ? "fill-gold text-gold" : "fill-border text-border"} />)}
  </span>;
}

export function PhotoDialog({ photo, onClose, resumeLike = false }: { photo: DiscoverPhoto; onClose: () => void; resumeLike?: boolean }) {
  const uiText = useTranslations();
  const nativeAppearance = useNativeAppAppearance();
  const dialog = useRef<HTMLElement>(null);
  useNativeAppModalLock(nativeAppearance, dialog, onClose);

  const [summary, setSummary] = useState<{ avg: number; count: number; myRating: number | null; eligible: boolean } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    if (photo.canRate === false) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ profile_id: photo.profileId, image_url: photo.imageUrl });
    fetch(`/api/profile-image-ratings?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) { setSummary(data); setSelected(data.myRating ?? null); }
        else if (response.status !== 404) setError(data.error ?? uiText("Ui.text_c16a611fcde4f4"));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [photo.profileId, photo.imageUrl, photo.canRate, uiText]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function saveRating() {
    if (!selected || saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/profile-image-ratings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: photo.profileId, image_url: photo.imageUrl, rating: selected }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? uiText("Ui.text_9b92a915c31709"));
      setSummary((current) => ({ avg: data.avg, count: data.count, myRating: data.myRating, eligible: current?.eligible ?? true }));
    } catch (cause) { setError(uiErrorMessage(cause, uiText("Ui.text_9b92a915c31709"))); }
    finally { setSaving(false); }
  }

  async function sharePhoto() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: uiText("Ui.text_504589ed9cc129", { value1: String(photo.author) }), url });
      else { await navigator.clipboard.writeText(url); setShareMessage(uiText("Ui.text_641fd9b45f7b60")); }
    } catch { setShareMessage(uiText("Ui.text_3a8cd9e37617ea")); }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialog} className="relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-bg-secondary shadow-2xl" role="dialog" aria-modal="true" aria-label={uiText("Ui.text_504589ed9cc129", { value1: String(photo.author) })}>
        <button type="button" onClick={onClose} aria-label={uiText("Ui.text_2f68da69f1dc81")} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:border-gold"><X size={20} /></button>
        <div className="relative flex h-[62dvh] min-h-0 shrink items-center justify-center bg-black px-2 pb-2 pt-14 sm:px-4 sm:pb-4">
          <ResilientPublicImage src={communityPreviewUrl(photo.imageUrl, "detail")} alt={photo.caption || uiText("Ui.text_79664359f15de1", { value1: String(photo.imageKind || uiText("Ui.text_494e0843d958b9")), value2: String(photo.author) })} imageClassName="h-full w-full object-contain" loading="eager" />
        </div>
        <div className="flex max-h-[28dvh] shrink-0 flex-wrap items-center justify-between gap-4 overflow-y-auto p-4 sm:px-6">
          <div className="min-w-0">
            <p className="break-words font-semibold text-text-primary">{photo.caption || photo.imageKind || uiText("Ui.text_1a187a67b9a015")}</p>
            {photo.authorHref === null ? <p className="mt-2 text-sm text-text-secondary">{photo.author}</p> : <Link href={photo.authorHref ?? `/profile/${photo.profileSlug}#portfolio`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm text-gold hover:text-gold-light">{uiText.rich("Ui.text_21d86b4800052c", { value1: () => (photo.author), part2: () => (<ArrowRight size={14} />) })}</Link>}
            {photo.sourceHref && <Link href={photo.sourceHref} className="flex min-h-11 items-center gap-1 text-sm text-gold">{uiText.rich("Ui.text_f7479b425482df", { value1: () => (photo.sourceTitle), part2: () => (<ArrowRight size={14} />) })}</Link>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PhotoLikeButton profileId={photo.profileId} imageUrl={photo.imageUrl} initialCount={photo.likeCount ?? 0} initialLiked={photo.likedByMe ?? false} resumeLike={resumeLike} disabled={photo.canLike === false} />
            <button type="button" onClick={() => void sharePhoto()} aria-label={uiText("Ui.text_a6a4984f0f5c74")} className="flex min-h-11 items-center gap-2 rounded-full border border-border px-3 text-sm text-text-primary hover:border-gold">{uiText.rich("Ui.text_e0375aa7778074", { part1: () => (<Share2 size={16} />) })}</button>
            {shareMessage && <span role="status" className="text-xs text-text-muted">{shareMessage}</span>}
          </div>
          {photo.canRate !== false && <div className="flex min-w-[180px] flex-col items-start gap-2 sm:items-end">
            {summary && summary.count > 0 ? <div className="flex items-center gap-2"><Stars rating={summary.avg} /><span className="text-sm text-text-primary">{summary.avg.toFixed(1)}</span><span className="text-xs text-text-muted">({summary.count} {summary.count === 1 ? uiText("Ui.text_5c98ce9258f841") : uiText("Ui.text_2049ad4dc9cbba")})</span></div> : <span className="text-sm text-text-muted">{uiText("home.reviewsEmpty")}</span>}
            {summary?.eligible && <div className="flex flex-wrap items-center gap-2" aria-label={uiText("Ui.text_c35c560772f7aa")}>
              <div className="flex" role="group" aria-label={uiText("Ui.text_b1a20613551ddc")}>{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => setSelected(star)} aria-label={uiText("Ui.text_ce87438ff817a0", { value1: String(star) })} aria-pressed={selected === star} className="flex h-9 w-9 items-center justify-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"><Star size={19} className={star <= (selected ?? 0) ? "fill-gold text-gold" : "text-text-muted"} /></button>)}</div>
              <button type="button" onClick={saveRating} disabled={!selected || saving} className="min-h-10 rounded-lg bg-gold px-3 text-xs font-semibold text-bg-primary disabled:opacity-50">{saving ? uiText("Ui.text_7c22c9f556d972") : summary.myRating ? uiText("Ui.text_68b790ccd7ac43") : uiText("Ui.text_db000f40e3f87b")}</button>
            </div>}
            {summary && !summary.eligible && <p className="text-[11px] text-text-muted">{uiText("Ui.text_cbb10b633dfbb8")}</p>}
            {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
          </div>}
        </div>
      </section>
    </div>
  );
}

function PhotoBandCard({
  photo,
  isRatedSelection,
  failed,
  onImageError,
  onPhotoOpen,
  pointerOnly = false,
}: {
  photo: DiscoverPhoto;
  isRatedSelection: boolean;
  failed: boolean;
  onImageError: (imageUrl: string) => void;
  onPhotoOpen?: () => void;
  pointerOnly?: boolean;
}) {
  const uiText = useTranslations();

  const card = useRef<HTMLElement>(null);
  const [loadedUrl, setLoadedUrl] = useState("");
  const ready = loadedUrl === photo.imageUrl;
  useEffect(() => {
    const node = card.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setLoadedUrl(photo.imageUrl));
      return () => cancelAnimationFrame(frame);
    }
    // The document viewport AND the clipping scroll container must intersect.
    // Browser lazy-loading alone fetches far-ahead horizontal carousel images.
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setLoadedUrl(photo.imageUrl); observer.disconnect();
      }
    }, { rootMargin: "120px 0px", threshold: 0.01 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [photo.imageUrl]);
  const href = photoHref(photo.profileId, photo.imageUrl);
  return (
    <article ref={card} aria-hidden={pointerOnly || undefined} className="home-photo-band-card group relative aspect-[4/3] w-[165px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-bg-elevated sm:w-[200px] lg:w-[240px] xl:w-[250px]">
      {!failed ? <Link prefetch={false} href={href} onClick={onPhotoOpen ?? (() => markPhotoNavigation())} aria-label={pointerOnly ? undefined : uiText("Ui.text_7f81266d201363", { value1: String(photo.caption || uiText("Ui.text_be242ab339bc9b", { value1: String(photo.author) })) })} tabIndex={pointerOnly ? -1 : undefined} className="absolute inset-0 block focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
        {/* eslint-disable-next-line @next/next/no-img-element -- endpoint guarantees bounded pixels, including oversized originals */}
        {ready ? <img src={communityPreviewUrl(photo.imageUrl)} alt={pointerOnly ? "" : photo.caption || uiText("Ui.text_504589ed9cc129", { value1: String(photo.author) })} loading="lazy" decoding="async" onError={() => onImageError(photo.imageUrl)} draggable={false} className={`absolute inset-0 h-full w-full ${photo.fit === "contain" ? "object-contain p-4" : "object-cover"}`} /> : <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-text-muted"><ImageIcon size={28} /></span>}
      </Link> : <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-bg-elevated to-bg-primary text-text-muted"><div className="flex flex-col items-center gap-2">{uiText.rich("Ui.text_ec28ffddc5e6f4", { part1: () => (<ImageIcon size={28} />), part2: chunks => (<span className="text-xs">{chunks}</span>) })}</div></div>}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      <PhotoLikeButton profileId={photo.profileId} imageUrl={photo.imageUrl} initialCount={photo.likeCount ?? 0} initialLiked={photo.likedByMe ?? false} disabled={photo.canLike === false} blurBackground={false} tabIndex={pointerOnly ? -1 : undefined} className="absolute right-3 top-3 z-10" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 text-white sm:p-4">
        {photo.authorHref === null ? <span className="inline-flex min-h-11 max-w-full items-center truncate text-sm font-semibold sm:text-base">{photo.author}</span> : <Link prefetch={false} href={photo.authorHref ?? `/profile/${photo.profileSlug}#portfolio`} tabIndex={pointerOnly ? -1 : undefined} className="pointer-events-auto inline-flex min-h-11 max-w-full items-center truncate text-sm font-semibold hover:text-gold sm:text-base">{photo.author}</Link>}
        <p className="line-clamp-1 text-xs text-white/75 sm:text-sm">{[photo.imageKind, photo.sourceTitle !== photo.author ? photo.sourceTitle : photo.caption].filter(Boolean).join(" · ") || uiText("Ui.text_ccfb9d79d2e506")}</p>
        {isRatedSelection && <div className="mt-1.5 flex items-center gap-2 text-white"><Stars rating={photo.rating} /><span className="text-xs font-semibold">{photo.rating.toFixed(1)}</span><span className="text-[11px] text-white/70">({photo.count})</span></div>}
      </div>
    </article>
  );
}

function usePhotoStrip(row: number, photoCount: number) {
  const offsetKey = `cinegenius-photo-strip-offset-${row}`;
  const hintKey = `cinegenius-photo-strip-hint-seen-${row}`;
  const strip = useRef<HTMLDivElement>(null);
  const stopHint = useRef<() => void>(() => {});
  const [edges, setEdges] = useState({ first: true, last: photoCount < 2 });
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const update = () => setEdges({ first: node.scrollLeft <= 1, last: node.scrollLeft + node.clientWidth >= node.scrollWidth - 2 });
    try {
      const saved = Number(sessionStorage.getItem(offsetKey));
      if (Number.isFinite(saved) && saved > 0) node.scrollLeft = saved;
    } catch { /* Browsing remains available when session storage is disabled. */ }
    update();
    node.addEventListener("scroll", update, { passive: true });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    resize?.observe(node);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let interacted = false;
    let hinting = false;
    let returnTimer: ReturnType<typeof setTimeout> | undefined;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      interacted = true;
      clearTimeout(returnTimer);
      clearTimeout(finishTimer);
      if (hinting) {
        node.scrollTo({ left: node.scrollLeft, behavior: "instant" });
        node.style.scrollSnapType = "";
        hinting = false;
      }
    };
    stopHint.current = stop;
    const events = ["pointerdown", "touchstart", "wheel", "keydown"] as const;
    events.forEach(event => node.addEventListener(event, stop, { passive: true }));
    motion.addEventListener("change", stop);
    const hint = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.3)) return;
      hint?.disconnect();
      if (interacted || motion.matches || node.scrollLeft > 1 || node.scrollWidth <= node.clientWidth + 1) return;
      try {
        if (sessionStorage.getItem(hintKey)) return;
        sessionStorage.setItem(hintKey, "1");
      } catch { /* The hint remains optional when browser storage is unavailable. */ }
      hinting = true;
      node.style.scrollSnapType = "none";
      node.scrollTo({ left: Math.min(36, node.clientWidth * 0.08), behavior: "smooth" });
      returnTimer = setTimeout(() => {
        node.scrollTo({ left: 0, behavior: "smooth" });
        finishTimer = setTimeout(() => {
          node.style.scrollSnapType = "";
          hinting = false;
          update();
        }, 450);
      }, 450);
    }, { threshold: 0.3 });
    hint?.observe(node);
    return () => {
      stop();
      hint?.disconnect();
      events.forEach(event => node.removeEventListener(event, stop));
      motion.removeEventListener("change", stop);
      node.removeEventListener("scroll", update);
      resize?.disconnect();
      stopHint.current = () => {};
    };
  }, [photoCount, offsetKey, hintKey]);
  function move(direction: number) {
    stopHint.current();
    const node = strip.current;
    if (!node) return;
    const card = node.firstElementChild;
    node.scrollBy({ left: direction * (card?.getBoundingClientRect().width ?? node.clientWidth), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  function remember() {
    stopHint.current();
    try { sessionStorage.setItem(offsetKey, String(strip.current?.scrollLeft ?? 0)); } catch { /* Optional scroll restoration. */ }
  }
  return { strip, edges, move, remember, stopHint };
}

export function HomePhotoDiscovery({ ratedPhotos, newPhotos }: { ratedPhotos: DiscoverPhoto[]; newPhotos: DiscoverPhoto[] }) {
  const uiText = useTranslations();
  const photos = selectHomeDiscoveryPhotos(ratedPhotos.length >= 3 ? ratedPhotos : newPhotos);
  const isRatedSelection = ratedPhotos.length >= 3;
  const upper = usePhotoStrip(0, Math.ceil(photos.length / 2));
  const lower = usePhotoStrip(1, Math.floor(photos.length / 2));
  const rows = [upper, lower];
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  function remember() {
    markPhotoNavigation();
    rows.forEach(row => row.remember());
  }
  function move(direction: number) { rows.forEach(row => row.move(direction)); }
  function stopHints() { rows.forEach(row => row.stopHint.current()); }
  const title = uiText(isRatedSelection ? "Ui.text_8164423ceb0d22" : "Ui.text_00d91ff46043ce");
  return <section className="home-section-divider home-section-divider--wide home-section-divider--border border-y border-transparent bg-bg-primary py-6 sm:py-8">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-gold">{uiText(isRatedSelection ? "Ui.text_9e73c0551842cc" : "Ui.text_cc1aa58bac3624")}</p>
          <h2 className="font-display text-xl font-bold text-text-primary sm:text-2xl">{title}</h2>
          {!isRatedSelection && <p className="mt-1 text-xs text-text-muted">{uiText("Ui.text_9ea95e425aef59")}</p>}
        </div>
        <div className="flex max-w-full items-center gap-2">
          <Link prefetch={false} href="/photo" onClick={remember} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-gold hover:text-gold-light">{uiText("MediaGallery.gallery")}<ArrowRight size={14} /></Link>
          {photos.length > 1 && <>
            <button type="button" onClick={() => move(-1)} disabled={rows.every(row => row.edges.first)} aria-label={uiText("MediaGallery.previous")} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border text-text-muted hover:border-gold disabled:opacity-35"><ChevronLeft size={18} /></button>
            <button type="button" onClick={() => move(1)} disabled={rows.every(row => row.edges.last)} aria-label={uiText("MediaGallery.next")} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border text-text-muted hover:border-gold disabled:opacity-35"><ChevronRight size={18} /></button>
          </>}
        </div>
      </div>
      {photos.length ? <div className="home-photo-strips" onPointerDownCapture={stopHints} onTouchStartCapture={stopHints} onWheelCapture={stopHints} onKeyDownCapture={stopHints}>
        {rows.map((row, index) => {
          const rowPhotos = photos.filter((_, photoIndex) => photoIndex % 2 === index);
          if (index === 1) rowPhotos.reverse();
          return rowPhotos.length > 0 ? <div key={index} ref={row.strip} className="home-photo-strip" data-photo-row={index} role="region" aria-label={`${title} · ${index + 1}`} tabIndex={0}>
            {rowPhotos.map(photo => <PhotoBandCard key={`${photo.profileId}:${photo.imageUrl}`} photo={photo} isRatedSelection={isRatedSelection} failed={failedImages.has(photo.imageUrl)} onImageError={url => setFailedImages(previous => new Set(previous).add(url))} onPhotoOpen={remember} />)}
          </div> : null;
        })}
      </div> : <div className="rounded-xl border border-border bg-bg-secondary px-4 py-8 text-center text-sm text-text-muted">{uiText("Ui.text_f6e1c9e8c598bf")}</div>}
    </div>
  </section>;
}
