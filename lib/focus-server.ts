import "server-only";
import { getCurrentUser, isAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FocusEntry, FocusPublic, FocusSources } from "@/lib/focus";
import {
  canonicalFocusImage, FOCUS_ID, focusByline, publicFocusProjection, publicFocusVideo,
} from "@/lib/focus-server-validation";
import { profileReels } from "@/lib/profile-reels";
import { readProjectPhase } from "@/lib/project-phase";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";

type DeskRow = {
  id: string; revision: number; status: FocusEntry["status"]; author: string; slug: string;
  content: FocusEntry["content"]; messages: FocusEntry["messages"]; highlight: boolean;
  approved_at: string | null; updated_at: string; scheduled_at: string | null; project_id: string | null;
};

export function privateFocusEntry(row: DeskRow, editor: boolean): FocusEntry {
  const content = {...row.content};
  // Keep the editorial record, but do not send media references after access ends.
  if (editor && (row.status === "archive" || row.status === "no")) {
    delete content.image;
    delete content.photos;
    delete content.clip;
    delete content.screenplay;
    delete content.screenplayAudience;
    delete content.vimeo;
  }
  return {
    id:row.id, revision:row.revision, status:row.status, ...focusByline(row), content,
    highlight:row.highlight, updatedAt:row.updated_at, messages:row.messages,
    approvedAt:row.approved_at ?? undefined, scheduledAt:row.scheduled_at ?? undefined, projectId:row.project_id ?? undefined,
  };
}

export async function focusSources(actor: string): Promise<FocusSources|null> {
  const [account,projects,images,visible] = await Promise.all([
    db.from("profiles").select("display_name,slug,video_links,showreel_url,reel_url").eq("user_id",actor).maybeSingle(),
    // Same public phase fields as project-series-server. projects.status tracks publication.
    db.from("projects").select("id,title,description,phase:metadata->project_details->>status,legacy_phase:metadata->>status")
      .eq("created_by",actor).order("created_at",{ascending:false}),
    db.rpc("focus_source_images",{p_owner:actor}),
    visibleLinkedProfileIds([actor],null),
  ]);
  if (account.error || projects.error || images.error) throw Error("Focus sources unavailable");
  if (!account.data?.display_name?.trim()) return null;
  const photos:string[] = [];
  const posters = new Map<string,string>();
  for (const row of images.data??[]) {
    if (!canonicalFocusImage(row.url)) continue;
    if (row.project_id) posters.set(row.project_id,row.url);
    else photos.push(row.url);
  }
  const videos = visible.has(actor)
    ? profileReels(account.data).map(video => publicFocusVideo(video.href)).filter((value):value is string => !!value)
    : [];
  return {
    ...focusByline({author:account.data.display_name,slug:account.data.slug??""}), images:photos, videos,
    projects:(projects.data??[]).map(row => ({
      id:row.id, title:row.title, body:row.description??undefined, phase:readProjectPhase(row.phase??row.legacy_phase)??undefined,
      image:posters.get(row.id),
    })),
  };
}

// Caller state, publication time and source rights must be live on every read.
// PostgREST caps single responses. Page through both queues in deterministic order.
async function readFocus(viewer: string|null, id: string|null, highlightsOnly = false): Promise<FocusPublic[]> {
  const results: FocusPublic[] = [];
  for (let offset=0; ; offset+=100) {
    const {data,error} = await db.rpc("focus_publications",{p_viewer:viewer,p_id:id,p_highlights:highlightsOnly}).range(offset,offset+99);
    if (error || !Array.isArray(data)) throw Error("Focus publications unavailable");
    for (const row of data) {
      const entry=publicFocusProjection(row);
      if (entry && (!id || entry.id===id)) results.push(entry);
    }
    if (id || data.length<100) return results;
  }
}

export async function listPublicFocus(highlightsOnly = false): Promise<FocusPublic[]> {
  return readFocus((await getCurrentUser())?.userId??null,null,highlightsOnly);
}

export async function getPublicFocus(id: string): Promise<FocusPublic|null> {
  if (!FOCUS_ID.test(id)) return null;
  return (await readFocus((await getCurrentUser())?.userId??null,id))[0]??null;
}

export async function canReadFocusUpload(ownerId: string, reference: string, viewerId: string|null): Promise<boolean> {
  if (!ownerId || !reference.startsWith("/api/media/focus/"+ownerId+"/")) return false;
  const visible = async (editor:boolean) => {
    const {data,error}=await db.rpc("focus_media_visible",{
      p_owner:ownerId,p_url:reference,p_viewer:viewerId,p_editor:editor,
    });
    if (error) throw Error("Focus media permissions unavailable");
    return data===true;
  };
  if (await visible(false)) return true;
  if (!viewerId || (await getCurrentUser())?.userId!==viewerId || !await isAdminSession()) return false;
  return visible(true);
}

export async function focusQueue(actor: string, editor: boolean): Promise<FocusEntry[]> {
  const entries:FocusEntry[]=[];
  for (let offset=0; ; offset+=100) {
    const {data,error}=await db.rpc("focus_queue",{p_actor:actor,p_editor:editor,p_id:null}).range(offset,offset+99);
    if (error || !Array.isArray(data)) throw Error("Focus queue unavailable");
    entries.push(...data.map((row: DeskRow) => privateFocusEntry(row, editor)));
    if (data.length<100) return entries;
  }
}
