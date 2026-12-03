"use client";

import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import MediaImage from "@/components/MediaImage";
import { constrainShotCrop, moveShotCrop, shotCropRect, type ShotCrop } from "@/lib/shots-crop";
import styles from "./ShotsExperience.module.css";

export default function ShotPhotoCrop({ src, width, height, crop, disabled, pending, onChange }: {
  src: string; width: number; height: number; crop: ShotCrop; disabled: boolean; pending: boolean; onChange: (crop: ShotCrop) => void;
}) {
  const t = useTranslations("AppShots"), points = useRef(new Map<number, { x: number; y: number }>());
  const current = useRef(crop);
  useLayoutEffect(() => { current.current = crop; }, [crop]);
  const rect = shotCropRect(width, height, crop);
  const stop = (event: PointerEvent) => { points.current.delete(event.pointerId); };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const before = [...points.current.values()], previous = points.current.get(event.pointerId);
    if (!previous || disabled) return;
    event.preventDefault(); points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = [...points.current.values()]; let next = current.current;
    if (before.length === 2) {
      const distance = (p: typeof before) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      const oldDistance = distance(before);
      if (oldDistance > 0) next = constrainShotCrop(width, height, { ...next, zoom: next.zoom * distance(after) / oldDistance });
      next = moveShotCrop(width, height, next, (after[0].x + after[1].x - before[0].x - before[1].x) / 2, (after[0].y + after[1].y - before[0].y - before[1].y) / 2, event.currentTarget.clientWidth);
    } else next = moveShotCrop(width, height, next, event.clientX - previous.x, event.clientY - previous.y, event.currentTarget.clientWidth);
    current.current = next; onChange(next);
  };
  return <div className={styles.crop} data-shot-crop="v1" role="group" aria-label={t("crop")} aria-describedby="shot-crop-hint" aria-busy={pending}
    tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined} style={{ aspectRatio: rect.width / rect.height, width: `min(100%, ${280 * rect.width / rect.height}px)` }}
    onPointerDown={event => { if (disabled || event.button !== 0 || points.current.size >= 2) return; event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); points.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); event.currentTarget.setPointerCapture(event.pointerId); }}
    onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onBlur={() => points.current.clear()}
    onKeyDown={event => { if (disabled || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); const delta = event.shiftKey ? 20 : 5; onChange(moveShotCrop(width, height, crop, event.key === "ArrowRight" ? delta : event.key === "ArrowLeft" ? -delta : 0, event.key === "ArrowDown" ? delta : event.key === "ArrowUp" ? -delta : 0, event.currentTarget.clientWidth)); }}>
    <MediaImage src={src} alt={t("preview")} width={width} height={height} unoptimized draggable={false}
      style={{ width: `${width / rect.width * 100}%`, height: `${height / rect.height * 100}%`, left: `${-rect.x / rect.width * 100}%`, top: `${-rect.y / rect.height * 100}%` }} />
    <span className={styles.cropGrid} aria-hidden="true" />
    {pending && <span className={styles.cropStatus} role="status">{t("rendering")}</span>}
  </div>;
}
