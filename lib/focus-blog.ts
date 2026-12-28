export const BLOG_TITLE_MAX = 140;
export const BLOG_BODY_MAX = 60_000;
export const BLOG_REPLY_MAX = 2_000;
export type BlogKind = "update" | "story" | "screenplay" | "reply";
export type BlogEntry = {
  id: string; spotlightId: string; spotlightTitle: string; postId: string | null;
  kind: BlogKind; title: string; body: string; author: string; slug: string;
  status: "pending" | "live" | "rejected" | "withdrawn"; mine: boolean;
  createdAt: string; publishedAt: string | null; replyCount?: number;
};
export type BlogThread = { canPost: boolean; canReply: boolean; entries: BlogEntry[]; hasMore: boolean };
