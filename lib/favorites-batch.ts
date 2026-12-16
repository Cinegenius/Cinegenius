type PendingRead = {
  id: string;
  signal: AbortSignal;
  resolve: (value: boolean) => void;
  reject: (reason: unknown) => void;
};

// Only coalesce reads queued in the same render turn. Never retain account data
// or reuse a response across navigation, sign-in sessions or later mutations.
export function createFavoritesBatchReader(fetcher: typeof fetch = (...args) => fetch(...args)) {
  const queues = new Map<string, PendingRead[]>();

  async function send(userId: string, reads: PendingRead[]) {
    const controller = new AbortController();
    const abortIfUnused = () => {
      if (reads.every(read => read.signal.aborted)) controller.abort();
    };
    reads.forEach(read => read.signal.addEventListener("abort", abortIfUnused));
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      abortIfUnused();
      if (controller.signal.aborted) return;
      const ids = [...new Set(reads.map(read => read.id))];
      const response = await fetcher(`/api/favorites?${new URLSearchParams({ ids: ids.join(",") })}`, {
        cache: "no-store", headers: { "X-Favorites-Account": userId }, signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.favorited) ||
          !data.favorited.every((id: unknown) => typeof id === "string" && ids.includes(id))) {
        throw new Error("Favorite status unavailable");
      }
      const favorited = new Set<string>(data.favorited);
      reads.forEach(read => { if (!read.signal.aborted) read.resolve(favorited.has(read.id)); });
    } catch (error) {
      reads.forEach(read => { if (!read.signal.aborted) read.reject(error); });
    } finally {
      clearTimeout(timeout);
      reads.forEach(read => read.signal.removeEventListener("abort", abortIfUnused));
    }
  }

  return function readFavorite(userId: string, sessionId: string | null | undefined, id: string, signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    return new Promise((resolve, reject) => {
      const aborted = () => reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", aborted, { once: true });
      const finish = <T,>(callback: (value: T) => void) => (value: T) => {
        signal.removeEventListener("abort", aborted);
        callback(value);
      };
      const key = JSON.stringify([userId, sessionId]);
      let queue = queues.get(key);
      if (!queue) {
        queue = [];
        queues.set(key, queue);
        setTimeout(() => {
          const pending = queues.get(key) ?? [];
          queues.delete(key);
          // A bounded URL also handles unusually long IDs without hitting proxy limits.
          const byId = new Map<string, PendingRead[]>();
          pending.filter(read => !read.signal.aborted).forEach(read => {
            const group = byId.get(read.id) ?? [];
            group.push(read); byId.set(read.id, group);
          });
          const groups = [...byId.values()];
          for (let offset = 0; offset < groups.length; offset += 40) {
            void send(userId, groups.slice(offset, offset + 40).flat());
          }
        }, 0);
      }
      queue.push({ id, signal, resolve: finish(resolve), reject: finish(reject) });
    });
  };
}

export const readFavorite = createFavoritesBatchReader();
