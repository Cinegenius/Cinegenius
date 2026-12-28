import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readRequestBody } from "@/lib/bounded-request";
import { searchFocusTargets, selfFocusTarget } from "@/lib/focus-targets-server";
import { referenceResponse as reply, referenceUser, verifyFocusReferences } from "@/lib/focus-reference-server";
import { isFocusInternalKind, parseFocusReferences, focusContentFits } from "@/lib/focus-references";
import { FOCUS_ID } from "@/lib/focus-server-validation";
import { privateFocusEntry } from "@/lib/focus-server";

export async function GET(request:Request) {
  try {
    const actor=await referenceUser(request,"lookup");
    if (actor instanceof NextResponse) return actor;
    const params=new URL(request.url).searchParams;
    const kind=params.get("kind"), query=params.get("q")?.trim();
    if (!isFocusInternalKind(kind)) return reply({code:"invalid"},422);
    if (kind==="profile" && params.get("self")==="1") {
      const item=await selfFocusTarget(actor.userId);
      return reply({targets:item?[item]:[]});
    }
    if (!query || query.length<2 || query.length>100 || /[\u0000-\u001f\u007f]/u.test(query))
      return reply({code:"invalid"},422);
    return reply({targets:await searchFocusTargets(kind,query,actor.userId)});
  } catch {return reply({code:"unavailable"},503);}
}

export async function POST(request:Request) {
  try {
    const actor=await referenceUser(request,"change");
    if (actor instanceof NextResponse) return actor;
    const body=await readRequestBody(request).catch(()=>null);
    if (!body || typeof body!=="object" || !("id" in body) || !("revision" in body) || !("references" in body)
        || Object.keys(body).length!==3 || typeof body.id!=="string" || !FOCUS_ID.test(body.id)
        || typeof body.revision!=="number" || !Number.isSafeInteger(body.revision) || body.revision<1 || body.revision>2147483646)
      return reply({code:"invalid"},422);
    const refs=parseFocusReferences(body.references);
    if (!refs || !focusContentFits(refs)) return reply({code:"invalid"},422);
    if (!await verifyFocusReferences(refs,actor.userId,body.id)) return reply({code:"source_unavailable"},422);
    const {data,error}=await db.rpc("change_focus_references",{
      p_actor:actor.userId,p_id:body.id,p_revision:body.revision,p_references:refs,
    });
    if (error?.code==="PT403") return reply({code:"forbidden"},403);
    if (error?.code==="PT409") return reply({code:"conflict"},409);
    if (error?.code==="PT422" || error?.code==="23514") return reply({code:"invalid"},422);
    if (error || typeof data!=="boolean") return reply({code:"unavailable"},503);
    const result=await db.rpc("focus_queue",{p_actor:actor.userId,p_editor:false,p_id:body.id});
    const row=result.data?.[0];
    if (result.error || !row || row.id!==body.id) return reply({code:"unavailable"},503);
    return reply({entry:privateFocusEntry(row,false)});
  } catch {return reply({code:"unavailable"},503);}
}
