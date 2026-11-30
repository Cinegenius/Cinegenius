import { authorizedListingFreshnessCron } from "@/lib/listing-freshness-cron-auth";
import { shotRpc } from "@/lib/shots-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store"};
export async function GET(request:Request){
 if(!authorizedListingFreshnessCron(request.headers.get('authorization'),process.env.CRON_SECRET))return Response.json({error:{code:'unauthorized'}},{status:401,headers});
 try{const health=await shotRpc('health',null);return Response.json(health,{status:health.publishReady===true?200:503,headers})}catch{return Response.json({error:{code:'unavailable'}},{status:503,headers})}
}
export function HEAD(){return new Response(null,{status:405,headers:{...headers,Allow:'GET'}})}
