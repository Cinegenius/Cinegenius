import Image from "@/components/MediaImage";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import styles from "./PageHeader.module.css";

export const PROJECTS_BACKDROP_IMAGE =
  "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=1740&auto=format&fit=crop";

type PageBackdropProps = {
  image?: string;
  imagePosition?: string;
  imageOpacity?: number;
  /** Opt in for public backdrops that can use responsive image derivatives. */
  optimizeImage?: boolean;
  overlayClassName?: string;
  className?: string;
};

/** Shared cinematic backdrop treatment used by the Projects reference and page heroes. */
export function PageBackdrop({
  image = PROJECTS_BACKDROP_IMAGE,
  imagePosition = "center 42%",
  imageOpacity = 20,
  optimizeImage = false,
  overlayClassName = "absolute inset-0 bg-gradient-to-b from-bg-primary/60 via-bg-primary/40 to-bg-primary/80",
  className = "absolute inset-0 z-0",
}: PageBackdropProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <Image
        src={image}
        alt=""
        fill
        unoptimized={!optimizeImage}
        sizes={optimizeImage ? "100vw" : undefined}
        priority
        className="object-cover"
        style={{ objectPosition: imagePosition, opacity: imageOpacity / 100 }}
      />
      <div className={overlayClassName} />
    </div>
  );
}

/** Photo-free mauve/anthracite backdrop with quiet, static light arcs. */
export function SiteBackdrop({ className = "absolute inset-0 z-0" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${styles.brandBackdrop} ${className}`}>
      <svg className={styles.backdropArcs} viewBox="0 0 1440 1010" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        <path className={styles.backdropArcGlow} d="M830 1010C630 730 1460 440 1250 85" />
        <path d="M830 1010C630 730 1460 440 1250 85" />
        <path className={styles.backdropArcSecondary} d="M875 1010C675 730 1505 440 1295 85" />
        <path className={styles.backdropArcSecondary} d="M-140 730C210 560 350 805 875 1010" />
      </svg>
    </div>
  );
}

type PageHeaderProps = {
  badge: string;
  title: ReactNode;
  titleHighlight?: string;
  /** Complete native accessible title when public artwork uses translated fragments. */
  nativeTitle?: string;
  /** Optional short section label, visible only in the validated simple app look. */
  simpleTitle?: ReactNode;
  simpleDescription?: ReactNode;
  description: ReactNode;
  leading?: ReactNode;
  image?: string;
  imagePosition?: string;
  /** Opt in only for public header artwork; protected media remains guarded. */
  optimizeImage?: boolean;
  /** Turn off when a parent page already extends PageBackdrop behind its full content. */
  withBackdrop?: boolean;
  cta?: { label: string; href: string };
  ctaSecondary?: { label: string; href: string };
  children?: ReactNode;
};

export default function PageHeader({
  badge,
  title,
  titleHighlight,
  nativeTitle,
  simpleTitle,
  simpleDescription,
  description,
  leading,
  image = PROJECTS_BACKDROP_IMAGE,
  imagePosition = "center 42%",
  withBackdrop = true,
  optimizeImage = false,
  cta,
  ctaSecondary,
  children,
}: PageHeaderProps) {
  return (
    <section className={`site-page-hero ${styles.hero} relative isolate overflow-hidden border-b border-border/40 pt-16`}>
      {withBackdrop && <PageBackdrop image={image} imagePosition={imagePosition} optimizeImage={optimizeImage} />}

      <div className="site-container relative z-10 py-4 sm:py-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {leading}
            <div data-page-header="badge" className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur-sm">
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/80">{badge}</span>
            </div>
            <h1 data-page-header="title" className="mb-1.5 font-display text-xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl">
              {simpleTitle && <span className={styles.simpleTitle} data-page-header="simple-title">{simpleTitle}</span>}
              <span data-page-header="regular-title">{nativeTitle ? <><span className={styles.nativeTitle} data-page-header="native-title">{nativeTitle}</span><span data-page-header="visual-title">{title}{titleHighlight && <> <span className="text-gradient-gold">{titleHighlight}</span></>}</span></> : <>{title}{titleHighlight && <> <span className="text-gradient-gold">{titleHighlight}</span></>}</>}</span>
            </h1>
            <p data-page-header="description" className="max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">{simpleDescription ? <><span className={styles.simpleTitle} data-page-header="simple-description">{simpleDescription}</span><span data-page-header="regular-description">{description}</span></> : description}</p>
          </div>

          {(cta || ctaSecondary) && (
            <div data-page-header="actions" className="flex shrink-0 flex-wrap items-center gap-2">
              {ctaSecondary && (
                <Link
                  href={ctaSecondary.href}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 px-4 py-2.5 text-sm text-white/75 backdrop-blur-sm transition hover:border-white/40 hover:text-white"
                >
                  {ctaSecondary.label} <ArrowRight size={13} />
                </Link>
              )}
              {cta && (
                <Link
                  href={cta.href}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-bg-primary transition hover:bg-gold-light"
                >
                  {cta.label} <ArrowRight size={13} />
                </Link>
              )}
            </div>
          )}
        </div>

        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  );
}
