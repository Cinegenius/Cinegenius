"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { MouseEventHandler, ReactNode, TouchEvent as ReactTouchEvent } from "react";
import Image from "@/components/MediaImage";
import dynamic from "next/dynamic";
import { Expand, Grid2X2, ImageOff, ImageIcon, LockKeyhole } from "lucide-react";
import { getListingGalleryPreview } from "@/lib/listing-image-gallery";

const Lightbox = dynamic(() => import("@/components/Lightbox"), { ssr: false });

export type ListingPhotoGalleryProps = {
  locationMosaic?: boolean;
  className?: string;
  lockedImages?: string[];
  onRequestPhotos?: () => void;
  images: string[];
  title: string;
  alt?: string;
  label?: string;
  fallback?: ReactNode;
  priority?: boolean;
  focalPoint?: { x: number; y: number } | null;
};

export default function ListingPhotoGallery({
  locationMosaic = false,
  className,
  images: rawImages,
  title,
  alt,
  label,
  fallback,
  priority = true,
  focalPoint,
  lockedImages = [],
  onRequestPhotos,
}: ListingPhotoGalleryProps) {
  const t = useTranslations("MediaGallery");
  const privacy = useTranslations("LocationPhotos");
  const optionalMedia = useTranslations("OptionalMedia");
  const ui = useTranslations();
  const galleryLabel = label || t("listingPhotos");
  const images = [...new Set(rawImages.filter((url) => typeof url === "string").map((url) => url.trim()).filter(Boolean))];
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const activeIndex = Math.max(0, images.indexOf(activeImage ?? images[0]));
  const setActiveIndex = (next: number | ((index: number) => number)) =>
    setActiveImage(current => images[typeof next === "function"
      ? next(Math.max(0, images.indexOf(current ?? images[0]))) : next] ?? null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Keep the location cover and preview order independent of lightbox navigation.
  const [mosaicPhoto, setMosaicPhoto] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const touchStartX = useRef<number | null>(null);
  const didSwipe = useRef(false);
  const preview = getListingGalleryPreview(images, activeIndex);
  const safeActiveIndex = Math.min(activeIndex, Math.max(0, images.length - 1));
  const additionalLabel = preview.additionalCount > 0
    ? t("more", { count: preview.additionalCount })
    : t("allCount", { count: images.length });

  const unlocked = images.filter(url => !lockedImages.includes(url));
  const activeLocked = lockedImages.includes(images[safeActiveIndex]);
  const openActive = () => activeLocked ? onRequestPhotos?.() : setLightboxOpen(true);
  const lockBadge = <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-bg-primary/85 px-2 py-1 text-xs text-white"><LockKeyhole size={14} aria-hidden="true"/><span className="hidden sm:inline">{privacy("private")}</span></span>;

  const selectImage = (index: number, open = false) => {
    setActiveIndex(index);
    if (open && !lockedImages.includes(images[index])) setLightboxOpen(true);
  };

  const onGalleryClick: MouseEventHandler = (event) => {
    if (!didSwipe.current) return;
    event.preventDefault();
    event.stopPropagation();
    didSwipe.current = false;
  };

  const onTouchStart = (event: ReactTouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: ReactTouchEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    const endX = event.changedTouches[0]?.clientX;
    if (startX === null || endX === undefined || Math.abs(endX - startX) < 48 || images.length < 2) return;
    didSwipe.current = true;
    setActiveIndex((index) => endX < startX ? (index + 1) % images.length : (index - 1 + images.length) % images.length);
    window.setTimeout(() => { didSwipe.current = false; }, 450);
  };

  const handleImageError = (url: string) => {
    setFailedImages((current) => new Set(current).add(url));
  };

  const renderUnavailable = (className: string) => (
    <div role="img" aria-label={t("unavailable")} className={`flex items-center justify-center gap-2 bg-bg-elevated px-4 text-center text-xs text-text-muted ${className}`}>
      {fallback ?? <ImageOff size={22} aria-hidden="true" />}
      <span>{t("unavailable")}</span>
    </div>
  );

  const thumbnailGridClass = preview.thumbnails.length === 1
    ? "grid-cols-1 grid-rows-1"
    : "grid-cols-2 grid-rows-2";

  if (images.length === 0) return (
    <div data-empty-gallery className="mb-6 flex min-w-0 items-center gap-3 rounded-xl border border-border bg-bg-secondary px-4 py-4 text-sm text-text-muted">
      <span aria-hidden="true" className="shrink-0">{fallback ?? <ImageIcon size={22} />}</span>
      <span>{optionalMedia("noPhotos")}</span>
    </div>
  );

  if (locationMosaic) {
    const count = Math.min(images.length, 3);
    const zoomIndex = mosaicPhoto ? unlocked.indexOf(mosaicPhoto) : -1;
    const openPhoto = (url: string) => {
      if (lockedImages.includes(url)) onRequestPhotos?.();
      else setMosaicPhoto(url);
    };
    const stepPhoto = (step: number) => setMosaicPhoto(current => {
      const index = current ? unlocked.indexOf(current) : -1;
      return index < 0 ? null : unlocked[(index + step + unlocked.length) % unlocked.length];
    });
    const allLabel = !unlocked.length ? privacy("request") : unlocked.length === 1
      ? t("enlargeOne") : t("allCount", { count: unlocked.length });

    return (
      <>
        <section aria-label={galleryLabel} data-item-gallery className={className}>
          <figure data-location-mosaic={count} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClickCapture={onGalleryClick}>
            {Array.from({ length: count }, (_, position) => {
              const index = (safeActiveIndex + position) % images.length;
              const url = images[index];
              const locked = lockedImages.includes(url);
              const lead = position === 0;
              return (
                <button
                  key={url}
                  type="button"
                  data-photo-tile
                  aria-label={locked ? privacy("request") : t("enlarge", { number: index + 1 })}
                  onClick={() => openPhoto(url)}
                >
                  {failedImages.has(url) ? renderUnavailable("absolute inset-0") : (
                    <Image
                      src={url}
                      alt={lead ? alt ?? title : ""}
                      fill
                      priority={priority && lead && index === 0}
                      mediaSize={lead ? "detail" : "thumbnail"}
                      onError={() => handleImageError(url)}
                      className="object-cover"
                      style={{ objectPosition: index === 0 && focalPoint ? `${focalPoint.x}% ${focalPoint.y}%` : "50% 50%" }}
                      sizes={count === 1 ? "(min-width: 1280px) 1216px, 100vw" : lead
                        ? "(min-width: 1280px) 846px, 69vw"
                        : "(min-width: 1280px) 410px, 34vw"}
                    />
                  )}
                  {locked && lockBadge}
                </button>
              );
            })}
            <button type="button" data-photo-all aria-label={allLabel} onClick={() => openPhoto(unlocked[0] ?? images[0])}>
              {!unlocked.length ? <LockKeyhole size={15} aria-hidden="true" /> : unlocked.length === 1
                ? <Expand size={15} aria-hidden="true" /> : <Grid2X2 size={15} aria-hidden="true" />}
              {unlocked.length > 1 ? (
                <>
                  <span className="hidden sm:inline">{allLabel}</span>
                  <span className="sm:hidden">{ui("Ui.text_2efcc0193f915c", { value1: String(unlocked.length) })}</span>
                </>
              ) : <span>{allLabel}</span>}
            </button>
          </figure>
          {lockedImages.length > 0 && images.length > count && (
            <div data-photo-strip aria-label={galleryLabel}>
              {images.map((url, index) => (
                <button
                  key={url}
                  type="button"
                  aria-label={t("select", { number: index + 1 })}
                  aria-pressed={safeActiveIndex === index}
                  onClick={() => selectImage(index)}
                >
                  {failedImages.has(url) ? <ImageOff size={18} aria-hidden="true" /> : (
                    <Image src={url} alt="" fill mediaSize="thumbnail" onError={() => handleImageError(url)} className="object-cover" sizes="64px" />
                  )}
                  {lockedImages.includes(url) && lockBadge}
                </button>
              ))}
            </div>
          )}
        </section>
        {zoomIndex >= 0 && (
          <Lightbox
            images={unlocked}
            activeIndex={zoomIndex}
            alt={alt ?? title}
            manageFocus
            onClose={() => setMosaicPhoto(null)}
            onPrev={() => stepPhoto(-1)}
            onNext={() => stepPhoto(1)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <section aria-label={galleryLabel} data-item-gallery className="mb-8">
        <div
          className="relative grid min-w-0 grid-cols-1 gap-2 overflow-hidden rounded-xl sm:h-72 sm:grid-cols-5 sm:grid-rows-2 lg:h-96"
          style={{ touchAction: "pan-y" }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onClickCapture={onGalleryClick}
        >
          <div data-gallery-stage className={`relative col-span-1 row-span-1 aspect-[4/3] min-h-0 overflow-hidden bg-bg-secondary sm:row-span-2 sm:aspect-auto ${images.length > 1 ? "sm:col-span-3" : "sm:col-span-5"}`}>
            {preview.activeImage ? (
              failedImages.has(preview.activeImage)
                ? renderUnavailable("absolute inset-0")
                : <button
                    type="button"
                    aria-label={activeLocked ? privacy("request") : t("enlarge", { number: safeActiveIndex + 1 })}
                    className="absolute inset-0 block h-full w-full cursor-zoom-in"
                    onClick={openActive}
                  >
                    <Image
                      src={preview.activeImage}
                      alt={alt ?? title}
                      fill
                      priority={priority && safeActiveIndex === 0}
                      onError={() => handleImageError(preview.activeImage!)}
                      className="object-contain"
                      style={{ objectPosition: safeActiveIndex === 0 && focalPoint ? `${focalPoint.x}% ${focalPoint.y}%` : "50% 50%" }}
                      sizes="(min-width: 1280px) 60vw, (min-width: 640px) 58vw, 100vw"
                    />
                  </button>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-bg-elevated text-text-muted/30">
                {fallback ?? <ImageOff size={48} aria-hidden="true" />}
              </div>
            )}
            {activeLocked && lockBadge}
            {images.length > 0 && (
              <>
                <span data-gallery-counter className="absolute bottom-3 left-3 rounded-lg border border-border bg-bg-primary/85 px-2.5 py-1 text-xs text-text-secondary backdrop-blur-sm">
                  {safeActiveIndex + 1} / {images.length}
                </span>
                <button
                  type="button"
                  onClick={openActive}
                  data-gallery-open
                  className="absolute bottom-3 right-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-bg-primary/85 px-3 text-xs text-text-secondary backdrop-blur-sm transition-colors hover:border-gold hover:text-gold"
                >
                  {activeLocked ? <LockKeyhole size={14}/> : <Expand size={13}/>} {activeLocked ? privacy("request") : t(images.length > 1 ? "all" : "enlargeOne")}
                </button>
              </>
            )}
          </div>

          {preview.thumbnails.length > 0 && (
            <div data-gallery-previews className={`col-span-2 row-span-2 hidden min-h-0 min-w-0 gap-2 sm:grid ${thumbnailGridClass}`}>
              {preview.thumbnails.map(({ url, index }, thumbnailIndex) => (
                <button
                  key={url}
                  type="button"
                  aria-label={t("enlarge", { number: index + 1 })}
                  className={`group relative min-h-0 min-w-0 overflow-hidden rounded-lg bg-bg-secondary ${preview.thumbnails.length === 3 && thumbnailIndex === 2 ? "col-span-2" : ""}`}
                  onClick={() => selectImage(index, true)}
                >
                  {failedImages.has(url)
                    ? renderUnavailable("absolute inset-0")
                    : <Image
                        src={url}
                        mediaSize="thumbnail"
                        alt=""
                        fill
                        onError={() => handleImageError(url)}
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        sizes="(min-width: 1280px) 22vw, 20vw"
                      />}
                  {lockedImages.includes(url) && lockBadge}
                  {preview.additionalCount > 0 && thumbnailIndex === preview.thumbnails.length - 1 && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/55 px-2 text-center text-sm font-semibold text-white backdrop-blur-[1px]">
                      {t("moreShort", { count: preview.additionalCount })}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {preview.thumbnails.length > 0 && (
          <div className={`mt-2 flex min-w-0 gap-2 overflow-x-auto pb-1 ${lockedImages.length > 0 && images.length > 5 ? "" : "sm:hidden"}`} aria-label={galleryLabel}>
            {(lockedImages.length ? images.map((url,index)=>({url,index})) : preview.thumbnails).map(({ url, index }) => (
              <button
                key={url}
                type="button"
                aria-label={t("select", { number: index + 1 })}
                aria-pressed={safeActiveIndex === index}
                onClick={() => selectImage(index)}
                className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-bg-secondary ${safeActiveIndex === index ? "border-gold" : "border-border"}`}
              >
                {failedImages.has(url)
                  ? <ImageOff size={18} className="absolute inset-0 m-auto text-text-muted" aria-hidden="true" />
                  : <Image src={url} alt="" fill mediaSize="thumbnail" onError={() => handleImageError(url)} className="object-cover" sizes="80px" />}
                {lockedImages.includes(url) && lockBadge}
              </button>
            ))}
            {preview.additionalCount > 0 && !lockedImages.length && (
              <button
                type="button"
                onClick={openActive}
                className="inline-flex h-16 min-w-24 shrink-0 items-center justify-center rounded-lg border border-border bg-bg-elevated px-3 text-center text-xs font-medium text-text-secondary"
              >
                {additionalLabel}
              </button>
            )}
          </div>
        )}
      </section>

      {lightboxOpen && !activeLocked && unlocked.length > 0 && (
        <Lightbox
          images={unlocked}
          activeIndex={Math.max(0, unlocked.indexOf(images[safeActiveIndex]))}
          alt={alt ?? title}
          onClose={() => setLightboxOpen(false)}
          onPrev={() => setActiveImage(unlocked[(unlocked.indexOf(images[safeActiveIndex]) - 1 + unlocked.length) % unlocked.length])}
          onNext={() => setActiveImage(unlocked[(unlocked.indexOf(images[safeActiveIndex]) + 1) % unlocked.length])}
        />
      )}
    </>
  );
}
