const PROVIDER = "https://tiles.openfreemap.org";
const ROOT = "/api/basemap/";
const DATASET = /^https:\/\/tiles\.openfreemap\.org\/planet\/(\d{8}_\d{6}_pt)\/\{z\}\/\{x\}\/\{y\}\.pbf$/;
const TILE = /^planet\/\d{8}_\d{6}_pt\/(0|[1-9]\d?)\/(0|[1-9]\d{0,4})\/(0|[1-9]\d{0,4})\.pbf$/;
const GLYPHS = /^fonts\/Noto%20Sans%20Regular\/(0|[1-9]\d{0,4})-([1-9]\d{2,4})\.pbf$/;
const limits = {
  planet: { type: "application/json", bytes: 128 * 1024, seconds: 900 },
  tile: { type: "application/vnd.mapbox-vector-tile", bytes: 4 * 1024 * 1024, seconds: 86400 },
  font: { type: "application/x-protobuf", bytes: 1024 * 1024, seconds: 86400 },
};

// Only resources used by our bundled style. Never accept an upstream URL or
// pass through arbitrary filenames, user-selected fonts or query parameters.
function resource(path: string) {
  if (path === "planet") return limits.planet;
  const tile = TILE.exec(path);
  if (tile && +tile[1] <= 14 && +tile[2] < 2 ** +tile[1] && +tile[3] < 2 ** +tile[1]) return limits.tile;
  const glyphs = GLYPHS.exec(path);
  if (glyphs && +glyphs[1] % 256 === 0 && +glyphs[2] === +glyphs[1] + 255 && +glyphs[2] <= 65535) return limits.font;
  return null;
}

const headers = {
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};
function failure(status: number) {
  return new Response(null, { status, headers: { ...headers, "Cache-Control": "private, no-store" } });
}

async function readLimited(body: ReadableStream<Uint8Array>, limit: number) {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Basemap response too large");
    }
    chunks.push(value);
  }
  if (!size) throw new Error("Missing basemap data");
  return Buffer.concat(chunks, size);
}

// Cache only public responses, respecting the provider's shorter remaining
// lifetime. Never pass Set-Cookie, Location, Vary or transport headers through.
function cacheControl(upstream: Headers, cap: number) {
  const value = upstream.get("cache-control") ?? "";
  const ttl = Number(/(?:^|,)\s*max-age=(\d+)/i.exec(value)?.[1]);
  const remaining = Math.min(cap, ttl - Number(upstream.get("age") ?? "0"));
  if (!/\bpublic\b/i.test(value) || /private|no-store|no-cache/i.test(value) ||
      !Number.isSafeInteger(remaining) || remaining <= 0) return "no-store";
  return `public, max-age=${remaining}, s-maxage=${remaining}`;
}

export async function serveBasemap(request: Request) {
  const url = new URL(request.url);
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return failure(403);
  if (url.search || !url.pathname.startsWith(ROOT)) return failure(404);
  const path = url.pathname.slice(ROOT.length);
  const kind = resource(path);
  if (!kind) return failure(404);

  try {
    // Start a fresh server request. No incoming cookies, IP headers, referrer,
    // authorization, browser identifier or location data are copied.
    const upstream = await fetch(PROVIDER + "/" + path, {
      headers: { "User-Agent": "CineGenius/1.0 (+https://www.cinegenius.co/)", Accept: kind.type },
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
    });
    if (upstream.status !== 200 || !upstream.body || upstream.headers.get("content-type")?.split(";")[0] !== kind.type) {
      await upstream.body?.cancel();
      return failure(upstream.status === 404 ? 404 : 502);
    }
    const data = await readLimited(upstream.body, kind.bytes);
    const responseHeaders = { ...headers, "Content-Type": kind.type, "Cache-Control": cacheControl(upstream.headers, kind.seconds) };
    if (kind === limits.planet) {
      // Do not expose third-party URL templates or HTML. Attribution lives in
      // map-style.ts. Root-relative paths keep the cached result host-independent.
      const info = JSON.parse(data.toString("utf8"));
      const version = Array.isArray(info.tiles) && info.tiles.length === 1 && typeof info.tiles[0] === "string"
        ? DATASET.exec(info.tiles[0])?.[1] : undefined;
      if (!version || info.minzoom !== 0 || info.maxzoom !== 14) return failure(502);
      return Response.json({
        tilejson: "3.0.0", minzoom: 0, maxzoom: 14,
        tiles: [ROOT + "planet/" + version + "/{z}/{x}/{y}.pbf"],
      }, { headers: responseHeaders });
    }
    return new Response(data, { headers: responseHeaders });
  } catch {
    // A busy or unavailable provider must never trigger a direct browser fetch.
    return failure(502);
  }
}
