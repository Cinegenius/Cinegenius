import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { trustedMutationOrigin } from "@/lib/request-origin";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
export async function POST(request:NextRequest){
 if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get("origin"),referer:request.headers.get("referer"),development:process.env.NODE_ENV==="development",deploymentHost:process.env.VERCEL_URL}))return NextResponse.json({code:"origin"},{status:403,headers});
 const body=await request.json().catch(()=>null);
 if(typeof body?.token!=="string"||!/^[a-f0-9]{64}$/.test(body.token))return NextResponse.json({code:"invalid"},{status:400,headers});
 try{
  const {error}=await db.rpc("unsubscribe_setup_reminders",{p_token:body.token});
  if(error)throw new Error("unavailable");
  // Same response for old, unknown and already-used tokens; no account disclosure.
  return NextResponse.json({ok:true},{headers});
 }catch{return NextResponse.json({code:"unavailable"},{status:503,headers});}
}
