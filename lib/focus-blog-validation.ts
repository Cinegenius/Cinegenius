import { BLOG_BODY_MAX, BLOG_TITLE_MAX, BLOG_REPLY_MAX } from "./focus-blog";
import { FOCUS_ID } from "./focus-server-validation";

const id = (v: unknown): v is string => typeof v === "string" && FOCUS_ID.test(v);
const cleanText = (v: unknown, max: number): v is string =>
  typeof v === "string" && !!v.trim() && v.length <= max &&
  !/\p{Cs}/u.test(v) && !Array.from(v).some(c => c.charCodeAt(0)<32 && !"\t\n\r".includes(c));

export function parseBlogQuery(query: URLSearchParams) {
  const scope = query.get("scope") ?? "thread";
  if (scope !== "thread" && scope !== "mine" && scope !== "admin") return null;
  const spotlight = query.get("spotlightId"), post = query.get("postId");
  const offset = query.get("offset") ?? "0", oldest = query.get("oldest") ?? "0";
  if (!/^(0|[1-9]\d{0,7})$/.test(offset) || !/^[01]$/.test(oldest)) return null;
  if (scope === "thread" ? !id(spotlight) || (post !== null && !id(post)) : spotlight !== null || post !== null) return null;
  return { p_scope: scope, p_spotlight: spotlight, p_post: post, p_offset: Number(offset), p_oldest: oldest === "1" };
}

export function parseBlogCommand(value: unknown, admin: boolean) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string,unknown>;
  const { action, kind, spotlightId, postId, title, body, rights } = row;
  if (action !== "submit") {
    if (Object.keys(row).length !== 2 || !id(row.id)) return null;
    if (admin ? action !== "approve" && action !== "reject" && action !== "unpublish" : action !== "withdraw") return null;
    return { action, id:row.id };
  }
  if (admin || !id(spotlightId) || rights !== true ||
    (kind !== "update" && kind !== "story" && kind !== "screenplay" && kind !== "reply")) return null;
  const reply = kind === "reply";
  if (Object.keys(row).length !== (reply ? 7 : 6) ||
    (reply ? !id(postId) || title !== "" : !cleanText(title,BLOG_TITLE_MAX) || /[\r\n]/.test(title)) ||
    !cleanText(body,reply ? BLOG_REPLY_MAX : BLOG_BODY_MAX)) return null;
  // Preserve the writer's indentation and line breaks, especially for dialogue.
  return {action, kind, spotlightId, title, body, rights, ...(reply ? {postId} : {})};
}
