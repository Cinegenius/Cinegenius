// Focus URLs deliberately never match protectedMediaKey, so they cannot be
// attached to a profile, offer or public post via the general upload flow.
const REFERENCE = /^\/api\/media\/focus\/([A-Za-z0-9_-]{1,128})\/[a-f0-9]{32}\.(webp|mp4|pdf)$/;

export function parseFocusUpload(reference: string) {
  const match = REFERENCE.exec(reference);
  if (!match) return null;
  return { ownerId: match[1], mime: match[2] === "pdf" ? "application/pdf" as const : match[2] === "webp" ? "image/webp" as const : "video/mp4" as const };
}
