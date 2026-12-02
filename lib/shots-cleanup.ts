import "server-only";
import { db } from "@/lib/db";
import { isShotId } from "./shots";
import { shotDeadline } from "./shots-io";
const BUCKET = "shots-ephemeral-v1";
type CleanupJob = { id: string; token: string; paths: { key: string; variant: 'full' | 'thumbnail' }[] };
export type ShotsCleanupDependencies = {
  privateBucket: () => Promise<boolean>;
  rpc: (action: string, input?: Record<string, unknown>) => Promise<Record<string, unknown>>;
  remove: (keys: string[]) => Promise<unknown>;
  absent: (key: string) => Promise<boolean>;
};
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function readShotCleanupJob(value: unknown): CleanupJob {
  if (!object(value) || !isShotId(value.id) || !isShotId(value.token) || !Array.isArray(value.paths) || value.paths.length !== 2) throw new Error('unavailable');
  const id = value.id, variants = new Set<string>();
  const paths = value.paths.map(entry => {
    // Repair ledger contains only canonical paths, never author/account data.
    const path = typeof entry === 'string' ? { key: entry, variant: entry.endsWith('/thumbnail.webp') ? 'thumbnail' : 'full' } : entry;
    if (!object(path) || (path.variant !== 'full' && path.variant !== 'thumbnail')
      || (path.key !== `${id}/${path.variant}.webp` && !(path.variant === 'full' && path.key === `${id}/full.mp4`))
      || variants.has(path.variant)) throw new Error('unavailable');
    variants.add(path.variant);
    return { key: path.key as string, variant: path.variant as 'full' | 'thumbnail' };
  });
  return { id, token: value.token, paths };
}
const defaults: ShotsCleanupDependencies = {
  async privateBucket() { const result = await db.storage.getBucket(BUCKET); return !result.error && result.data?.id === BUCKET && result.data.public === false; },
  async rpc(action, input = {}) { const result = await db.rpc('shots_v1', { p_action: action, p_actor: null, p: input }).abortSignal(AbortSignal.timeout(5_000)); if (result.error || !object(result.data)) throw new Error('unavailable'); return result.data; },
  async remove(keys) { return db.storage.from(BUCKET).remove(keys); },
  async absent(key) {
    // HEAD discards the provider's error body and can report a generic 400 for
    // absence. Metadata GET retains the explicit object-not-found response.
    const result = await db.storage.from(BUCKET).info(key);
    const error = result.error;
    return result.data === null && error?.name === 'StorageApiError'
      && 'status' in error && (error.status === 400 || error.status === 404)
      && 'statusCode' in error && error.statusCode === '404'
      && error.message === 'Object not found';
  },
};
/** Published media never enter this queue merely because their public window elapsed. */
export async function runShotsCleanup(dependencies: ShotsCleanupDependencies = defaults) {
  const rpc = (action: string, input?: Record<string, unknown>) => shotDeadline(dependencies.rpc(action, input), 5_000);
  let processed = 0, purged = 0, repaired = 0, retry = 0;
  try {
    if (!await shotDeadline(dependencies.privateBucket(), 5_000)) throw new Error('unavailable');
    for (const phase of ['cleanup', 'repair'] as const) {
      const claimed = await rpc(`${phase}_claim`);
      if (claimed.status !== 'ok' || !Array.isArray(claimed.jobs) || claimed.jobs.length > 5) throw new Error('unavailable');
      // Validate every manifest before the first delete; a maximum of three jobs run together.
      const jobs = claimed.jobs.map(readShotCleanupJob);
      if (new Set(jobs.map(job => job.id)).size !== jobs.length) throw new Error('unavailable');
      processed += jobs.length;
      for (let offset = 0; offset < jobs.length; offset += 3) {
        await Promise.all(jobs.slice(offset, offset + 3).map(async job => {
          const keys = job.paths.map(path => path.key);
          try {
            try { await shotDeadline(dependencies.remove(keys), 5_000); } catch { /* Unknown ACK requires authoritative absence checks. */ }
            const absent = await Promise.all(keys.map(key => shotDeadline(dependencies.absent(key), 5_000)));
            if (!absent.every(value => value === true)) throw new Error('unavailable');
            const result = await rpc(`${phase}_finish`, { id: job.id, token: job.token, removed: keys });
            if (result.status !== 'done') throw new Error('unavailable');
            if (phase === 'cleanup') purged++; else repaired++;
          } catch {
            retry++;
            try { await rpc(`${phase}_retry`, { id: job.id, token: job.token }); } catch { /* Existing lease remains recoverable. */ }
          }
        }));
      }
    }
    if (retry) { await rpc('cleanup_failed'); return { processed, purged, repaired, retry, healthy: false }; }
    const completed = await rpc('cleanup_complete');
    if (completed.status !== 'healthy' && completed.status !== 'backlog') throw new Error('unavailable');
    return { processed, purged, repaired, retry, healthy: completed.status === 'healthy' };
  } catch {
    try { await rpc('cleanup_failed'); } catch { /* A missing heartbeat also blocks publication. */ }
    throw new Error('unavailable');
  }
}
