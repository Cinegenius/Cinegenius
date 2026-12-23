import { inspectShotVideo, SHOT_VIDEO_MAX_BYTES, SHOT_VIDEO_MAX_SIDE } from './shots-video';
import type { ShotPhoto } from './shots-photo';
/** Decode the actual local clip and create its poster; no third-party upload or transcoding. */
export async function importShotClip(file: File, signal: AbortSignal, maxSide = SHOT_VIDEO_MAX_SIDE): Promise<ShotPhoto> {
  if (file.type !== 'video/mp4' || !file.size || file.size > SHOT_VIDEO_MAX_BYTES || signal.aborted) throw new Error('invalid_video');
  inspectShotVideo(new Uint8Array(await file.arrayBuffer()), maxSide);
  const video = document.createElement('video'), url = URL.createObjectURL(file);
  video.muted = true; video.playsInline = true; video.preload = 'auto';
  try {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => { clearTimeout(timer); signal.removeEventListener('abort', fail); video.onloadeddata = null; video.onerror = null; };
      const fail = () => { cleanup(); reject(new Error('invalid_video')); };
      const timer = setTimeout(fail, 15_000);
      signal.addEventListener('abort', fail, { once: true });
      video.onerror = fail; video.onloadeddata = () => { cleanup(); resolve(); }; video.src = url;
      if(signal.aborted)fail();
    });
    if (signal.aborted || !video.videoWidth || !video.videoHeight || Math.max(video.videoWidth, video.videoHeight) > maxSide ||
      !Number.isFinite(video.duration) || video.duration > 60) throw new Error('invalid_video');
    const canvas = document.createElement('canvas'), factor = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * factor); canvas.height = Math.round(video.videoHeight * factor);
    const context = canvas.getContext('2d'); if (!context) throw new Error('invalid_video');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('invalid_video')), 'image/jpeg', 0.75));
    if(signal.aborted || blob.size + file.size > SHOT_VIDEO_MAX_BYTES)throw new Error('invalid_video');
    return { blob, width: canvas.width, height: canvas.height };
  } finally { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
}
