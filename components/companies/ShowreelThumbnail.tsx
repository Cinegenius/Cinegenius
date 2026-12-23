"use client";

import { useEffect, useRef } from "react";
import { createStillSource, releaseStillSource } from "@/lib/video-still";
import MediaImage from "@/components/MediaImage";
import { companyClipUrl, type CompanyVideo } from "@/lib/company-video";
import styles from "./CompanyVideoPortfolio.module.css";

// Only decode custom stills that are on screen. Release the decoder once the
// frame is painted, keeping the protected upload poster as the fallback.
function SelectedFrame({ after, seconds }: { after: string; seconds: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const canvas = ref.current;
    let frame = 0;
    let timeout = 0;
    let clip: HTMLVideoElement | null = null;
    function release() {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      if (!clip) return;
      clip.onloadedmetadata = clip.onloadeddata = clip.onseeked = clip.onerror = null;
      releaseStillSource(clip);
      clip = null;
    }
    function paint() {
      if (!clip || clip.seeking || clip.readyState < 2 || !clip.videoWidth || !clip.videoHeight) return;
      const scale = Math.max(canvas.width / clip.videoWidth, canvas.height / clip.videoHeight);
      const w = clip.videoWidth * scale;
      const h = clip.videoHeight * scale;
      const context = canvas.getContext("2d");
      if (!context) return release();
      context.drawImage(clip, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      release();
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      clip = createStillSource();
      timeout = window.setTimeout(release, 15000);
      clip.preload = "metadata";
      clip.onerror = release;
      clip.onloadedmetadata = () => {
        if (clip) clip.currentTime = Math.max(0, Math.min(seconds, clip.duration - .04));
      };
      clip.onseeked = clip.onloadeddata = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(paint);
      };
      clip.src = companyClipUrl(after);
    });
    observer.observe(canvas);
    return () => { observer.disconnect(); release(); };
  }, [after, seconds]);
  return <canvas aria-hidden ref={ref} width={384} height={216} className={styles.still} />;
}

export default function ShowreelThumbnail({ video }: { video: CompanyVideo }) {
  return <span className={styles.preview}>
    <MediaImage src={video.after} alt="" width={240} height={135} />
    {video.coverTime != null && <SelectedFrame key={video.after + ":" + video.coverTime} after={video.after} seconds={video.coverTime} />}
  </span>;
}
