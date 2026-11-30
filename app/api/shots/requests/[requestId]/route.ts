import { shotsRequestRoute } from "@/lib/shots-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{requestId:string}>};
export async function GET(request:Request,context:Context){return shotsRequestRoute(request,(await context.params).requestId)}

import { shotsCancelRoute } from "@/lib/shots-server";
export async function DELETE(request:Request,context:{params:Promise<{requestId:string}>}){return shotsCancelRoute(request,(await context.params).requestId)}
