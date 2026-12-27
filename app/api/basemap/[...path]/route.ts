import { serveBasemap } from "@/lib/basemap-server";

export const runtime = "nodejs";

export function GET(request: Request) {
  return serveBasemap(request);
}
