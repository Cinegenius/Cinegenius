import NativeDecorativeBackdrop from "@/components/app/NativeDecorativeBackdrop";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Plus } from "lucide-react";
import styles from "./PageHeader.module.css";

/** Photo-free mauve/anthracite backdrop with quiet, static light arcs. */
export function SiteBackdrop({ className = "absolute inset-0 z-0" }: { className?: string }) {
  return (
    <NativeDecorativeBackdrop><div data-page-backdrop="v1" aria-hidden="true" className={`pointer-events-none overflow-hidden ${styles.brandBackdrop} ${className}`}>
      <svg className={styles.backdropArcs} viewBox="0 0 1440 1010" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        <path className={styles.backdropArcGlow} d="M830 1010C630 730 1460 440 1250 85" />
        <path d="M830 1010C630 730 1460 440 1250 85" />
        <path className={styles.backdropArcSecondary} d="M875 1010C675 730 1505 440 1295 85" />
        <path className={styles.backdropArcSecondary} d="M-140 730C210 560 350 805 875 1010" />
      </svg>
    </div></NativeDecorativeBackdrop>
  );
}

type PageHeaderProps = {
  badge: string;
  title: ReactNode;
  titleHighlight?: string;
  /** Short, localized title for the public directory masthead. */
  directoryTitle?: string;
  /** Complete native accessible title when public artwork uses translated fragments. */
  nativeTitle?: string;
  /** Optional short section label, visible only in the validated simple app look. */
  simpleTitle?: ReactNode;
  simpleDescription?: ReactNode;
  description: ReactNode;
  leading?: ReactNode;
  /** Standalone headers use a solid surface. Directory pages supply their own. */
  withBackdrop?: boolean;
  cta?: { label: string; href: string };
  ctaSecondary?: { label: string; href: string };
  children?: ReactNode;
};

export default function PageHeader({
  badge,
  title,
  titleHighlight,
  directoryTitle,
  nativeTitle,
  simpleTitle,
  simpleDescription,
  description,
  leading,
  withBackdrop = true,
  cta,
  ctaSecondary,
  children,
}: PageHeaderProps) {
  return (
    <section className={`site-page-hero ${styles.hero} ${withBackdrop ? "bg-bg-primary" : ""} relative isolate overflow-hidden border-b border-border/40 pt-16`}>
      <div className="site-container relative z-10 py-4 sm:py-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {leading}
            <div data-page-header="badge" className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-border bg-bg-secondary px-3 py-1">
              <span className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">{badge}</span>
            </div>
            <h1 data-page-header="title" className="mb-1.5 font-display text-xl font-bold leading-tight text-text-primary sm:text-3xl lg:text-4xl">
              {directoryTitle && <span className="hidden" data-directory-title="" style={{ fontSize: `min(var(--directory-headline), calc(100cqi / ${Math.max(1, directoryTitle.length * 0.55 + 0.25)}))` }}>{directoryTitle}</span>}
              {simpleTitle && <span className={styles.simpleTitle} data-page-header="simple-title">{simpleTitle}</span>}
              <span data-page-header="regular-title">{nativeTitle ? <><span className={styles.nativeTitle} data-page-header="native-title">{nativeTitle}</span><span data-page-header="visual-title">{title}{titleHighlight && <> <span className="text-gradient-gold">{titleHighlight}</span></>}</span></> : <>{title}{titleHighlight && <> <span className="text-gradient-gold">{titleHighlight}</span></>}</>}</span>
            </h1>
            <p data-page-header="description" className="max-w-xl text-sm leading-relaxed text-text-secondary sm:text-base">{simpleDescription ? <><span className={styles.simpleTitle} data-page-header="simple-description">{simpleDescription}</span><span data-page-header="regular-description">{description}</span></> : description}</p>
          </div>

          {(cta || ctaSecondary) && (
            <div data-page-header="actions" className="flex shrink-0 flex-wrap items-center gap-2">
              {ctaSecondary && (
                <Link
                  href={ctaSecondary.href}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 px-4 py-2.5 text-sm text-white/75 backdrop-blur-sm transition hover:border-white/40 hover:text-white"
                >
                  {directoryTitle ? <span>{ctaSecondary.label}</span> : ctaSecondary.label} <ArrowRight size={13} />
                </Link>
              )}
              {cta && (
                <Link
                  href={cta.href}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-bg-primary transition hover:bg-gold-light"
                >
                  {directoryTitle ? <span>{cta.label.replace(/^\s*\+\s*/, "")}</span> : cta.label} <ArrowRight size={13} />
                  {directoryTitle && <Plus aria-hidden="true" className="hidden" data-directory-add size={20} />}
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
