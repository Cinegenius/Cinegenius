"use client";
import ProjectPhaseBadge from "@/components/ProjectPhaseBadge";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronDown, Clapperboard } from "lucide-react";
import MediaImage from "@/components/MediaImage";
import { projectTypeLabel } from "@/lib/project-type-labels";
import { seriesEntryName, seriesEntryNumbers, sortSeriesEntries } from "@/lib/project-series";
import type { BrowseProject } from "@/lib/projects-browse";

// Some approved credits refer to external press pages that the site's image
// policy cannot serve. Use the existing poster placeholder without hotlinking.
function posterSource(src: string | null) {
  if (!src || /^\/(?!\/)/.test(src)) return src;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return null;
    if (["images.unsplash.com", "plus.unsplash.com", "upload.wikimedia.org"].includes(url.hostname)) return src;
    return /^[^.]+\.supabase\.co$/.test(url.hostname) && /^\/storage\/v1\/(?:object|render\/image)\/public\//.test(url.pathname) ? src : null;
  } catch {
    return null;
  }
}

/** The same project facts reflow from a filmography row to a compact card. */
export default function ProjectBrowseResults({ projects, view }: {
  projects: BrowseProject[];
  view: "list" | "grid";
}) {
  const t = useTranslations("projects");
  const ui = useTranslations();
  const seriesText = useTranslations("ProjectSeries");

  return <div className={`browse-directory browse-directory--${view} ${view === "list" ? "browse-card" : ""}`}>
    {view === "list" && <div className="browse-directory__head" aria-hidden="true">
      <span>{t("colYear")}</span><span>{t("colTitle")}</span><span>{t("colType")}</span>
      <span>{t("colDirector")}</span><span title={t("creditsCountHint")}>{t("colCredits")}</span>
    </div>}
    <ul className="browse-directory__items" role="list">
      {projects.map(project => {
        const poster = posterSource(project.poster_url);
        const imageCredit = poster && project.image_credit?.trim() ? (
          <p data-project-image-credit dir="auto" className="mt-1 min-w-0 text-xs leading-4 text-text-muted [overflow-wrap:anywhere]">
            {project.image_credit}
          </p>
        ) : null;
        const seriesEntries = project.series_entries && project.series_entries.length > 1 ? sortSeriesEntries(project.series_entries) : [];
        const rowContent = <>
          <span className="browse-directory__year"><span className="sr-only">{t("colYear")}: </span>{project.series_years || project.year || "—"}</span>
          <div className="browse-directory__identity">
            <span className={`browse-directory__poster ${poster ? "" : "browse-directory__poster--empty"}`}>
              {poster
                ? <MediaImage src={poster} alt="" width={48} height={68} sizes={view === "grid" ? "(min-width: 1440px) 320px, (min-width: 1024px) 23vw, 46vw" : "48px"} className="h-full w-full object-cover" />
                : <Clapperboard size={20} aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <h2 className="browse-directory__title">{project.title}</h2>
              <ProjectPhaseBadge project={project} />
              <p className="browse-directory__facts">
                {project.year !== null && <span>{project.series_years || project.year}</span>}
                {project.type && <span>{projectTypeLabel(project.type, ui)}</span>}
                {seriesEntries.length > 1 && <span>{seriesText("heading")}</span>}
              </p>
              {view === "list" && imageCredit}
            </div>
          </div>
          {view === "grid" && imageCredit}
          <span className="browse-directory__type"><span className="sr-only">{t("colType")}: </span>{project.type ? projectTypeLabel(project.type, ui) : "—"}</span>
          <div className="browse-directory__details">
            <span className={`browse-directory__director ${project.director ? "" : "browse-directory__director--empty"}`}>
              {project.director ? <><span className="browse-directory__director-label">{t("colDirector")}: </span>{project.director}</> : "—"}
            </span>
            <span className={`browse-directory__credits ${project.crew_count ? "" : "browse-directory__credits--empty"}`} title={t("creditsCountHint")}>
              {project.crew_count ? (project.series_years ? `${t("colCrew")}: ${project.crew_count}` : t("creditCount", { count: project.crew_count })) : "—"}
            </span>
          </div>
          {seriesEntries.length > 1 && <span className="browse-directory__expand" aria-hidden="true"><ChevronDown size={16} /></span>}
        </>;
        return <li key={project.id} className={view === "grid" ? "browse-card" : undefined}>
        {seriesEntries.length > 1 ? <details className="browse-directory__series">
        <summary className="browse-directory__summary browse-directory__row">{rowContent}</summary>
        <ul className="browse-directory__series-items" role="list">
          {seriesEntries.map(entry => <li key={entry.id}>
            <Link href={`/projects/${entry.id}`} className="browse-directory__series-row">
              <span className="browse-directory__series-year">{entry.year ?? "—"}</span>
              <span className="browse-directory__series-title">
                {[seriesEntryNumbers(entry, seriesText), seriesEntryName(entry, project.title) || entry.title].filter(Boolean).join(" · ")}
              </span>
              <ProjectPhaseBadge project={entry} />
            </Link>
          </li>)}
        </ul>
        </details> : <Link href={`/projects/${project.id}`} className="browse-directory__row">{rowContent}</Link>}
      </li>;
      })}
    </ul>
  </div>;
}
