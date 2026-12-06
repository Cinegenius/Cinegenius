"use client";

import { useRef, useState, type ComponentProps } from "react";
import { ImageOff } from "lucide-react";
import { useTranslations } from "next-intl";
import MediaImage from "@/components/MediaImage";

type Props = Omit<ComponentProps<typeof MediaImage>, "onError"> & { ambient?: boolean };

function RecoveringImage({ ambient = false, onLoad, ...props }: Props) {
  const t = useTranslations();
  const [failures, setFailures] = useState(0);
  const backdrop = useRef<HTMLCanvasElement>(null);

  if (failures >= 2) {
    return <span role="img"
      aria-label={props.alt ? t("Ui.text_7d605ca2709052", { value1: props.alt }) : t("MediaGallery.unavailable")}
      className={`${props.fill ? "absolute inset-0" : ""} inline-flex items-center justify-center overflow-hidden bg-bg-elevated text-text-muted ${props.className ?? ""}`}
      style={{ ...props.style, ...(!props.fill ? { width: props.width, height: props.height } : {}) }}>
      <ImageOff size={20} aria-hidden="true" />
    </span>;
  }

  // A fresh image element retries a transient failure once. Protected endpoints
  // remain permission-checked and no-store; no alternate public URL is used.
  const image = <MediaImage {...props} key={failures} onLoad={event => {
      const img = event.currentTarget;
      const canvas = backdrop.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx && img.naturalWidth && img.naturalHeight) {
        // Reuse the loaded, permission-checked image. No second media request,
        // exported pixels or persistent cache; source changes remount the canvas.
        ctx.fillStyle = "#e9e9e6";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
        ctx.drawImage(img, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      }
      onLoad?.(event);
    }} onError={() => {
      const canvas = backdrop.current;
      canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      setFailures(count => Math.min(count + 1, 2));
    }} />;
  return ambient ? <><canvas ref={backdrop} width={96} height={72} aria-hidden="true" className="listing-image-ambient" />{image}</> : image;
}

/** Offer images share bounded recovery; a new source starts a fresh load. */
export default function ListingImage(props: Props) {
  const source = typeof props.src === "string" ? props.src : "default" in props.src ? props.src.default.src : props.src.src;
  return <RecoveringImage {...props} key={source} />;
}
