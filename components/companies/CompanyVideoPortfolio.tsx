"use client";

import { ChevronsLeftRight, Columns2, Film, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type SyntheticEvent } from "react";
import MediaImage from "@/components/MediaImage";
import { companyClipUrl, type CompanyVideo } from "@/lib/company-video";
import styles from "./CompanyVideoPortfolio.module.css";

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function watchFullscreen(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}

function fullscreenId() {
  if (!document.fullscreenEnabled || typeof document.documentElement.requestFullscreen !== "function") return null;
  return document.fullscreenElement?.id ?? "";
}

function Comparison({ before, after, onError }: { before: string; after: string; onError: () => void }) {
  const t = useTranslations("CompanyVideos");
  const display = useTranslations("MoodboardStudio");
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const fullscreen = useSyncExternalStore(watchFullscreen, fullscreenId, () => null);
  const expanded = fullscreen === id;
  const [denied, setDenied] = useState(false);
  const original = useRef<HTMLVideoElement>(null);
  const result = useRef<HTMLVideoElement>(null);
  const [split, setSplit] = useState(50);
  const [aspect, setAspect] = useState(16 / 9);
  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const request = useRef(0);
  const held = useRef<HTMLVideoElement | null>(null);
  // Media timestamps may be rounded down by the browser at the last frame.
  const finished = duration > 0 && time >= duration - 0.001;

  useEffect(() => {
    const left = original.current!;
    const right = result.current!;
    return () => {
      left.pause();
      right.pause();
    };
  }, []);

  // The final cut is the only audio source and the reference clock. End at
  // the shorter cut, so a frozen last frame is never compared with new footage.
  function metadata() {
    const right = result.current!;
    if (right.videoWidth && right.videoHeight) setAspect(right.videoWidth / right.videoHeight);
    const length = Math.min(original.current!.duration, right.duration);
    if (Number.isFinite(length) && length > 0) setDuration(length);
  }

  function seek(seconds: number) {
    for (const clip of [original.current!, result.current!]) {
      if (Math.abs(clip.currentTime - seconds) > 0.001) clip.currentTime = seconds;
    }
    setTime(seconds);
  }

  function pause(ended = false) {
    const left = original.current;
    const right = result.current;
    if (!left || !right) return;
    request.current++;
    held.current = null;
    left.pause();
    right.pause();
    setPlaying(false);
    if (duration) seek(ended ? duration : Math.min(right.currentTime, duration));
  }

  async function play() {
    const left = original.current!;
    const right = result.current!;
    if (finished) seek(0);
    const current = ++request.current;
    setPlaying(true);
    try {
      // Start both in the click handler, including on devices requiring a gesture.
      await Promise.all([right.play(), left.play()]);
    } catch {
      if (request.current !== current || result.current !== right) return;
      pause();
      onError();
    }
  }

  useEffect(() => {
    if (!playing) return;
    const left = original.current!;
    const right = result.current!;
    let frame: number;
    function sync() {
      if (!left.paused && !right.paused && !left.seeking && !right.seeking && left.readyState >= 2 && right.readyState >= 2
        && Math.abs(left.currentTime - right.currentTime) > 0.06) {
        left.currentTime = right.currentTime;
      }
      frame = requestAnimationFrame(sync);
    }
    frame = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // A slow track must not leave the other running ahead. A user pause clears
  // the hold, so a later buffering event can never restart a paused player.
  function waitForPeer({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    const peer = currentTarget === result.current ? original.current : result.current;
    if (!playing || held.current || currentTarget.paused || currentTarget.readyState >= 3 || !peer || peer.paused) return;
    held.current = peer;
    request.current++;
    peer.pause();
  }

  function resumePeer({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    if (!playing || !held.current || currentTarget === held.current || currentTarget.paused) return;
    held.current = null;
    void play();
  }

  function interrupted({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    if (playing && currentTarget.paused && currentTarget !== held.current) pause(currentTarget.ended);
  }

  async function toggleFullscreen() {
    try {
      if (expanded) await document.exitFullscreen();
      else await panel.current?.requestFullscreen();
    } catch {
      // Some embedded browsers deny fullscreen even if they expose the API.
      // Leave the working inline comparison intact, including its playback.
      if (!expanded) setDenied(true);
    }
  }

  const action = playing ? "pause" : finished ? "replay" : "play";
  const Icon = playing ? Pause : finished ? RotateCcw : Play;
  const shared = { playsInline: true, preload: "metadata", onLoadedMetadata: metadata, onDurationChange: metadata, onPause: interrupted,
    onWaiting: waitForPeer, onPlaying: resumePeer,
    onEnded: () => pause(true), onError, disablePictureInPicture: true, "aria-hidden": true } as const;
  return <div ref={panel} className={styles.comparison} id={id}>
    <div className={styles.frame} dir="ltr" style={{ "--clip-aspect": aspect } as CSSProperties}>
      <video {...shared} ref={result} src={companyClipUrl(after)} poster={after} muted={muted}
        onTimeUpdate={event => setTime(Math.min(event.currentTarget.currentTime, duration || Infinity))} />
      <video {...shared} ref={original} muted src={companyClipUrl(before)} poster={before}
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
      {split > 32 && <span aria-hidden className={styles.before} dir="auto">{t("before")}</span>}
      {split < 68 && <span aria-hidden className={styles.after} dir="auto">{t("after")}</span>}
      <input className={styles.split} type="range" min={0} max={100} value={split}
        aria-label={t("compare")} aria-valuetext={`${t("before")} ${split}% · ${t("after")} ${100 - split}%`}
        onChange={event => setSplit(event.currentTarget.valueAsNumber)} />
      <span className={styles.divider} style={{ left: split + "%" }} aria-hidden>
        <ChevronsLeftRight size={32} strokeWidth={2.2} />
      </span>
    </div>
    <div className={styles.controls} dir="ltr">
      <button type="button" onClick={() => playing ? pause() : void play()} aria-label={t(action)} title={t(action)}>
        <Icon size={19} aria-hidden fill={finished ? "none" : "currentColor"} />
      </button>
      <input type="range" min={0} max={duration || 1} step="any" disabled={!duration} value={time}
        aria-label={t("seek")} aria-valuetext={clock(time) + " / " + clock(duration)}
        onChange={event => seek(event.currentTarget.valueAsNumber)} />
      <span>{clock(time)} / {clock(duration)}</span>
      <button type="button" onClick={() => setMuted(!muted)} aria-label={t(muted ? "unmute" : "mute")} title={t(muted ? "unmute" : "mute")}>
        {muted ? <VolumeX size={19} aria-hidden /> : <Volume2 size={19} aria-hidden />}
      </button>
      {fullscreen !== null && (!denied || expanded) && <button type="button" onClick={toggleFullscreen}
        aria-label={display(expanded ? "exitFullscreen" : "fullscreen")} title={display(expanded ? "exitFullscreen" : "fullscreen")}>
        {expanded ? <Minimize size={18} aria-hidden /> : <Maximize size={18} aria-hidden />}
      </button>}
    </div>
  </div>;
}

function Player({ video, title }: { video: CompanyVideo; title: string }) {
  const t = useTranslations("CompanyVideos");
  const [failed, setFailed] = useState(false);
  const single = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const clip = single.current;
    return () => clip?.pause();
  }, [failed]);
  const fail = () => setFailed(true);
  if (failed) return <div className={styles.error}>
    <p role="alert">{t("unavailable")}</p>
    <button type="button" onClick={() => setFailed(false)}><RotateCcw size={16} aria-hidden />{t("retry")}</button>
  </div>;
  if (video.before) return <Comparison before={video.before} after={video.after} onError={fail} />;
  return <div className={styles.frame}>
    <video ref={single} src={companyClipUrl(video.after)} poster={video.after} controls playsInline preload="metadata"
      aria-label={title} onError={fail} />
  </div>;
}

export default function CompanyVideoPortfolio({ videos, compact = false }: { videos: CompanyVideo[]; compact?: boolean }) {
  const t = useTranslations("CompanyVideos");
  const heading = useId();
  const [selected, setSelected] = useState(0);
  const index = videos[selected] ? selected : 0;
  const active = videos[index];
  if (!active) return null;
  const title = (i: number) => videos[i].title || `${t("video")} ${i + 1}`;
  const player = <div className={styles.player}>
    <Player key={active.after + (active.before ?? "")} video={active} title={title(index)} />
  </div>;
  if (compact) return player;

  return <section className={styles.portfolio} aria-labelledby={heading}>
    <div className={styles.heading}>
      <Film size={19} aria-hidden />
      <h2 id={heading}>{t("publicTitle")}</h2>
      {videos.length > 1 && <span dir="ltr">{index + 1} / {videos.length}</span>}
    </div>
    <figure>
      {player}
      <figcaption aria-live="polite" dir="auto">{title(index)}</figcaption>
    </figure>
    {videos.length > 1 && <div className={styles.choices}>
      {videos.map((video, i) => <button key={video.after} type="button" aria-pressed={i === index}
        onClick={() => setSelected(i)} title={title(i)}>
        <span className={styles.thumb}>
          <MediaImage src={video.after} alt="" width={288} height={162} loading="lazy" />
          {video.before ? <Columns2 aria-label={t("compare")} size={18} /> : <Play size={17} fill="currentColor" aria-hidden />}
        </span>
        <span className={styles.caption} dir="auto">{title(i)}</span>
      </button>)}
    </div>}
  </section>;
}
