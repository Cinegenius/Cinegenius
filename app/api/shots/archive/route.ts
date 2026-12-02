import { shotsFeedRoute } from "@/lib/shots-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){return shotsFeedRoute(request,true)}
