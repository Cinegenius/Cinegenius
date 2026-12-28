import "server-only";
import { createHash } from "node:crypto";

/** Bind a public slug to its current owner without exposing the account ID. */
export function focusProfileId(slug: string, userId: string) {
  return slug + "." + createHash("sha256").update("spotlight-profile:" + userId).digest("hex");
}
