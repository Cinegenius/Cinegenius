"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { ImageOff } from "lucide-react";
import { useTranslations } from "next-intl";


type ResilientPublicImageProps = {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
  style?: CSSProperties;
  imageStyle?: CSSProperties;
  containPortrait?: boolean;
  onDimensions?: (width: number, height: number) => void;
};

/** Keep broken public media understandable without hiding or replacing the stored image URL. */
export default function ResilientPublicImage({
  src,
  alt,
  className = "",
  imageClassName = "h-full w-full object-cover",
  loading = "lazy",
  style,
  imageStyle,
  containPortrait = false,
  onDimensions,
}: ResilientPublicImageProps) {
  const uiText = useTranslations();

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [portraitSrc, setPortraitSrc] = useState<string | null>(null);

  return (
    <div className={`h-full w-full min-w-0 overflow-hidden ${className}`} style={style}>
      {failedSrc === src ? (
        <div
          role="img"
          aria-label={alt ? uiText("Ui.text_7d605ca2709052", { value1: String(alt) }) : uiText("MediaGallery.unavailable")}
          className="flex h-full min-h-16 w-full flex-col items-center justify-center gap-2 bg-bg-elevated px-3 text-center text-xs text-text-muted"
        >{uiText.rich("Ui.text_d98b12e8bfcae8", { part1: () => (<ImageOff size={20} aria-hidden="true" />), part2: chunks => (<span>{chunks}</span>) })}</div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading={loading} className={imageClassName}
          ref={onDimensions ? img => {
            if (img?.complete && img.naturalWidth > 0 && img.naturalHeight > 0) onDimensions(img.naturalWidth, img.naturalHeight);
          } : undefined}
          style={containPortrait && portraitSrc === src ? { ...imageStyle, objectFit: "contain", objectPosition: "center" } : imageStyle}
          onLoad={containPortrait || onDimensions ? ({currentTarget: img}) => {
            if (containPortrait && img.naturalWidth <= img.naturalHeight) setPortraitSrc(src);
            if (img.naturalWidth > 0 && img.naturalHeight > 0) onDimensions?.(img.naturalWidth, img.naturalHeight);
          } : undefined}
          onError={() => setFailedSrc(src)} />
      )}
    </div>
  );
}
