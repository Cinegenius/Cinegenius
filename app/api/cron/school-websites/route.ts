import {NextRequest,NextResponse} from 'next/server';
import {authorizedListingFreshnessCron} from '@/lib/listing-freshness-cron-auth';
import {syncWebsite} from '@/lib/website-sync/server';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:NextRequest){
 if(!authorizedListingFreshnessCron(request.headers.get('authorization'),process.env.CRON_SECRET))return NextResponse.json({code:'unauthorized'},{status:401,headers});
 if(process.env.VERCEL_ENV!=='production')return NextResponse.json({processed:0},{headers});
 try{const started=Date.now(),signal=AbortSignal.timeout(45_000);let processed=0,failed=0;while(processed<40&&Date.now()-started<30_000){const results=await Promise.all(Array.from({length:4},()=>syncWebsite(null,signal)));const n=results.filter(r=>r.processed).length;processed+=n;failed+=results.filter(r=>!r.ok).length;if(n<4)break;}return NextResponse.json({processed,failed},{headers});}catch{return NextResponse.json({code:'unavailable'},{status:503,headers});}
}
export function HEAD(){return new NextResponse(null,{status:405,headers:{...headers,Allow:'GET'}});}
