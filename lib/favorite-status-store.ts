export type FavoriteSnapshot = { value: boolean; known: boolean; pending: boolean; error: "read" | "write" | null };
export const EMPTY_FAVORITE: FavoriteSnapshot = { value: false, known: false, pending: false, error: null };
type Entry = { snapshot: FavoriteSnapshot; listeners: Set<(value: FavoriteSnapshot) => void>; revision: number; desired?: boolean; mutation?: AbortController };

/** Ephemeral, one-session status only. No bookmark metadata or persistent cache. */
export class FavoriteStatusStore {
  private entries = new Map<string, Entry>();
  private queued = new Set<string>();
  private reads = new Set<AbortController>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;
  private account: string;
  private request: typeof fetch;
  constructor(account: string, request: typeof fetch = (...args) => fetch(...args)) { this.account = account; this.request = request; }
  get size() { return this.entries.size; }
  private notify(entry: Entry, snapshot: FavoriteSnapshot) {
    entry.snapshot = snapshot;
    for (const listener of entry.listeners) listener(snapshot);
  }
  subscribe(id: string, listener: (value: FavoriteSnapshot) => void) {
    if (this.disposed) throw new Error("favorite_store_disposed");
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { snapshot: EMPTY_FAVORITE, listeners: new Set(), revision: 0 };
      this.entries.set(id, entry); this.queue(id);
    }
    entry.listeners.add(listener); listener(entry.snapshot);
    return () => {
      entry.listeners.delete(listener);
      if (!entry.listeners.size) { entry.mutation?.abort(); this.entries.delete(id); this.queued.delete(id); }
    };
  }
  private queue(id: string) {
    this.queued.add(id);
    this.timer ??= setTimeout(() => { this.timer = undefined; void this.flush(); }, 0);
  }
  refresh(id?: string) {
    for (const [key, entry] of this.entries) {
      if ((id === undefined || id === key) && !entry.snapshot.pending && entry.snapshot.error !== "write") {
        entry.revision++; this.queue(key);
      }
    }
  }
  private async flush() {
    const ids = [...this.queued].filter(id => !this.entries.get(id)?.snapshot.pending);
    this.queued.clear();
    // Keep both the API's ID count and a conservative URL length bound.
    const batches: string[][] = []; let batch: string[] = [], length = 0;
    for (const id of ids) {
      const size = encodeURIComponent(id).length + 3;
      if (batch.length && (batch.length >= 300 || length + size > 6000)) { batches.push(batch); batch = []; length = 0; }
      batch.push(id); length += size;
    }
    if (batch.length) batches.push(batch);
    await Promise.all(batches.map(group => this.read(group)));
  }
  private async read(ids: string[]) {
    if (this.disposed) return;
    const versions = ids.map(id => ({ id, entry: this.entries.get(id)!, revision: this.entries.get(id)!.revision }));
    const controller = new AbortController(); this.reads.add(controller);
    const timeout = setTimeout(() => controller.abort(), 20_000);
    const current = (item: typeof versions[number]) => !this.disposed && this.entries.get(item.id) === item.entry && item.entry.revision === item.revision && !item.entry.snapshot.pending;
    try {
      const response = await this.request(`/api/favorites?${new URLSearchParams({ ids: ids.join(",") })}`, { cache: "no-store", headers: { "X-Favorites-Account": this.account }, signal: controller.signal });
      const data = await response.json();
      if (controller.signal.aborted || !response.ok || !Array.isArray(data.favorited) || data.favorited.some((id: unknown) => typeof id !== "string" || !ids.includes(id))) throw new Error("favorite_read");
      const saved = new Set<string>(data.favorited);
      for (const item of versions) if (current(item)) this.notify(item.entry, { value: saved.has(item.id), known: true, pending: false, error: null });
    } catch {
      for (const item of versions) if (current(item)) this.notify(item.entry, { ...item.entry.snapshot, error: "read" });
    } finally { clearTimeout(timeout); this.reads.delete(controller); }
  }
  async toggle(id: string, type: string) {
    const entry = this.entries.get(id);
    if (!entry || entry.snapshot.pending || this.disposed) return;
    const previous = entry.snapshot, desired = entry.desired ?? !previous.value;
    entry.desired = desired; entry.revision++; this.queued.delete(id);
    const controller = new AbortController(); entry.mutation = controller;
    const timeout = setTimeout(() => controller.abort(), 20_000);
    const current = () => !this.disposed && this.entries.get(id) === entry;
    this.notify(entry, { value: desired, known: true, pending: true, error: null });
    try {
      const response = await this.request("/api/favorites", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "X-Favorites-Account": this.account }, signal: controller.signal, body: JSON.stringify({ listing_id: id, listing_type: type, action: desired ? "add" : "remove" }) });
      const data = await response.json();
      if (controller.signal.aborted || !response.ok || typeof data.isFavorited !== "boolean" || data.listingId !== id) throw new Error("favorite_write");
      if (current()) { entry.desired = undefined; this.notify(entry, { value: data.isFavorited, known: true, pending: false, error: null }); }
    } catch {
      // A lost acknowledgement can follow a committed write. Explicit retry
      // repeats the desired state; it must never toggle that state a second time.
      if (current()) this.notify(entry, { ...previous, pending: false, error: "write" });
    } finally { clearTimeout(timeout); if (current()) entry.mutation = undefined; }
  }
  dispose() {
    this.disposed = true; clearTimeout(this.timer);
    for (const controller of this.reads) controller.abort();
    for (const entry of this.entries.values()) entry.mutation?.abort();
    this.entries.clear(); this.queued.clear(); this.reads.clear();
  }
}

const sessions = new Map<string, { store: FavoriteStatusStore; focus: () => void }>();
export function connectFavorite(account: string, session: string, id: string, listener: (value: FavoriteSnapshot) => void) {
  const scope = JSON.stringify([account, session]);
  let connection = sessions.get(scope);
  if (!connection) {
    const store = new FavoriteStatusStore(account);
    connection = { store, focus: () => store.refresh() }; sessions.set(scope, connection);
    window.addEventListener("focus", connection.focus);
  }
  const { store } = connection, unsubscribe = store.subscribe(id, listener);
  return {
    retry: () => store.refresh(id), toggle: (type: string) => store.toggle(id, type),
    disconnect() {
      unsubscribe();
      if (!store.size) { store.dispose(); window.removeEventListener("focus", connection.focus); if (sessions.get(scope) === connection) sessions.delete(scope); }
    },
  };
}
