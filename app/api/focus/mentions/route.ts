import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readRequestBody } from "@/lib/bounded-request";
import { referenceUser, referenceResponse as reply } from "@/lib/focus-reference-server";
import { FOCUS_ID } from "@/lib/focus-server-validation";

export async function GET(request:Request) {
  try {
    const actor=await referenceUser(request,"mentions");
    if (actor instanceof NextResponse) return actor;
    const mentions=[];
    for (let offset=0; ; offset+=100) {
      const {data,error}=await db.rpc("focus_profile_mentions",{p_actor:actor.userId}).range(offset,offset+99);
      if (error || !Array.isArray(data)) return reply({code:"unavailable"},503);
      for (const {id,title,author,role,revision,decision} of data) {
        mentions.push({id,title,author,role,revision,decision});
      }
      if (data.length<100) break;
    }
    return reply({mentions});
  } catch {return reply({code:"unavailable"},503);}
}

export async function POST(request:Request) {
  try {
    const actor=await referenceUser(request,"change");
    if (actor instanceof NextResponse) return actor;
    const body=await readRequestBody(request).catch(()=>null);
    if (!body || typeof body!=="object" || !("id" in body) || !("revision" in body) || !("accept" in body)
      || Object.keys(body).length!==3 || typeof body.id!=="string" || !FOCUS_ID.test(body.id)
      || typeof body.revision!=="number" || !Number.isSafeInteger(body.revision) || body.revision<1
      || body.revision>2147483646 || typeof body.accept!=="boolean") return reply({code:"invalid"},422);
    const {data,error}=await db.rpc("decide_focus_mention",{
      p_actor:actor.userId,p_id:body.id,p_revision:body.revision,p_accept:body.accept,
    });
    if (error?.code==="PT403") return reply({code:"forbidden"},403);
    if (error?.code==="PT409") return reply({code:"conflict"},409);
    if (error?.code==="PT422") return reply({code:"invalid"},422);
    if (error || data!==true) return reply({code:"unavailable"},503);
    return reply({ok:true});
  } catch {return reply({code:"unavailable"},503);}
}
