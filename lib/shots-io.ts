import "server-only";
/** SDK methods without AbortSignal support still have a bounded caller lifetime.
 * Unknown upload/delete ACKs are reconciled by immutable hashes and durable repair jobs.
 */
export async function shotDeadline<T>(operation: PromiseLike<T>, milliseconds = 8_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([Promise.resolve(operation), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("shots_io_timeout")), milliseconds);
    })]);
  } finally { if (timer !== undefined) clearTimeout(timer); }
}
