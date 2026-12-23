// /api/upload may limit a whole batch for one minute. A retry must keep the
// same owner-scoped object path and must stop immediately on cancel or sign-out.
export async function uploadFundusImage(picture: File, signal: AbortSignal, onWait: (seconds: number) => void): Promise<Response> {
  const body = new FormData();
  body.set('file', picture);
  body.set('upload_id', crypto.randomUUID().replaceAll('-', ''));
  const send = () => {
    signal.throwIfAborted();
    return fetch('/api/upload', {method: 'POST', body, signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)])});
  };
  const result = await send();
  if (result.status !== 429) return result;
  const header = result.headers.get('retry-after')?.trim();
  const seconds = !header ? 61 : /^\d+$/.test(header) ? Number(header) : Math.ceil((Date.parse(header) - Date.now()) / 1000);
  if (!Number.isSafeInteger(seconds) || seconds > 65) return result;
  const delay = Math.max(1, seconds);
  signal.throwIfAborted();
  onWait(delay);
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => {clearTimeout(timer); reject(signal.reason);};
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, delay * 1000);
    signal.addEventListener('abort', cancel, {once: true});
  });
  return send();
}
