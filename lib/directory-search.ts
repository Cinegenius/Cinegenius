/** One tab-local handoff. No search text in the link, cookies or local storage.
 * Match a single navigation so an interrupted transition cannot populate a
 * later visit to the same directory. */
type Launch = { path: string; hash: string; query: string; cityText: string; until: number };
let pending: Launch | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

function discard() {
  pending = undefined;
  clearTimeout(expiry);
  if (typeof window !== "undefined") window.removeEventListener("pagehide", discard);
}

export function directoryDestination(path: string, query: string, cityText: string) {
  discard();
  if (!query && !cityText) return path;
  const hash = "#browse-" + crypto.randomUUID();
  pending = { path, hash, query, cityText, until: Date.now() + 60_000 };
  if (typeof window !== "undefined") {
    expiry = setTimeout(discard, 60_000);
    window.addEventListener("pagehide", discard, { once: true });
  }
  return path + hash;
}

export function takeDirectorySearch(location: Pick<Location, "pathname" | "hash">) {
  if (!pending || pending.path !== location.pathname || pending.hash !== location.hash) return;
  const { query, cityText, until } = pending;
  discard();
  if (Date.now() < until) return { query, cityText };
}
