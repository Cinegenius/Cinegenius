/** Search transport errors are independent of provider configuration and quota. */
export class SearchRequestError extends Error {
  readonly code: "invalid_request" | "timeout";
  readonly status: number;
  constructor(code: "invalid_request" | "timeout", status: number) { super(code); this.code = code; this.status = status; }
}

/** Bound actual streamed bytes and total read time, including a stalled client. */
export async function readSearchBody(request: Request, maxBytes = 40 * 1024, timeoutMs = 5_000): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json" || !request.body) {
    throw new SearchRequestError("invalid_request", 400);
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      let onAbort: () => void = () => {};
      const interrupted = new Promise<never>((_, reject) => {
        onAbort = () => reject(signal.reason);
        signal.addEventListener("abort", onAbort, { once: true });
      });
      let next: ReadableStreamReadResult<Uint8Array>;
      try { next = await Promise.race([reader.read(), interrupted]); }
      finally { signal.removeEventListener("abort", onAbort); }
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maxBytes) throw new SearchRequestError("invalid_request", 413);
      chunks.push(next.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    if (signal.aborted) throw new SearchRequestError("timeout", 408);
    if (error instanceof SearchRequestError) throw error;
    throw new SearchRequestError("invalid_request", 400);
  } finally {
    // A stream's cancellation hook may itself stall. Never wait on it here.
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
