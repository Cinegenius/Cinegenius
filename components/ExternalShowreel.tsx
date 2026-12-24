"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowUpRight, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ProfileReel } from "@/lib/profile-reels";
import styles from "./ExternalShowreel.module.css";

export { matchesReel, profileReels } from "@/lib/profile-reels";

type Props = { reels: readonly ProfileReel[]; preview?: ReactNode };

export default function ExternalShowreel({reels, preview}: Props) {
  const t = useTranslations();
  const frameId = useId();
  const [active, setActive] = useState<string | null>(null);
  if (!reels.length) return null;

  const heading = t("CompanyVideos.publicTitle");
  const videoLabel = (index: number) => index === 0 ? heading : t("Ui.text_7c5f4551b266c9", { value1: String(index + 1) });
  const selectedIndex = reels.findIndex(reel => reel.href === active);
  const selected = reels[selectedIndex];
  return (
    <div className={styles.list} data-external-showreel="">
      {reels.map((reel, index) => {
        const open = active === reel.href;
        const label = videoLabel(index);
        const title = reel.title || label;
        const play = index === 0 ? t("CompanyVideos.playReel") : t("HomeNews.playVideo");
        return (
          <div key={reel.href} data-reel-row="" className={styles.row}>
            <div className={styles.controls}>
              <button type="button" className={styles.trigger} aria-expanded={open}
                aria-controls={open ? frameId : undefined}
                aria-label={`${open ? t("HomeNews.close") : play} · ${title} · ${reel.provider}`}
                onClick={() => setActive(open ? null : reel.href)}>
                {index === 0 && preview && <span className={styles.preview} aria-hidden="true">{preview}</span>}
                <span className={styles.icon}>
                  {open ? <X size={21} aria-hidden="true" /> : <Play size={19} fill="currentColor" aria-hidden="true" />}
                </span>
                <span>
                  <span className={styles.meta}>{reel.title ? `${label} · ` : ""}{reel.provider}</span>
                  <strong>{title}</strong>
                </span>
              </button>
              <a className={styles.original} href={reel.href} target="_blank" rel="noopener noreferrer">
                {t("CompanyVideos.watchOn", { provider: reel.provider })}
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
        );
      })}
      {selected && (
        <iframe key={selected.href} id={frameId} className={styles.frame}
          title={`${selected.title || videoLabel(selectedIndex)} · ${selected.provider}`}
          src={selected.embed} referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      )}
    </div>
  );
}
