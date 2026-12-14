import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";

/** Confirm the company/recipient pair before showing a company identity in a chat. */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const recipient = request.nextUrl.searchParams.get("recipient") ?? "";
  const headers = { "Cache-Control": "private, no-store" };
  if (!slug || slug.length > 200 || !/^[a-zA-Z0-9_-]{1,128}$/.test(recipient)) return NextResponse.json({ company: null }, { status: 400, headers });
  const { data, error } = await db.from("companies").select("id,name,slug")
    .eq("slug", slug).eq("owner_user_id", recipient).eq("published", true).maybeSingle();
  if (error) return NextResponse.json({ company: null }, { status: 503, headers });
  if (!data) return NextResponse.json({ company: null }, { status: 404, headers });
  const itemId=request.nextUrl.searchParams.get("equipment_id");
  let item=null;
  if(itemId){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(itemId))return NextResponse.json({company:null},{status:400,headers});
    const result=await db.from("company_equipment").select("id,name").eq("company_id",data.id).eq("id",itemId).eq("published",true).maybeSingle();
    if(result.error)return NextResponse.json({company:null},{status:503,headers});
    if(!result.data)return NextResponse.json({company:null},{status:404,headers});
    item={id:result.data.id,name:result.data.name,href:`/companies/${encodeURIComponent(data.slug)}/catalog/${encodeURIComponent(result.data.id)}`};
  }
  return NextResponse.json({ company: {name:data.name,slug:data.slug,...(item?{item}:{})} }, { headers });
}
