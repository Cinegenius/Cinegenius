import { shotsSafetyRoute } from "@/lib/shots-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:Request,context:{params:Promise<{id:string}>}){return shotsSafetyRoute(request,(await context.params).id)}
