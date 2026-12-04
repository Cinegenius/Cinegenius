import {NextRequest,NextResponse} from 'next/server';
import {loadMessages} from '@/lib/i18n/messages';
import {resolveLocale} from '@/lib/i18n/locales';
/** The maintenance switch is deployment configuration outside the restored DB.
 * No request header, cookie or query can enable/bypass it. The replay tool only
 * checks this switch; it never disables it or publishes a ready state. */
export async function restoreMaintenanceResponse(request:NextRequest){
 if(process.env.APP_RESTORE_MAINTENANCE!=='true')return null;
 const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','Retry-After':'60','X-CineGenius-Restore-Maintenance':'v1','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff'};
 const locale=resolveLocale(request.cookies.get('cg_locale')?.value,request.headers.get('accept-language')??'',request.headers.get('x-vercel-ip-country')??'');
 const messages=await loadMessages(locale),copy=String((messages.System as Record<string,string>).requestFailed??'CineGenius');
 if(request.nextUrl.pathname.startsWith('/api/')||request.nextUrl.pathname==='/_next/image')return NextResponse.json({code:'restore_maintenance',error:copy},{status:503,headers});
 const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 return new NextResponse(request.method==='HEAD'?null:'<!doctype html><html lang="'+escape(locale)+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CineGenius</title><body style="margin:0;background:#101827;color:#f3f4f6;font:16px system-ui;min-height:100vh;display:grid;place-items:center"><main style="padding:24px;max-width:32rem"><h1 style="color:#c5f429">CineGenius</h1><p>'+escape(copy)+'</p></main></body></html>',{status:503,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
}
