import { NextResponse } from "next/server";
import { resolveFocusTargets } from "@/lib/focus-targets-server";
import { isFocusInternalKind, isFocusTargetId } from "@/lib/focus-references";
import { isInternalDestination, privateHeaders, referenceResponse as reply, referenceUser } from "@/lib/focus-reference-server";

export async function GET(request:Request) {
  try {
    const actor=await referenceUser(request,"open");
    if (actor instanceof NextResponse) return actor;
    const params=new URL(request.url).searchParams;
    const kind=params.get("kind"), id=params.get("id");
    if (!isFocusInternalKind(kind) || !isFocusTargetId(kind,id)) return reply({code:"invalid"},422);
    const [target]=await resolveFocusTargets([{kind,id}],actor.userId);
    if (!target || target.kind!==kind || target.id!==id || !isInternalDestination(target.href))
      return reply({code:"unavailable"},404);
    return new NextResponse(null,{status:303,headers:{...privateHeaders,Location:target.href,"Referrer-Policy":"no-referrer"}});
  } catch {return reply({code:"unavailable"},503);}
}
