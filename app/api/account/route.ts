import {NextResponse} from 'next/server';
import {requireAuth} from '@/lib/auth';
import {requestErasure,erasureRPC,ErasureError,previewOwnedContent} from '@/lib/account-erasure-server';
import {ERASURE_HEADERS,erasureSummary} from '@/lib/account-erasure';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=150;
async function caller(request:Request){const value=await requireAuth();if(value instanceof NextResponse)return value;if(request.headers.get('X-Account-Id')!==value.userId)return NextResponse.json({code:'accountChanged'},{status:403,headers:ERASURE_HEADERS});return value;}
const failure=(error:unknown)=>NextResponse.json({code:'unavailable'},{status:error instanceof ErasureError?error.status:503,headers:ERASURE_HEADERS});
/** Same existing account client envelope and read-only uncertain-ACK recovery. */
export async function GET(request:Request){
 try{const current=await caller(request);if(current instanceof NextResponse)return current;
 const value=await erasureRPC(current.userId,'read_own');if(value!==null&&!erasureSummary(value))throw new ErasureError();
 const owned=value===null && request.headers.get('X-Owned-Preview')==='1'
   ? await previewOwnedContent(current.userId).catch(()=>null) : undefined;
 return NextResponse.json({accountId:current.userId,request:value,owned},{headers:ERASURE_HEADERS});}catch(error){return failure(error);}
}
/** Acceptance is a durable request, not completion. Existing current-domain
 * cleanup runs before identity deletion, and unknown closure sends no promise. */
export async function DELETE(request:Request){
 try{const current=await caller(request);if(current instanceof NextResponse)return current;
 const version=request.headers.get('X-Erase-Owned')??undefined;
 const receipt=await requestErasure(current.userId,'member',version);
 if(version){
   const {revalidatePath,revalidateTag}=await import('next/cache');
   revalidatePath('/', 'layout');
   revalidateTag('listings',{expire:0});
 }
 return NextResponse.json({accepted:true,accountId:current.userId,request:receipt},{status:202,headers:ERASURE_HEADERS});}catch(error){return failure(error);}
}
