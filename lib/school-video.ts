// Never accept a storage path from the browser. A clip has exactly one
// immutable poster and inherits its organization assignment and review.
export const SCHOOL_VIDEO_BUCKET = 'school-clips-v1';
export function schoolClipKey(poster: string) {
  const match = /^\/api\/media\/([a-zA-Z0-9_-]{1,128}\/[0-9a-f]{32})\.webp$/.exec(poster);
  return match ? match[1] + '.mp4' : null;
}

export function clipResponse(bytes: Uint8Array, range: string | null) {
  const headers = new Headers({
    'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store',
    'Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin','Content-Type':'video/mp4',
    'Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; sandbox",
  });
  let start = 0, end = bytes.length - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match?.[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    } else start = Math.max(0, bytes.length - Number(match?.[2] || 0));
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
      headers.set('Content-Range', 'bytes */' + bytes.length);
      return new Response(null, {status:416, headers});
    }
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + bytes.length);
  }
  headers.set('Content-Length',String(end-start+1));
  return new Response(bytes.slice(start,end+1), {headers, status:range ? 206 : 200});
}
