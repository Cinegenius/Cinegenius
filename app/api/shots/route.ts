import { shotsFeedRoute, shotsPublishRoute } from "@/lib/shots-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=90;
export function GET(request:Request){return shotsFeedRoute(request)}
export const POST=shotsPublishRoute;
