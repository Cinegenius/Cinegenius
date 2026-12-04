import {createHmac} from 'node:crypto';
import {NextResponse} from 'next/server';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {APP_PLATFORMS,appUuid} from '@/lib/app-catalog';
import {APP_PRIVATE_HEADERS} from '@/lib/app-catalog-server';
export async function POST(request:Request){
 const done=(status=204)=>new NextResponse(null,{status,headers:APP_PRIVATE_HEADERS});
 if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get('origin'),referer:request.headers.get('referer'),development:process.env.NODE_ENV==='development',deploymentHost:process.env.VERCEL_URL}))return done(403);
 if(Number(request.headers.get('content-length'))>1000)return done(400);
 try{const text=await request.text();if(text.length>1000)return done(400);const b=JSON.parse(text);if(!b||b.consent!==true||!appUuid(b.id)||!['view','click'].includes(b.event)||typeof b.platform!=='string'||b.event==='view'&&b.platform!==''||b.event==='click'&&!APP_PLATFORMS.includes(b.platform))return done(400);
  const key=process.env.CLERK_SECRET_KEY;if(!key)return done(503);
  const ip=(request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
  // Rotating quota identifier only. App statistics contain no IP/account/session ID.
  const digest=createHmac('sha256',key).update(`apps-metrics:${new Date().toISOString().slice(0,10)}:${ip}`).digest('hex');
  if(!(await rateLimit(`apps-metrics:${digest}`,40,60)).allowed)return done(429);
  const {error}=await db.rpc('app_catalog_metric',{p_id:b.id,p_event:b.event,p_platform:b.platform});return done(error?503:204);
 }catch{return done(400);}
}
