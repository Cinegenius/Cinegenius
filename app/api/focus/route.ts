import { verifyFocusReferences } from "@/lib/focus-reference-server";
import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { readRequestBody } from "@/lib/bounded-request";
import { db } from "@/lib/db";
import { focusQueue, focusSources, privateFocusEntry } from "@/lib/focus-server";
import { parseFocusCommand } from "@/lib/focus-server-validation";
import { verifyFocusUploads } from "@/lib/focus-upload-server";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";

const privateHeaders = {
  "Cache-Control":"private, no-store, max-age=0",
  "CDN-Cache-Control":"no-store",
  "Vercel-CDN-Cache-Control":"no-store",
};
const response = (data:unknown,status=200) => NextResponse.json(data,{status,headers:privateHeaders});
const failure = (code:string,status:number) => response({code},status);

async function authorize(editor:boolean) {
  // requireAdmin also validates the current Clerk session's separate admin-password cookie.
  const auth=await (editor ? requireAdmin() : requireAuth());
  if (auth instanceof NextResponse) {
    for (const [name,value] of Object.entries(privateHeaders)) auth.headers.set(name,value);
  }
  return auth;
}

export async function GET(request: Request) {
  try {
    const scope=new URL(request.url).searchParams.get("scope");
    if (scope!=="mine" && scope!=="sources" && scope!=="admin") return failure("invalid",422);
    const account=await authorize(scope==="admin");
    if (account instanceof NextResponse) return account;
    if (request.headers.get("X-Focus-Account")!==account.userId) return failure("forbidden",403);
    if (scope==="sources") {
      const sources=await focusSources(account.userId);
      return sources ? response({sources}) : failure("profile_required",422);
    }
    return response({entries:await focusQueue(account.userId,scope==="admin")});
  } catch { return failure("unavailable",503); }
}

export async function POST(request: Request) {
  try {
    const scope=new URL(request.url).searchParams.get("scope")??"mine";
    if (scope!=="mine" && scope!=="admin") return failure("invalid",422);
    if (!trustedMutationOrigin({
      requestUrl:request.url, origin:request.headers.get("origin"), referer:request.headers.get("referer"),
      development:process.env.NODE_ENV==="development", deploymentHost:process.env.VERCEL_URL,
    })) return failure("forbidden",403);
    const editor=scope==="admin";
    const account=await authorize(editor);
    if (account instanceof NextResponse) return account;
    if (request.headers.has("X-Focus-Account") && request.headers.get("X-Focus-Account")!==account.userId)
      return failure("forbidden",403);
    const raw=await readRequestBody(request).catch(()=>null);
    const command=parseFocusCommand(raw,account.userId,editor);
    if (!command) return failure("invalid",422);
    const creating=command.status==="new";
    if (!(await rateLimit("focus:"+(creating?"submit:":"review:")+account.userId,creating?10:60,60)).allowed)
      return failure("rate_limited",429);
    if (creating && command.content && !await verifyFocusUploads(account.userId,command.content))
      return failure("source_unavailable",422);
    if (command.content?.references && !await verifyFocusReferences(command.content.references,account.userId,command.id))
      return failure("source_unavailable",422);
    // The transaction checks ownership again and atomically compares the expected version,
    // validates the transition, records consent/audit and changes visibility.
    const {data,error}=await db.rpc("apply_focus_command",{
      p_actor:account.userId,p_editor:editor,p_command:command,
    });
    if (error?.code==="PT403") return failure("forbidden",403);
    if (error?.code==="PT409") return failure("conflict",409);
    if (error?.code==="PT422" || error?.code==="23514") {
      const code=error.message==="source_unavailable" || error.message==="profile_required" ? error.message : "invalid";
      return failure(code,422);
    }
    if (error || !data) return failure("unavailable",503);
    return response({entry:privateFocusEntry(data,editor)},creating?201:200);
  } catch { return failure("unavailable",503); }
}
