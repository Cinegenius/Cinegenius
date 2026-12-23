"use client";

import { ChevronsLeftRight, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type SyntheticEvent } from "react";
import { companyClipUrl, type CompanyVideo } from "@/lib/company-video";
import styles from "./CompanyVideoPortfolio.module.css";

type PlayerProps = {
  video: CompanyVideo;
  title: string;
  sequence?: boolean;
  onNext?: () => void;
  onStop?: () => void;
  onFrame?: (seconds: number) => void;
};

function previewTime(seconds: number | undefined, duration: number) {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0 || !Number.isFinite(duration) || duration <= 0) return null;
  // Keep the still inside the last frame. Seeking to the exact end fires ended.
  return Math.min(seconds, Math.max(0, duration - 0.05));
}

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

function Comparison({ before, after, coverTime, onFrame, onError }: {
  before: string;
  after: string;
  coverTime?: number;
  onFrame?: PlayerProps["onFrame"];
  onError: () => void;
}) {
  const t = useTranslations("CompanyVideos");
  const display = useTranslations("MoodboardStudio");
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const fullscreen = useSyncExternalStore(watchFullscreen, fullscreenId, () => null);
  const expanded = fullscreen === id;
  const [denied, setDenied] = useState(false);
  const original = useRef<HTMLVideoElement>(null);
  const result = useRef<HTMLVideoElement>(null);
  const initialCover = useRef(coverTime);
  const showingCover = useRef(false);
  const [showPosters, setShowPosters] = useState(true);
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
    // Metadata may already be available by the time a server-rendered player hydrates.
    if (left.readyState && right.readyState) metadata();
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
    if (!Number.isFinite(length) || length <= 0) return;
    setDuration(length);
    const at = previewTime(initialCover.current, length);
    initialCover.current = undefined;
    if (at !== null && right.paused && original.current!.paused) {
      showingCover.current = true;
      original.current!.currentTime = right.currentTime = at;
    }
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
    initialCover.current = undefined;
    if (finished || showingCover.current) seek(0);
    showingCover.current = false;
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

  function updateTime({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    const position = Math.min(currentTarget.currentTime, duration || Infinity);
    setTime(position);
    onFrame?.(position);
  }

  function revealFrame({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    if (currentTarget === result.current) onFrame?.(currentTarget.currentTime);
    if (showPosters && !original.current?.seeking && !result.current?.seeking) setShowPosters(false);
  }

  const action = playing ? "pause" : finished ? "replay" : "play";
  const Icon = playing ? Pause : finished ? RotateCcw : Play;
  const shared = { playsInline: true, preload: "metadata", onLoadedMetadata: metadata, onDurationChange: metadata, onPause: interrupted,
    onWaiting: waitForPeer, onPlaying: resumePeer, onSeeked: revealFrame,
    onEnded: () => pause(true), onError, disablePictureInPicture: true, "aria-hidden": true } as const;
  return <div ref={panel} className={styles.comparison} id={id}>
    <div className={styles.frame} dir="ltr" style={{ "--clip-aspect": aspect } as CSSProperties}>
      <video {...shared} ref={result} src={companyClipUrl(after)} poster={showPosters ? after : undefined} muted={muted}
        onTimeUpdate={updateTime} />
      <video {...shared} ref={original} muted src={companyClipUrl(before)} poster={showPosters ? before : undefined}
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
        onChange={event => { showingCover.current = false; seek(event.currentTarget.valueAsNumber); }} />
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

function Single({ video, title, sequence, onNext, onStop, onFrame, onError }: PlayerProps & { onError: () => void }) {
  const clip = useRef<HTMLVideoElement>(null);
  const source = companyClipUrl(video.after);
  const initialCover = useRef(sequence ? undefined : video.coverTime);
  const showingCover = useRef<number | null>(null);
  const [showPoster, setShowPoster] = useState(true);

  function prepareCover(element: HTMLVideoElement) {
    const at = previewTime(initialCover.current, element.duration);
    if (at === null || !element.paused) return;
    initialCover.current = undefined;
    showingCover.current = at;
    element.currentTime = at;
  }

  useEffect(() => {
    const element = clip.current!;
    if (sequence) {
      // Only the viewer's explicit "play reel" action enters this mode. Keep
      // the same native player across source changes, including in fullscreen.
      // If the browser requires another tap, its Play button remains available.
      // Actual media failures are reported separately by the error event.
      void element.play().catch(() => {});
    } else if (element.readyState) prepareCover(element);
    return () => element.pause();
  }, [sequence, source]);

  function start({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    initialCover.current = undefined;
    if (showingCover.current !== null) {
      showingCover.current = null;
      currentTarget.currentTime = 0;
    }
  }

  function frame({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    if (currentTarget.readyState) onFrame?.(currentTarget.currentTime);
  }

  function completed({ currentTarget }: SyntheticEvent<HTMLVideoElement>) {
    if (!sequence || !currentTarget.ended || currentTarget.currentSrc !== currentTarget.src) return;
    if (onNext) onNext();
    else onStop?.();
  }

  return <div className={styles.frame}>
    <video ref={clip} src={source} poster={showPoster ? video.after : undefined} controls playsInline preload="metadata"
      aria-label={title} onError={onError} onEnded={completed} onPlay={start}
      onLoadedMetadata={event => prepareCover(event.currentTarget)}
      onSeeking={event => {
        // Scrubbing explicitly before first play supersedes the cover.
        if (showingCover.current !== null && Math.abs(event.currentTarget.currentTime - showingCover.current) > 0.01) showingCover.current = null;
      }}
      onSeeked={event => { if (!sequence) setShowPoster(false); frame(event); }}
      onTimeUpdate={onFrame ? frame : undefined} onPause={onFrame ? frame : undefined} />
  </div>;
}

export default function ShowreelPlayer(props: PlayerProps) {
  const t = useTranslations("CompanyVideos");
  const { video, sequence, onFrame } = props;
  const [failed, setFailed] = useState<string | null>(null);
  const key = video.after + (sequence ? "reel" : video.before ?? "");
  const fail = () => setFailed(key);

  return <div className={styles.player}>
    {failed === key ? <div className={styles.error}>
      <p role="alert">{t("unavailable")}</p>
      <button type="button" onClick={() => setFailed(null)}><RotateCcw size={16} aria-hidden />{t("retry")}</button>
    </div> : video.before && !sequence
      ? <Comparison key={key} before={video.before} after={video.after} coverTime={video.coverTime} onFrame={onFrame} onError={fail} />
      : <Single key={sequence ? "sequence" : key} {...props} onError={fail} />}
  </div>;
}
