import "server-only";
import { canManageOrganization } from "@/lib/organization-access";
import { db } from "@/lib/db";
import { canEditListing } from "@/lib/listing-access";
import { hasCompanyCapability } from "@/lib/company-access";
import {canUseWorkspaceBrowser} from './workspace-browser-access';
import {validFormDraftKey} from './form-draft';

/** Recheck current edit rights before exposing a recovery copy of existing content. */
export async function canUseFormDraft(userId: string, key: string) {
  if(key.startsWith('fundus:')){
    if(!validFormDraftKey(key))return false;
    if(key.startsWith('fundus:new-'))return true;
    const current=await db.from('personal_fundus').select('owner_id').eq('listing_id',key.split(':')[1]).maybeSingle();
    if(current.error)throw new Error('draft_access_unavailable');
    return current.data?.owner_id===userId;
  }
  if(key.startsWith('company-catalog:')){
    if(!validFormDraftKey(key))return false;
    const [,company,id]=key.split(':');
    if(!await hasCompanyCapability(company,userId,'edit_offers'))return false;
    if(id==='new'||id==='photos')return true;
    const result=await db.from('company_equipment').select('company_id').eq('id',id).maybeSingle();
    if(result.error)throw new Error('draft_access_unavailable');
    return !result.data||result.data.company_id===company;
  }
  if(key.startsWith('location-photos:')){
    if(!validFormDraftKey(key))return false;
    const result=await db.rpc('location_photo_state',{p_id:key.split(':')[1],p_actor:userId});
    if(result.error)throw new Error('draft_access_unavailable');return Boolean(result.data&&!result.data.editor);
  }
  if (key.startsWith('organization:company-')) {
    return validFormDraftKey(key) && hasCompanyCapability(key.slice('organization:company-'.length), userId, 'edit_company');
  }
  if (key.startsWith('organization-entry:admin:') || key.startsWith('organization-entry:company:')) {
    if (!validFormDraftKey(key)) return false;
    const {canUsePublisherDraft} = await import('./publisher-draft-access');
    return canUsePublisherDraft(userId, key);
  }
  if(key.startsWith('browser-project-new:')||key.startsWith('browser-folder-new:')){
    if(!validFormDraftKey(key)||!canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)
      ||['WORK_TEAM_FILES_ENABLED','WORK_TEAM_WORKING_ENABLED','WORK_TEAM_DOCUMENTS_ENABLED'].some(name=>process.env[name]!=='true'))return false;
    const blocked=await db.rpc('workspace_team_file_actor_blocked',{actor:userId});
    if(blocked.error||typeof blocked.data!=='boolean')throw new Error('draft_access_unavailable');
    if(blocked.data)return false;
    const [kind,scope,target]=key.split(':');
    if(kind==='browser-project-new'){
      if(scope==='mine'||scope==='project')return target==='personal';
      const access=await db.rpc('workspace_team_draft_access',{p_actor:userId,p_kind:'workspace-team-settings',p_id:target});
      if(access.error)throw new Error('draft_access_unavailable');return access.data===true;
    }
    const access=await db.rpc('workspace_team_file_browser_collaboration_draft',{p_actor:userId,p_project:scope,p_folder:target==='root'?null:target});
    if(access.error)throw new Error('draft_access_unavailable');return access.data===true;
  }
  if (key.startsWith("workspace-team-files:") || key.startsWith("workspace-team-settings:")) {
    const id = key.slice(key.indexOf(":") + 1);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return false;
    const result = await db.rpc("workspace_team_draft_access", {p_actor:userId,p_kind:key.startsWith("workspace-team-settings:")?"workspace-team-settings":"workspace-team",p_id:id});
    if (result.error) throw new Error("draft_access_unavailable");
    return result.data === true;
  }
  if (key.startsWith("workspace-team:") || key.startsWith("workspace-channel:")) {
    const [kind, id] = key.split(":");
    if (kind === "workspace-team" && id === "new") return true;
    const result = await db.rpc("workspace_team_draft_access", {p_actor:userId,p_kind:kind,p_id:id});
    if (result.error) throw new Error("draft_access_unavailable");
    return result.data === true;
  }
  if (key.startsWith("booking:") || key.startsWith("inquiry:")) {
    const recipient = key.startsWith("booking:") ? key.split(":")[1] : key.split(":")[2];
    const result = await db.rpc("messaging_recipient_available", { p_sender: userId, p_recipient: recipient });
    if (result.error) throw new Error("draft_access_unavailable");
    return result.data === true;
  }
  if (key.startsWith("message:")) {
    const [, type, target] = key.split(":");
    if (type === "recipient") {
      const result = await db.rpc("messaging_recipient_available", { p_sender: userId, p_recipient: target });
      if (result.error) throw new Error("draft_access_unavailable");
      return result.data === true;
    }
    const [conversation, member] = await Promise.all([
      db.from("conversations").select("kind,receiver_id").eq("id", target).maybeSingle(),
      db.from("conversation_members").select("role").eq("conversation_id", target).eq("user_id", userId).is("left_at", null).maybeSingle(),
    ]);
    if (conversation.error || member.error) throw new Error("draft_access_unavailable");
    if (!conversation.data || !member.data) return false;
    if (type === "group") return conversation.data.kind === "group" && member.data.role === "admin";
    return conversation.data.kind !== "support" || conversation.data.receiver_id === userId;
  }
  const [kind, id] = key.split(":");
  if (kind === "project") {
    if (key === "project:new" || key === "project:quick") return true;
    if (!/^project:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key)) return false;
    const { data, error } = await db.from("projects").select("created_by").eq("id", id).maybeSingle();
    if (error) throw new Error("draft_access_unavailable");
    if (!data) return false;
    if (data.created_by === userId) return true;
    // requireAdmin checks both the global role and this session's personal unlock.
    // The form-drafts route still scopes the recovery copy to this actor alone.
    const { requireAdmin } = await import("@/lib/auth");
    const session = await requireAdmin();
    return "userId" in session && session.userId === userId;
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) return true;
  if (kind === "app-catalog") {
    const {data,error}=await db.from("app_catalog_entries").select("owner_user_id").eq("id",id).maybeSingle();
    if(error)throw new Error("draft_access_unavailable");
    return data?.owner_user_id===userId;
  }
  if (kind === "application") {
    const { data, error } = await db.from("listings").select("user_id,type,published").eq("id", id).maybeSingle();
    if (error) throw new Error("draft_access_unavailable");
    return !!data && data.type === "job" && data.published === true && data.user_id !== userId;
  }
  if (kind === "organization") return canManageOrganization(id, userId);
  if (kind === "organization-entry") {
    const { data, error } = await db.from("organization_entries").select("organization_id").eq("id", id).maybeSingle();
    if (error) throw new Error("draft_access_unavailable");
    return !!data && canManageOrganization(data.organization_id, userId);
  }
  if (kind === "company") return hasCompanyCapability(id, userId, "edit_company");
  if (kind === "listing" || kind === "location-private") {
    const { data, error } = await db.from("listings").select("user_id, company_id").eq("id", id).maybeSingle();
    if (error) throw new Error("draft_access_unavailable");
    return !!data && canEditListing(userId, data);
  }
  return false;
}
