import { NextResponse } from "next/server";
import { getCurrentUser, requireAdmin, requireAuth } from "@/lib/auth";
import { GenieError, readBoundedJson } from "@/lib/bounded-request";
import { db } from "@/lib/db";
import { parseBlogCommand, parseBlogQuery } from "@/lib/focus-blog-validation";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";

const headers = { "Cache-Control":"private, no-store, max-age=0", "CDN-Cache-Control":"no-store", "Vercel-CDN-Cache-Control":"no-store" };
const respond = (data:unknown, status=200) => NextResponse.json(data,{status,headers});
const fail = (code:string,status:number) => respond({code},status);
const unavailable = () => fail("unavailable",503);

async function actor(request:Request, scope:string) {
  const auth = scope === "thread" ? await getCurrentUser() : scope === "admin" ? await requireAdmin() : await requireAuth();
  if (auth instanceof NextResponse) {
    for (const [name,value] of Object.entries(headers)) auth.headers.set(name,value);
    return auth;
  }
  const viewer = auth?.userId ?? null;
  if (request.headers.get("X-Focus-Account") !== (viewer ?? "guest")) return fail("forbidden",403);
  return viewer;
}

export async function GET(request:Request) {
  try {
    const args = parseBlogQuery(new URL(request.url).searchParams);
    if (!args) return fail("invalid",422);
    const viewer = await actor(request,args.p_scope);
    if (viewer instanceof NextResponse) return viewer;
    if (args.p_scope !== "thread" && !viewer) return fail("forbidden",403);
    const {data,error} = await db.rpc("focus_blog",{...args,p_viewer:viewer});
    if (error?.code === "PT403") return fail("unavailable",404);
    if (error || !Array.isArray(data?.entries)) return unavailable();
    return respond(data);
  } catch { return unavailable(); }
}

export async function POST(request:Request) {
  try {
    const scope = new URL(request.url).searchParams.get("scope") ?? "mine";
    if (scope !== "admin" && scope !== "mine") return fail("invalid",422);
    if (!trustedMutationOrigin({ requestUrl:request.url,origin:request.headers.get("origin"),referer:request.headers.get("referer"),
      development:process.env.NODE_ENV==="development",deploymentHost:process.env.VERCEL_URL })) return fail("forbidden",403);
    const account = await actor(request,scope);
    if (account instanceof NextResponse) return account;
    if (!account) return fail("forbidden",403);
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return fail("invalid",415);
    const admin = scope === "admin";
    const body = await readBoundedJson(request,250_000,new GenieError("invalid_request",413)).catch(()=>null);
    const command = parseBlogCommand(body,admin);
    if (!command) return fail("invalid",422);
    const submit = command.action === "submit";
    if (!(await rateLimit("focus:blog:"+(submit ? "submit:" : "manage:")+account,submit ? 10 : 60,60)).allowed)
      return fail("rate_limited",429);
    const {data,error} = await db.rpc("apply_focus_blog",{p_actor:account,p_editor:admin,p_command:command});
    if (error?.code === "PT403") return fail("forbidden",403);
    if (error?.code === "PT409") return fail("conflict",409);
    if (error?.code === "PT422" || error?.code === "23514") return fail("invalid",422);
    if (error || !data?.id) return unavailable();
    return respond({id:data.id},submit ? 201 : 200);
  } catch { return unavailable(); }
}
