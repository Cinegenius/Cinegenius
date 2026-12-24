"use client";

import { ArrowUpRight, Columns2, Film, Play, Square } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { CompanyVideo } from "@/lib/company-video";
import ShowreelPlayer from "./ShowreelPlayer";
import ShowreelThumbnail from "./ShowreelThumbnail";
import styles from "./CompanyVideoPortfolio.module.css";

type Props = { videos: CompanyVideo[]; compact?: boolean; onFrame?: (seconds: number) => void };

function ProjectCaption({ video, title }: { video: CompanyVideo; title: string }) {
  const t = useTranslations("CompanyVideos");
  const project = video.title && video.project !== video.title ? video.project : undefined;
  return <figcaption className={styles.info}>
    <div aria-live="polite" aria-atomic="true">
      {(video.role || video.year) && <div className={styles.byline}>
        {video.role && <span dir="auto">{video.role}</span>}
        {video.year && <span dir="ltr">{video.year}</span>}
      </div>}
      <h3 dir="auto">{title}</h3>
      {project && <p className={styles.project} dir="auto">{project}</p>}
    </div>
    {video.description && <p className={styles.description} dir="auto">{video.description}</p>}
    {!!video.credits?.length && <div className={styles.credits}>
      <span>{t("credits")}</span>
      <ul>
        {video.credits.map(({ name, href }, index) => (
          <li key={index}>
            {href ? <Link prefetch={false} href={href}><bdi>{name}</bdi><ArrowUpRight size={14} aria-hidden /></Link> : <bdi>{name}</bdi>}
          </li>
        ))}
      </ul>
    </div>}
  </figcaption>;
}

export default function CompanyVideoPortfolio({ videos, compact = false, onFrame }: Props) {
  const t = useTranslations("CompanyVideos");
  const heading = useId();
  const [selected, setSelected] = useState(0);
  const [sequence, setSequence] = useState(false);
  const index = videos[selected] ? selected : 0;
  const active = videos[index];
  if (!active) return null;
  const title = (i: number) => videos[i].title || videos[i].project || `${t("video")} ${i + 1}`;
  const individual = (i: number) => { setSequence(false); setSelected(i); };
  const player = <ShowreelPlayer
    key={sequence ? "reel" : active.after + (active.before ?? "")}
    video={active} title={title(index)} sequence={sequence} onFrame={onFrame}
    onNext={sequence && index < videos.length - 1 ? () => setSelected(index + 1) : undefined}
    onStop={() => individual(0)}
  />;
  if (compact) return player;

  return <section data-public-showreel="" className={styles.portfolio} aria-labelledby={heading}>
    <div className={styles.heading}>
      <h2 id={heading}><Film size={21} aria-hidden />{t("publicTitle")}</h2>
      {(videos.length > 1 || active.before) && <button type="button"
        onClick={() => { if (sequence) individual(index); else { setSelected(0); setSequence(true); } }}>
        {sequence ? <Square size={13} fill="currentColor" aria-hidden /> : <Play size={14} fill="currentColor" aria-hidden />}
        {t(sequence ? "stopReel" : "playReel")}
      </button>}
    </div>
    <figure className={styles.showcase} data-details={videos.some(video => video.description || video.credits?.length)}>
      {player}
      <ProjectCaption video={active} title={title(index)} />
    </figure>
    {videos.length > 1 && <div className={styles.choices}>
      {videos.map((video, i) => (
        <button key={video.after} type="button" aria-pressed={index === i}
          aria-label={video.before ? title(i) + " · " + t("compare") : title(i)}
          onClick={() => individual(i)}>
          <span className={styles.thumb}>
            <ShowreelThumbnail video={video} />
            <span aria-hidden dir="ltr">{String(i + 1).padStart(2, "0")}</span>
            {video.before && <Columns2 size={22} aria-hidden />}
          </span>
          <span className={styles.caption} dir="auto">{title(i)}</span>
        </button>
      ))}
    </div>}
  </section>;
}
