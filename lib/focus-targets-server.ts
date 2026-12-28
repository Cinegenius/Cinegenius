import "server-only";
import { db } from "@/lib/db";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { focusProfileId } from "@/lib/focus-profile-id";
import { publicFocusProjection } from "@/lib/focus-server-validation";
import { isFocusInternalKind, isFocusTargetId, MAX_FOCUS_REFERENCES, type FocusInternalKind, type FocusTarget } from "@/lib/focus-references";
import { listingDetailPath } from "@/lib/listing-routes";
import { fundusKind } from "@/lib/fundus";
import { parseSchool } from "@/lib/schools";
import { selectedNewsLocale } from "@/lib/news-language-server";
import { newsEditionColumns, newsTitleFilter, publicNewsCopy } from "@/lib/public-news-editions";
import { browseApps } from "@/lib/app-catalog-server";

type Selection = { query: string } | { ids: string[] };
type Reference = Pick<FocusTarget, "kind" | "id">;
type Candidate = { target: FocusTarget; owners: string[] };
type Profile = { user_id: string; slug: string; display_name: string };
type Company = { id: string; name: string; slug: string; owner_user_id: string };
type Listing = { id: string; title: string; type: string; company_id: string | null; user_id: string };
type Publisher = { name: string; slug: string; owner_user_id: string };
type News = { id: string; slug: string; title: string; entry_type: string; organization: Publisher };

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const validId = (kind: FocusInternalKind,id: string) => isFocusTargetId(kind,id) && (kind==="profile" || uuid.test(id));
const publicSlug = (slug: string) => typeof slug === "string" && /^[\p{L}\p{N}_-]{1,256}$/u.test(slug);
const profileFields = "user_id,slug,display_name";
const companyFields = "id,name,slug,owner_user_id";

// Keep search and publication on the same projection. Never serialize source rows,
// private account identifiers or a URL supplied by the author for an internal link.
function candidate(kind: FocusInternalKind, id: string, label: string, href: string, hint?: string, ...owners: string[]): Candidate[] {
  if (!label?.trim() || !validId(kind,id)) return [];
  const clean = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, " ").trim().slice(0, 180).replace(/[\ud800-\udbff]$/, "").trimEnd();
  const title = clean(label);
  if (!title) return [];
  return [{target: {kind, id, label: title, href: encodeURI(href), ...(hint && {hint:clean(hint)})}, owners: owners.filter(Boolean)}];
}

async function rows<T>(read: PromiseLike<{data: unknown; error: unknown}>): Promise<T[]> {
  const result = await read;
  if (result.error || !Array.isArray(result.data)) throw Error("Spotlight targets unavailable");
  return result.data;
}

// Publication, Ghost and personal inventory are checked independently of viewer
// privileges. Even the author must not see private or friends-only sources here.
async function people(list: Profile[]) {
  const visible = await visibleLinkedProfileIds(list.map(row => row.user_id), null);
  return list.filter(p => visible.has(p.user_id) && p.display_name?.trim() && !p.display_name.includes("@") && p.display_name.trim() !== p.user_id &&
    p.slug && /^[a-zA-Z0-9_-]{1,128}$/.test(p.slug) && p.slug !== p.user_id);
}

function profileLink(p: Profile) {
  return candidate("profile", focusProfileId(p.slug, p.user_id), p.display_name, "/profile/" + p.slug, p.slug, p.user_id);
}

export async function selfFocusTarget(viewer: string): Promise<FocusTarget | null> {
  if (!viewer) return null;
  const list = await rows<Profile>(db.from("profiles").select(profileFields).eq("user_id",viewer).limit(1));
  const [own] = await people(list);
  return own?.user_id === viewer ? profileLink(own)[0]?.target ?? null : null;
}

async function companies(ids: string[]) {
  if (!ids.length) return new Map<string,Company>();
  const list = await rows<Company>(db.from("companies").select(companyFields).eq("published",true).in("id", [...new Set(ids)]));
  return new Map(list.map(c => [c.id,c]));
}

async function listings(kind: "prop" | "location" | "job" | "animal", selection: Selection) {
  const types = kind === "prop" ? ["prop","vehicle"] : [kind];
  const query = db.from("privacy_visible_listings").select("id,type,title,company_id,user_id")
    .eq("published",true).in("type",types);
  const list = await rows<Listing>(filter(query, selection, "title").order("id").limit(48));
  const firms = await companies(list.flatMap(row => row.company_id ? [row.company_id] : []));
  return list.flatMap(row => {
    const company = row.company_id ? firms.get(row.company_id) : null;
    const href = listingDetailPath(row.type,row.id);
    if (!href || !types.includes(row.type) || (row.company_id && !company)) return [];
    return candidate(kind,row.id,row.title,href,company?.name,row.user_id,company?.owner_user_id ?? "");
  });
}

async function stock(selection: Selection) {
  const query = db.from("profile_fundus_items").select("id,title,category,user_id,mode:marketplace->>mode");
  const items = await rows<{id:string; title:string; category:string; user_id:string; mode:string}>(
    filter(query, selection, "title").order("id").limit(48));
  if (!items.length) return [];
  const owners = await rows<Profile>(db.from("profiles").select(profileFields).in("user_id",[...new Set(items.map(item=>item.user_id))]));
  const profiles = new Map((await people(owners)).map(p => [p.user_id,p]));
  return items.flatMap(item => {
    const p = profiles.get(item.user_id);
    if (!p || item.mode === "service" || !fundusKind(item.category)) return [];
    return candidate("fundus",item.id,item.title,"/profile/"+p.slug+"#fundus-"+item.id,p.display_name,p.user_id);
  });
}

async function apps(selection: Selection) {
  // The public catalog RPC excludes disabled publishers as well as pending apps.
  const apps = "query" in selection ? (await browseApps({q:selection.query, limit:24})).rows : [];
  if ("ids" in selection) {
    for (let offset=0; offset<selection.ids.length; offset+=4) {
      const batch = await Promise.all(selection.ids.slice(offset,offset+4).map(id=>browseApps({id})));
      apps.push(...batch.flatMap(result=>result.rows));
    }
  }
  if (!apps.length) return [];
  const list = await rows<{id:string; owner_user_id:string}>(db.from("app_catalog_entries").select("id,owner_user_id")
    .eq("status","approved").in("id",apps.map(item=>item.id)));
  const owners = new Map(list.map(item=>[item.id,item.owner_user_id]));
  return apps.flatMap(item => {
    const owner = owners.get(item.id);
    return owner ? candidate("app",item.id,item.content.name,"/apps/"+item.id,item.content.publisher,owner) : [];
  });
}

function filter<T extends {in(column:string, values:readonly string[]):T; ilike(column:string, pattern:string):T}>(
  query:T, selection:Selection, name:string,
) {
  return "ids" in selection ? query.in("id",selection.ids) : query.ilike(name,"%"+selection.query.replace(/[\\%_]/g,"\\$&")+"%");
}

async function read(kind: FocusInternalKind, selection: Selection, viewer: string | null): Promise<Candidate[]> {
  switch (kind) {
    case "profile": {
      const query = db.from("profiles").select(profileFields);
      const result = "ids" in selection ? query.in("slug",selection.ids.map(id => id.split(".")[0]))
        : filter(query,selection,"display_name");
      const list = await people(await rows<Profile>(result.order("slug").limit(48)));
      return list.flatMap(profileLink);
    }
    case "company": {
      const query = db.from("companies").select(companyFields).eq("published",true);
      const list = await rows<Company>(filter(query,selection,"name").order("id").limit(48));
      return list.flatMap(c => publicSlug(c.slug) ? candidate(kind,c.id,c.name,"/companies/"+c.slug,c.slug,c.owner_user_id) : []);
    }
    case "equipment": {
      const query = db.from("company_equipment").select("id,name,company_id").eq("published",true);
      const items = await rows<{id:string; name:string; company_id:string}>(filter(query,selection,"name").order("id").limit(48));
      const firms = await companies(items.map(item=>item.company_id));
      return items.flatMap(item => {
        const c = firms.get(item.company_id);
        return c && publicSlug(c.slug) ? candidate(kind,item.id,item.name,"/companies/"+c.slug+"/catalog/"+item.id,c.name,c.owner_user_id) : [];
      });
    }
    case "project": {
      // Published project records and private project drafts live in separate tables.
      const query = db.from("projects").select("id,title,year,created_by");
      const list = await rows<{id:string; title:string; year:number|null; created_by:string}>(filter(query,selection,"title").order("id").limit(48));
      return list.flatMap(p=>candidate(kind,p.id,p.title,"/projects/"+p.id,p.year?.toString(),p.created_by));
    }
    case "location": case "prop": case "job": case "animal": return listings(kind,selection);
    case "fundus": return stock(selection);
    case "app": return apps(selection);
    case "school": case "organization": {
      const query = db.from("organizations").select("id,name,slug,school_details,owner_user_id").eq("moderation_status","approved");
      if (kind === "school") query.not("school_details","is",null);
      const list = await rows<Publisher & {id:string;school_details:unknown}>(filter(query,selection,"name").order("id").limit(48));
      return list.flatMap(org => {
        if (!publicSlug(org.slug) || ((kind === "school" || org.school_details) && !parseSchool(org.school_details))) return [];
        return candidate(kind,org.id,org.name,(org.school_details ? "/schools/" : "/organizations/")+org.slug,org.slug,org.owner_user_id);
      });
    }
    case "news": {
      const locale = await selectedNewsLocale();
      const query = db.from("organization_entries")
        .select("id,slug,title,entry_type"+newsEditionColumns(locale,"title")+",organization:organizations!inner(name,slug,owner_user_id,moderation_status)")
        .in("moderation_status",["approved","ended"]).eq("organization.moderation_status","approved");
      const result = "ids" in selection ? query.in("id",selection.ids) : query.or(newsTitleFilter(selection.query,locale));
      const list = await rows<News>(result.order("id").limit(48));
      return list.flatMap(row => {
        const org = row.organization;
        if (!org || !publicSlug(org.slug) || !publicSlug(row.slug)) return [];
        // Approval compares the original title even when author and reviewer
        // use different languages. Only the optional search hint is localized.
        const local = publicNewsCopy(row,locale).title;
        const hint = "query" in selection && local !== row.title ? local : org.name;
        return candidate(kind,row.id,row.title,"/news/"+org.slug+"/"+row.slug,hint,org.owner_user_id);
      });
    }
    case "spotlight": {
      // Let the normal publication function enforce rights, release time and blocks.
      const query = db.rpc("focus_publications",{p_viewer:viewer,p_id:null,p_highlights:false});
      const list = await rows<unknown>(filter(query,selection,"content->>title").order("id").limit(48));
      return list.flatMap(row => {
        const item = publicFocusProjection(row);
        return item ? candidate(kind,item.id,item.title,"/spotlight/"+item.id,item.author) : [];
      });
    }
  }
}

// Restrict the two block lookups to candidate owners. Never truncate a viewer's
// list of blocks, or perform an unbounded lookup for every single suggestion.
async function visible(list: Candidate[], viewer: string | null) {
  const ids = [...new Set(list.flatMap(entry => entry.owners))];
  if (!viewer || !ids.length) return list.map(entry => entry.target);
  const [incoming,outgoing] = await Promise.all([
    rows<{blocker_id:string}>(db.from("blocks").select("blocker_id").eq("blocked_id",viewer).in("blocker_id",ids)),
    rows<{blocked_id:string}>(db.from("blocks").select("blocked_id").eq("blocker_id",viewer).in("blocked_id",ids)),
  ]);
  const blocked = new Set([...incoming.map(row=>row.blocker_id), ...outgoing.map(row=>row.blocked_id)]);
  return list.filter(entry => !entry.owners.some(id => blocked.has(id))).map(entry => entry.target);
}

export async function searchFocusTargets(kind: FocusInternalKind, query: string, viewer: string): Promise<FocusTarget[]> {
  const term = query.replace(/\*/g," ").trim();
  if (!viewer || !isFocusInternalKind(kind) || term.length<2 || term.length>100 || !/[\p{L}\p{N}]/u.test(term)) return [];
  return (await visible(await read(kind,{query:term},viewer),viewer)).slice(0,12);
}

export async function resolveFocusTargets(refs: readonly Reference[], viewer: string | null): Promise<FocusTarget[]> {
  if (!refs.length || refs.length>MAX_FOCUS_REFERENCES) return [];
  const groups = new Map<FocusInternalKind,string[]>();
  for (const {kind,id} of refs) {
    if (!isFocusInternalKind(kind) || !validId(kind,id)) continue;
    const group = groups.get(kind) ?? [];
    group.push(id);
    groups.set(kind,group);
  }
  const lists = await Promise.all([...groups].map(([kind,ids]) => read(kind,{ids},viewer)));
  const current = await visible(lists.flat(),viewer);
  // Both the slug AND its account binding must still match. Never relink to a
  // new owner of a previous slug, or fall back to stale author-provided text.
  const byKey = new Map(current.map(target => [target.kind+":"+target.id,target]));
  return refs.flatMap(ref => byKey.get(ref.kind+":"+ref.id) ?? []);
}
