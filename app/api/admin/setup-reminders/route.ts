import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { rateLimit } from "@/lib/rateLimit";
import { currentReminder, previewSetupReminders, reminderSettings } from "@/lib/setup-reminder-server";
import { parseReminderSettings, setupReminderSchedulerEnabled } from "@/lib/setup-reminder-policy";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store"};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
async function guard(request:NextRequest,mutation=false) {
  const admin=await requireAdmin();
  if(admin instanceof NextResponse){for(const [key,value] of Object.entries(headers))admin.headers.set(key,value);return admin;}
  if(mutation && !trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get("origin"),referer:request.headers.get("referer"),development:process.env.NODE_ENV==="development",deploymentHost:process.env.VERCEL_URL}))return json({code:"origin"},403);
  return admin;
}
export async function GET(request:NextRequest){
 try{
  const admin=await guard(request);if(admin instanceof NextResponse)return admin;
  const page=Number(request.nextUrl.searchParams.get("page")??1),view=request.nextUrl.searchParams.get("view")??"preview";
  if(!Number.isSafeInteger(page)||page<1||page>10000||!["preview","history"].includes(view))return json({code:"invalid"},400);
  if(view==="preview")return json(await previewSetupReminders(page));
  const [settings,result]=await Promise.all([reminderSettings(),db.from("setup_reminder_deliveries").select("id,user_id,stage,status,sent_at,updated_at,error_code",{count:"exact"}).order("updated_at",{ascending:false}).order("id").range((page-1)*20,page*20-1)]);
  if(result.error)throw new Error("unavailable");
  const ids=[...new Set((result.data??[]).map(row=>row.user_id))];
  const users=ids.length ? (await (await clerkClient()).users.getUserList({userId:ids,limit:100})).data : [];
  const names=new Map(users.map(user=>[user.id,[user.firstName,user.lastName].filter(Boolean).join(" ")]));
  return json({settings,items:(result.data??[]).map(row=>({...row,name:names.get(row.user_id)??""})),total:result.count??0,page,pageSize:20,schedulerEnabled:setupReminderSchedulerEnabled()});
 }catch{return json({code:"unavailable"},503);}
}
export async function PUT(request:NextRequest){
 try{
  const admin=await guard(request,true);if(admin instanceof NextResponse)return admin;
  const limited=await rateLimit(`setup-reminder-settings:${admin.userId}`,20,60);if(!limited.allowed)return json({code:"rate_limited"},429);
  const settings=parseReminderSettings(await request.json().catch(()=>null));if(!settings)return json({code:"invalid"},400);
  const result=await db.rpc("configure_setup_reminders",{p_revision:settings.revision,p_enabled:settings.enabled,p_first:settings.first_days,p_second:settings.second_days,p_templates:settings.templates,p_actor:admin.userId});
  if(result.error)throw new Error("unavailable");
  if(result.data?.status!=="saved")return json({code:"stale"},409);
  return json({settings:await reminderSettings()});
 }catch{return json({code:"unavailable"},503);}
}
export async function POST(request:NextRequest){
 try{
  const admin=await guard(request,true);if(admin instanceof NextResponse)return admin;
  const body=await request.json().catch(()=>null);
  if(body?.action!=="enroll"||typeof body.userId!=="string"||!/^user_[a-zA-Z0-9]{1,100}$/.test(body.userId)||!Number.isSafeInteger(body.revision))return json({code:"invalid"},400);
  const limited=await rateLimit(`setup-reminder-enroll:${admin.userId}`,30,60);if(!limited.allowed)return json({code:"rate_limited"},429);
  const user=await (await clerkClient()).users.getUser(body.userId),state=await currentReminder(user);
  if(!state.eligible)return json({code:"stale"},409);
  const result=await db.rpc("observe_setup_reminder",{p_user:user.id,p_registered:new Date(user.createdAt).toISOString(),p_eligible:true,p_actor:admin.userId,p_revision:body.revision});
  if(result.error)throw new Error("unavailable");
  return result.data===true ? json({ok:true}) : json({code:"stale"},409);
 }catch{return json({code:"unavailable"},503);}
}
