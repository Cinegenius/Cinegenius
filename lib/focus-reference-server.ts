import "server-only";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { resolveFocusTargets } from "@/lib/focus-targets-server";
import { normalizeFocusExternal, type FocusReference, type FocusDestination } from "@/lib/focus-references";

export const privateHeaders = {
  "Cache-Control":"private, no-store, max-age=0",
  "CDN-Cache-Control":"no-store",
  "Vercel-CDN-Cache-Control":"no-store",
};
export function referenceResponse(data:unknown,status=200) {
  return NextResponse.json(data,{status,headers:privateHeaders});
}

export async function referenceUser(request:Request, scope:"change"|"lookup"|"open"|"mentions") {
  if (request.method==="POST" && !trustedMutationOrigin({
    requestUrl:request.url, origin:request.headers.get("origin"), referer:request.headers.get("referer"),
    development:process.env.NODE_ENV==="development", deploymentHost:process.env.VERCEL_URL,
  })) return referenceResponse({code:"forbidden"},403);
  const actor=await requireAuth();
  if (actor instanceof NextResponse) {
    for (const [key,value] of Object.entries(privateHeaders)) actor.headers.set(key,value);
    return actor;
  }
  if (scope!=="open" && request.headers.get("X-Focus-Account")!==actor.userId)
    return referenceResponse({code:"forbidden"},403);
  if (!(await rateLimit("focus:references:"+scope+":"+actor.userId, scope==="change"?30:90,60)).allowed)
    return referenceResponse({code:"rate_limited"},429);
  return actor;
}

export function isInternalDestination(href:string) {
  return /^\/[a-z]/.test(href) && !/[\\\s\u0000-\u001f\u007f]/u.test(href);
}

/** Resolve on every read. Never use a submitted caption as an internal link or reveal a stale target. */
export async function focusDestinations(refs: FocusReference[], viewer:string|null, storyId?:string) {
  const internals=refs.filter(ref=>ref.kind!=="external").filter(ref=>!(ref.kind==="spotlight" && ref.id===storyId));
  const targets=internals.length ? await resolveFocusTargets(internals,viewer) : [];
  const lookup=new Map(targets.map(target=>[target.kind+":"+target.id,target]));
  const destinations: FocusDestination[]=[];
  for (const ref of refs) {
    if (ref.kind==="external") {
      const href=normalizeFocusExternal(ref.url);
      if (href) destinations.push({kind:ref.kind,href,label:ref.label,role:ref.role});
      continue;
    }
    const target=lookup.get(ref.kind+":"+ref.id);
    if (!target || !isInternalDestination(target.href) || target.label!==ref.label) continue;
    destinations.push({kind:ref.kind,href:target.href,label:target.label,role:ref.role});
  }
  return destinations;
}
export async function verifyFocusReferences(refs:FocusReference[], actor:string, storyId?:string) {
  return (await focusDestinations(refs,actor,storyId)).length===refs.length;
}
