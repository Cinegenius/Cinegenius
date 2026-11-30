import { authorizedListingFreshnessCron } from "@/lib/listing-freshness-cron-auth";
import { runShotsCleanup } from "@/lib/shots-cleanup";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=150;
const headers={"Cache-Control":"private, no-store","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store"};
export async function POST(request:Request){
  if(!authorizedListingFreshnessCron(request.headers.get('authorization'),process.env.CRON_SECRET))return Response.json({error:{code:'unauthorized'}},{status:401,headers});
  try{const result=await runShotsCleanup();return Response.json(result,{status:result.healthy?200:503,headers})}catch{return Response.json({error:{code:'unavailable'}},{status:503,headers})}
}
// No auto-derived mutating HEAD/GET path and no public cleanup payload.
export function HEAD(){return new Response(null,{status:405,headers:{...headers,Allow:'POST'}})}
export const GET=HEAD;
