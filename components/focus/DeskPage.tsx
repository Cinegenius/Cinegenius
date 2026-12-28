import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { FOCUS_KINDS } from "@/lib/focus";
import Desk from "./Desk";

export type DeskQuery = Record<string, string | string[] | undefined>;
const paths = { sources: "/spotlight/einreichen", mine: "/spotlight/meine-beitraege", admin: "/admin/spotlight" };

export default async function DeskPage({scope, query}: {scope: keyof typeof paths; query: DeskQuery}) {
  const {userId} = await auth();
  const kind = FOCUS_KINDS.find(item => query.kind === item);
  const project = typeof query.project === "string" && /^[a-f0-9-]{36}$/.test(query.project) ? query.project : undefined;
  const id = typeof query.id === "string" && /^[a-f0-9-]{36}$/.test(query.id) ? query.id : undefined;
  if (!userId) {
    const params = new URLSearchParams();
    if (kind) params.set("kind", kind);
    if (project) params.set("project", project);
    if (id) params.set("id", id);
    redirect("/sign-in?redirect_url=" + encodeURIComponent(paths[scope] + (params.size ? "?" + params : "")));
  }
  return <Desk key={[scope,userId,kind,project,id].join(":")} scope={scope} accountId={userId} kind={kind} project={project} id={id}/>;
}
