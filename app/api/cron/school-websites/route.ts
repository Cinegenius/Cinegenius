import {NextRequest,NextResponse} from 'next/server';
import {authorizedListingFreshnessCron} from '@/lib/listing-freshness-cron-auth';
import {syncWebsite} from '@/lib/website-sync/server';
import {syncCompanyWebsite} from '@/lib/website-sync/company';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:NextRequest){
 if(!authorizedListingFreshnessCron(request.headers.get('authorization'),process.env.CRON_SECRET))return NextResponse.json({code:'unauthorized'},{status:401,headers});
 if(process.env.VERCEL_ENV!=='production')return NextResponse.json({processed:0},{headers});
 try{const started=Date.now(),signal=AbortSignal.timeout(45_000);let processed=0,failed=0,attempts=0;while(attempts<40&&Date.now()-started<30_000){const results=await Promise.all(Array.from({length:4},(_,i)=>i%2===0?syncWebsite(null,signal):syncCompanyWebsite(null,signal)));attempts+=4;const n=results.filter(r=>r.processed).length;processed+=n;failed+=results.filter(r=>!r.ok).length;if(n===0)break;}return NextResponse.json({processed,failed},{headers});}catch{return NextResponse.json({code:'unavailable'},{status:503,headers});}
}
export function HEAD(){return new NextResponse(null,{status:405,headers:{...headers,Allow:'GET'}});}
