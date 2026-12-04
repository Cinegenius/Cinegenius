import {NextResponse} from 'next/server';
import {requireAuth} from '@/lib/auth';
import {requestErasure,erasureRPC,ErasureError} from '@/lib/account-erasure-server';
import {ERASURE_HEADERS,erasureSummary} from '@/lib/account-erasure';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=150;
async function caller(request:Request){const value=await requireAuth();if(value instanceof NextResponse)return value;if(request.headers.get('X-Account-Id')!==value.userId)return NextResponse.json({code:'accountChanged'},{status:403,headers:ERASURE_HEADERS});return value;}
const failure=(error:unknown)=>NextResponse.json({code:'unavailable'},{status:error instanceof ErasureError?error.status:503,headers:ERASURE_HEADERS});
/** Same existing account client envelope and read-only uncertain-ACK recovery. */
export async function GET(request:Request){
 try{const current=await caller(request);if(current instanceof NextResponse)return current;
 const value=await erasureRPC(current.userId,'read_own');if(value!==null&&!erasureSummary(value))throw new ErasureError();return NextResponse.json({accountId:current.userId,request:value},{headers:ERASURE_HEADERS});}catch(error){return failure(error);}
}
/** Acceptance is a durable request, not completion. Existing current-domain
 * cleanup runs before identity deletion, and unknown closure sends no promise. */
export async function DELETE(request:Request){
 try{const current=await caller(request);if(current instanceof NextResponse)return current;
 return NextResponse.json({accepted:true,accountId:current.userId,request:await requestErasure(current.userId)},{status:202,headers:ERASURE_HEADERS});}catch(error){return failure(error);}
}
