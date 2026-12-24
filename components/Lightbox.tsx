"use client";

import { useTranslations } from "next-intl";
import { useEffect, useCallback, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { TouchEvent as ReactTouchEvent } from "react";
import Image from "@/components/MediaImage";
import { X, ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeAppModalLock } from "@/lib/use-native-app-content-region";
import styles from "./Lightbox.module.css";

const subscribePortalReadiness = () => () => {};
const portalClientSnapshot = () => true;
const portalServerSnapshot = () => false;

interface LightboxProps {
  images: string[];
  activeIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  alt?: string;
  manageFocus?: boolean;
}

export default function Lightbox({
  images,
  activeIndex,
  onClose,
  onPrev,
  onNext,
  alt = "",
  manageFocus = false,
}: LightboxProps) {
  const uiText = useTranslations();

  const t = useTranslations("MediaGallery");
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const [loadedImage, setLoadedImage] = useState<string>();
  const touchStartX = useRef<number | null>(null);
  const didSwipe = useRef(false);
  const safeIndex = Math.min(Math.max(activeIndex, 0), Math.max(0, images.length - 1));
  const currentImage = images[safeIndex];
  const nativeAppearance = useNativeAppAppearance();
  const dialog = useRef<HTMLDivElement>(null);
  const portalReady = useSyncExternalStore(subscribePortalReadiness, portalClientSnapshot, portalServerSnapshot);
  useNativeAppModalLock(nativeAppearance && portalReady && !!currentImage, dialog, onClose);
  const hasImage = Boolean(currentImage);
  useEffect(() => {
    if (!manageFocus || nativeAppearance || !portalReady || !hasImage || !dialog.current) return;
    const surface = dialog.current;
    const previous = document.activeElement;
    const buttons = () => Array.from(surface.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    buttons()[0]?.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const controls = buttons();
      if (!controls.length) return;
      event.preventDefault();
      const index = controls.indexOf(document.activeElement as HTMLButtonElement);
      const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0) : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus({ preventScroll: true });
      controls[next].scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [manageFocus, nativeAppearance, portalReady, hasImage]);
  useEffect(() => {
    if (nativeAppearance || !portalReady) return;
    dialog.current?.querySelector('button[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [nativeAppearance, portalReady, safeIndex]);

  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      if (e.key === "ArrowLeft" && images.length > 1) onPrev();
      if (e.key === "ArrowRight" && images.length > 1) onNext();
    },
    [images.length, onClose, onPrev, onNext]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  useEffect(() => {
    if (nativeAppearance) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [nativeAppearance]);

  const handleTouchStart = (event: ReactTouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (event: ReactTouchEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    const endX = event.changedTouches[0]?.clientX;
    if (startX === null || endX === undefined || Math.abs(endX - startX) < 48 || images.length < 2) return;
    didSwipe.current = true;
    if (endX < startX) onNext();
    else onPrev();
    window.setTimeout(() => { didSwipe.current = false; }, 450);
  };

  const selectImage = (index: number) => {
    const forward = (index - safeIndex + images.length) % images.length;
    const backward = (safeIndex - index + images.length) % images.length;
    if (forward <= backward) {
      for (let step = 0; step < forward; step += 1) onNext();
    } else {
      for (let step = 0; step < backward; step += 1) onPrev();
    }
  };

  if (!currentImage || !portalReady || typeof document === "undefined") return null;

  // Escape the fixed app content stacking context without moving its DOM or chrome.
  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/95 animate-fade-in"
      data-listing-lightbox-overlay="v1"
      style={{ touchAction: "pan-y" }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={(event) => {
        if (didSwipe.current) {
          event.preventDefault();
          event.stopPropagation();
          didSwipe.current = false;
          return;
        }
        onClose();
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t("gallery")}
        className={`relative flex h-full w-full items-center justify-center ${nativeAppearance ? styles.nativeDialog : styles.webDialog}`}
      >
      {/* Close */}
      <button
        type="button"
        onClick={(event) => { event.stopPropagation(); onClose(); }}
        aria-label={t("close")}
        className={`absolute top-4 right-4 h-11 w-11 bg-bg-elevated border border-border rounded-full flex items-center justify-center text-text-secondary hover:text-gold hover:border-gold transition-all z-10 ${nativeAppearance ? styles.nativeClose : styles.webClose}`}
      >
        <X size={18} />
      </button>

      {/* Counter */}
      <div className={`absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1 bg-bg-elevated border border-border rounded-full text-xs text-text-muted ${nativeAppearance ? styles.nativeCounter : styles.webCounter}`}>
        {safeIndex + 1} / {images.length}
      </div>

      {/* Prev */}
      {images.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onPrev(); }}
          aria-label={t("previous")}
          className={`absolute left-4 w-12 h-12 bg-bg-elevated border border-border rounded-full flex items-center justify-center text-text-secondary hover:text-gold hover:border-gold transition-all ${nativeAppearance ? styles.nativePrevious : styles.webPrevious}`}
        >
          <ChevronLeft size={22} />
        </button>
      )}

      {/* Image */}
      <div
        className={`flex max-h-[72vh] max-w-5xl items-center justify-center px-14 sm:px-20 ${nativeAppearance ? styles.nativeImage : styles.webImage}`}
        aria-busy={nativeAppearance ? undefined : loadedImage !== currentImage && !failedImages.has(currentImage)}
        onClick={(e) => e.stopPropagation()}
      >
        {failedImages.has(currentImage) ? (
          <div role="img" aria-label={alt ? uiText("Ui.text_efae3eb968ceb3", { value1: String(alt), value2: String(t("unavailable")) }) : t("unavailable")} className="flex h-64 max-h-[85vh] w-[min(80vw,48rem)] flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-bg-elevated px-6 text-center text-sm text-text-secondary">
            <ImageOff size={28} className="text-text-muted" aria-hidden="true" />
            <span>{t("unavailable")}</span>
          </div>
        ) : (
          <Image
            key={currentImage}
            src={currentImage}
            alt={alt ?? ""}
            width={1600}
            height={1200}
            onLoad={nativeAppearance ? undefined : () => setLoadedImage(currentImage)}
            onError={() => setFailedImages((current) => new Set(current).add(currentImage))}
            className="block max-h-[72vh] max-w-full w-auto rounded-lg object-contain shadow-2xl"
            sizes="90vw"
            priority
          />
        )}
      </div>

      {/* Next */}
      {images.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onNext(); }}
          aria-label={t("next")}
          className={`absolute right-4 w-12 h-12 bg-bg-elevated border border-border rounded-full flex items-center justify-center text-text-secondary hover:text-gold hover:border-gold transition-all ${nativeAppearance ? styles.nativeNext : styles.webNext}`}
        >
          <ChevronRight size={22} />
        </button>
      )}

      {/* Thumbnails */}
      {images.length > 1 && (
        <div
          className={`absolute bottom-6 left-4 right-4 flex justify-center gap-2 overflow-x-auto px-1 pb-1 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 ${nativeAppearance ? styles.nativeThumbnails : styles.webThumbnails}`}
          onClick={(e) => e.stopPropagation()}
        >
          {images.map((img, i) => (
            <button
              key={i}
              type="button"
              aria-label={t("show", { number: i + 1 })}
              aria-pressed={i === safeIndex}
              onClick={() => selectImage(i)}
              className={`relative h-8 w-12 shrink-0 rounded overflow-hidden border-2 transition-all ${
                i === safeIndex ? "border-gold" : "border-transparent opacity-50 hover:opacity-80"
              }`}
            >
              <Image src={img} alt="" fill mediaSize="thumbnail" className="object-cover" sizes="48px" />
            </button>
          ))}
        </div>
      )}
      </div>
    </div>,
    document.body
  );
}
