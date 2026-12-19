import { TranslatedText } from "@/components/ContentTranslation";
import type { OwnedNewsVideoData } from "@/lib/owned-news-videos";
import { ownedVideoCredits } from "@/lib/owned-news-videos";
import type { Ref } from "react";

/** Browser-native controls are localized by the browser. No third-party player,
 * autoplay, or video download before the visitor chooses to play.
 */
export default function OwnedNewsVideo({ src, poster, entryId, title, duration, music, photo, labels, className, videoRef }: OwnedNewsVideoData & {
  poster: string | null; entryId: string; title: string; labels: { music: string; photo: string }; className?: string; videoRef?: Ref<HTMLVideoElement>;
}) {
  return <figure className={className} data-owned-news-video>
    <video ref={videoRef} controls playsInline preload="none" poster={poster ?? undefined} width={1080} height={1920} aria-label={title}>
      <source src={src} type="video/mp4" />
      <a href={src}>{title} · {ownedVideoCredits.format}</a>
    </video>
    <figcaption>
      <a href={src} target="_blank" rel="noopener noreferrer">
        <TranslatedText kind="news" id={entryId} field="title">{title}</TranslatedText>
        {` · ${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")} · ${ownedVideoCredits.format}`}
      </a>
      <div>
        <p>{labels.music}: <a href={music.source} target="_blank" rel="noopener noreferrer">{music.title} — {music.artist}</a> · <a lang="en" href="https://mixkit.co/license/#musicFree" target="_blank" rel="noopener noreferrer">{ownedVideoCredits.musicLicense}</a>.</p>
        {photo && <p>{labels.photo}: {photo.creator} · <a lang="en" href={photo.source} target="_blank" rel="noopener noreferrer">{photo.title}</a> · <a href={photo.license} target="_blank" rel="noopener noreferrer">{ownedVideoCredits.photoLicense}</a>. <span lang="en">{photo.changes}</span></p>}
      </div>
    </figcaption>
  </figure>;
}
