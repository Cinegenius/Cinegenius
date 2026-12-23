// WebKit can decode a detached video successfully but draw only transparent
// pixels to a canvas. Keep a small rendered surface until the frame is copied.
export function createStillSource() {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  Object.assign(video.style, {
    position: "fixed", top: "0", left: "0", width: "1px", height: "1px",
    opacity: "0", pointerEvents: "none",
  });
  document.body.append(video);
  return video;
}

export function releaseStillSource(video: HTMLVideoElement) {
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.remove();
}
