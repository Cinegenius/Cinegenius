import { shotsAdminRoute } from '@/lib/shots-admin';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request:Request,context:{params:Promise<{id:string;variant:string}>}){const {id,variant}=await context.params;return shotsAdminRoute(request,id,variant)}
