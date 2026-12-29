import { timingSafeEqual } from "node:crypto";
import { parseProposal } from "@/lib/external-jobs";
import {nrwId,openData} from "@/lib/job-desk-nrw";
import { deskPath, get,readText, jobId, licenseCurrent, signature, site, verifyAd } from "@/lib/job-desk-source";

type Store = {
  managed: (nrw:boolean) => Promise<string[]>;
  sync: (id:string, data:ReturnType<typeof parseProposal>, until:string) => Promise<string>;
};
const headers={"Cache-Control":"private, no-store"};
const fail=(status:number)=>new Response(null,{status,headers});

export async function publishRequest(req:Request, store:Store, env:Record<string,string|undefined>, load=get, now=new Date()) {
  const h=req.headers, id=h.get("x-job-id")??"", digest=h.get("x-job-check")??"";
  const nrw=id.startsWith("nrw:");
  const list=id==="managed" || id==="nrw:managed";
  const key=env.JOB_DESK_SIGNING_KEY, until=nrw ? env.JOB_DESK_NRW_UNTIL : env.JOB_DESK_SE_UNTIL;
  if (env.EXTERNAL_JOB_NOTICES_ENABLED!=="1" || env.JOB_DESK_PUBLISH!=="se-jobsearch-v1"
    || !until || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(until) || !(Date.parse(until)>now.getTime())
    || !key || !/^[a-f0-9]{64}$/.test(key)) return fail(503);
  const stamp=h.get("x-job-time")??"", mac=h.get("x-job-signature")??"";
  const url=new URL(req.url);
  if (req.method!=="POST" || url.pathname!==deskPath || url.search || (env.VERCEL==="1" && env.VERCEL_ENV!=="production") || h.get("origin")!==site || h.has("cookie")
    || h.has("authorization") || h.has("sec-fetch-site") || (h.has("content-length") && h.get("content-length")!=="0")
    || !/^\d{13}$/.test(stamp) || Math.abs(Number(stamp)-now.getTime())>90_000
    || !(list ? digest==="list" : (nrw ? nrwId : jobId).test(id) && (digest==="closed" || /^[a-f0-9]{64}$/.test(digest)))
    || !/^[a-f0-9]{64}$/.test(mac) || !timingSafeEqual(Buffer.from(mac),Buffer.from(signature(key,stamp,id,digest)))) return fail(403);
  try {
    if (req.body && !(await req.body.getReader().read()).done) return fail(400);
    if (list) return Response.json({ids:await store.managed(nrw)},{headers});
    const provider=openData(load,readText);
    if (!await (nrw ? provider.licensed() : licenseCurrent(load))) return fail(503);
    const checked=await (nrw ? provider.verify(id,now) : verifyAd(id,load,now));
    if ((checked?.digest??"closed")!==digest) return fail(409);
    const proposal=checked ? parseProposal(checked.proposal,now) : null;
    if (checked && !proposal) return fail(422);
    return Response.json({id,status:await store.sync(id,proposal,until)},{headers});
  } catch { return fail(503); }
}
