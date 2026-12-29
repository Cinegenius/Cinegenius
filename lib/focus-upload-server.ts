import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import type { FocusContent } from "@/lib/focus";
import { parseFocusUpload } from "@/lib/focus-media";
import { PROTECTED_MEDIA_BUCKET, protectedMediaKey, protectedMediaUrl } from "@/lib/protected-media";
import { SCHOOL_VIDEO_BUCKET } from "@/lib/school-video";
import { withTeamFileMediaWrite } from "@/lib/team-file-media-write-server";
import { buildStoragePath } from "@/lib/uploadGuard";

type FocusMime = NonNullable<ReturnType<typeof parseFocusUpload>>["mime"];
const bucketFor = (mime: FocusMime) => db.storage.from(
  mime === "application/pdf" ? "message-documents" : mime === "image/webp" ? PROTECTED_MEDIA_BUCKET : SCHOOL_VIDEO_BUCKET
);

function isStoragePath(value: unknown, ownerId: string, mime: FocusMime): value is string {
  if (typeof value !== "string") return false;
  const parsed = parseFocusUpload("/api/media/focus/" + value);
  return parsed?.ownerId === ownerId && parsed.mime === mime;
}

export async function storeFocusUpload(ownerId: string, bytes: Uint8Array, mime: FocusMime) {
  const ext = mime === "application/pdf" ? "pdf" : mime === "image/webp" ? "webp" : "mp4";
  const reference = "/api/media/" + buildStoragePath(ownerId, ext, "focus");
  // A second, independent ID keeps the private bucket path out of user input.
  // The ordinary media ledger cannot grant access to a Focus upload.
  const path = buildStoragePath(ownerId, ext);
  if (!isStoragePath(path, ownerId, mime)) throw Error("Invalid media owner");
  const save = () => persistFocusFile(ownerId, reference, path, bytes, mime);
  if (mime !== "image/webp") return save();
  // The shared image bucket also holds team files. Respect its write guard,
  // including account erasure blocks, before attempting any storage mutation.
  return withTeamFileMediaWrite(path, createHash("sha256").update(bytes).digest("hex"), mime, save);
}

async function persistFocusFile(ownerId: string, reference: string, path: string, bytes: Uint8Array, mime: FocusMime) {
  const bucket = bucketFor(mime);
  const result = await bucket.upload(path, bytes, { contentType: mime, cacheControl: "0", upsert: false });
  if (result.error) throw Error("Private upload failed");
  const record = {
    owner_id: ownerId, reference_url: reference, storage_path: path, mime_type: mime, byte_size: bytes.byteLength,
  };
  try {
    const saved = await db.from("focus_media").insert(record);
    if (!saved.error) return reference;
  } catch { /* Confirm whether the write committed before removing any file. */ }
  const confirmed = await db.from("focus_media").select("reference_url, owner_id")
    .eq("storage_path",path).maybeSingle();
  if (!confirmed.error && confirmed.data?.reference_url === reference && confirmed.data.owner_id === ownerId) return reference;
  if (!confirmed.error && !confirmed.data) await bucket.remove([path]);
  throw Error("Private upload registration failed");
}

export async function verifyFocusUploads(ownerId: string, content: FocusContent): Promise<boolean> {
  const required = new Map<string,FocusMime>();
  if (content.image) {
    const key = protectedMediaKey(content.image);
    // Existing profile/project covers are separately verified against their canonical parent in SQL.
    if (!key || protectedMediaUrl(key) !== content.image) required.set(content.image, "image/webp");
  }
  for (const url of content.photos ?? []) required.set(url, "image/webp");
  if (content.clip) {
    if (required.has(content.clip)) return false;
    required.set(content.clip, "video/mp4");
  }
  if (content.screenplay) {
    if (required.has(content.screenplay)) return false;
    required.set(content.screenplay, "application/pdf");
  }
  if (!required.size) return true;
  for (const [url, mime] of required) {
    const parsed = parseFocusUpload(url);
    if (parsed?.ownerId !== ownerId || parsed.mime !== mime) return false;
  }
  const { data, error } = await db.from("focus_media").select("reference_url, mime_type")
    .eq("owner_id",ownerId).is("retired_at",null).in("reference_url",[...required.keys()]);
  if (error || !data || data.length !== required.size) return false;
  return data.every(row => required.get(row.reference_url) === row.mime_type);
}

export async function readableFocusUpload(reference: string, viewerId: string | null) {
  const parsed = parseFocusUpload(reference);
  if (!parsed) return null;
  const { ownerId, mime } = parsed;
  if (viewerId !== ownerId) {
    const { canReadFocusUpload } = await import("@/lib/focus-server");
    if (!await canReadFocusUpload(ownerId, reference, viewerId)) return null;
  }
  const { data, error } = await db.from("focus_media").select("storage_path, byte_size")
    .eq("reference_url",reference).eq("owner_id",ownerId).eq("mime_type",mime).is("retired_at",null).maybeSingle();
  if (error || !data || !isStoragePath(data.storage_path,ownerId,mime)) return null;
  return {
    mime, path: data.storage_path,
    async read() {
      const file = await bucketFor(mime).download(data.storage_path, {}, { cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (file.error || !file.data || file.data.size !== data.byte_size) throw Error("Focus media unavailable");
      return new Uint8Array(await file.data.arrayBuffer());
    },
  };
}

export async function removeUnusedFocusUpload(ownerId: string, reference: string) {
  const parsed = parseFocusUpload(reference);
  if (!parsed || parsed.ownerId !== ownerId) return false;
  const retire = (confirm: boolean) => db.rpc("retire_focus_upload", {
    p_owner: ownerId, p_url: reference, p_confirm: confirm,
  });
  const claim = await retire(false);
  if (claim.error) throw Error("Could not check media references");
  if (!isStoragePath(claim.data,ownerId,parsed.mime)) return false;
  const removed = await bucketFor(parsed.mime).remove([claim.data]);
  if (removed.error) throw Error("Could not remove media");
  const confirmed = await retire(true);
  if (confirmed.error || confirmed.data !== claim.data) throw Error("Could not confirm media removal");
  return true;
}
