import { createStillSource, releaseStillSource } from './video-still';
import { inspectShotVideo, SHOT_VIDEO_MAX_BYTES, SHOT_VIDEO_MAX_SIDE } from './shots-video';
import type { ShotPhoto } from './shots-photo';
/** Decode the actual local clip and create its poster; no third-party upload or transcoding. */
export async function importShotClip(file: File, signal: AbortSignal, maxSide = SHOT_VIDEO_MAX_SIDE): Promise<ShotPhoto> {
  if (file.type !== 'video/mp4' || !file.size || file.size > SHOT_VIDEO_MAX_BYTES || signal.aborted) throw new Error('invalid_video');
  inspectShotVideo(new Uint8Array(await file.arrayBuffer()), maxSide);
  const url = URL.createObjectURL(file), video = createStillSource();
  // Only the opening frame is needed. Buffering the entire local File can
  // make WebKit fail before it decodes even the first frame of a valid MP4.
  video.preload = 'metadata';
  try {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => { clearTimeout(timer); signal.removeEventListener('abort', fail); video.onloadedmetadata = null; video.onloadeddata = null; video.onerror = null; };
      const fail = () => { cleanup(); reject(new Error('invalid_video')); };
      const timer = setTimeout(fail, 15_000);
      signal.addEventListener('abort', fail, { once: true });
      video.onloadedmetadata = () => {
        if (video.readyState < video.HAVE_CURRENT_DATA) video.currentTime = 0;
      };
      video.onerror = fail; video.onloadeddata = () => { cleanup(); resolve(); }; video.src = url;
      if(signal.aborted)fail();
    });
    if (signal.aborted || !video.videoWidth || !video.videoHeight || Math.max(video.videoWidth, video.videoHeight) > maxSide ||
      !Number.isFinite(video.duration) || video.duration > 60) throw new Error('invalid_video');
    const canvas = document.createElement('canvas'), factor = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * factor); canvas.height = Math.round(video.videoHeight * factor);
    const context = canvas.getContext('2d'); if (!context) throw new Error('invalid_video');
    // H.264 frames are opaque, including a genuine black opening frame.
    // Some decoders fire loadeddata before their first frame can be copied.
    for (let attempt = 0; ; attempt++) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (context.getImageData(0, 0, 1, 1).data[3]) break;
      if (attempt === 2 || signal.aborted) throw new Error('invalid_video');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value?.size ? resolve(value) : reject(new Error('invalid_video')), 'image/jpeg', 0.75));
    if(signal.aborted || blob.size + file.size > SHOT_VIDEO_MAX_BYTES)throw new Error('invalid_video');
    return { blob, width: canvas.width, height: canvas.height };
  } finally { releaseStillSource(video); URL.revokeObjectURL(url); }
}
