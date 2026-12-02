import { shotsAdminRoute } from '@/lib/shots-admin';
export const dynamic='force-dynamic';
export const runtime='nodejs';
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,context:Context){return shotsAdminRoute(request,(await context.params).id)}
export const PATCH=GET;
