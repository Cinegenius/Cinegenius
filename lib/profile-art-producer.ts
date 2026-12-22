/** Node-only adapter. The production entrypoint is additionally server-only. */
import {
  AVATAR_STYLE_VERSION, COVER_STYLE_VERSION, LEGACY_AVATAR_STYLE_VERSION, LEGACY_COVER_STYLE_VERSION,
  legacyAvatarPrompt, legacyCoverPrompt, selectedAvatarPrompt, selectedCoverPrompt,
} from "@/lib/profile-art-selected-styles";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { PROFILE_ART_REFILL_POLICY as POLICY, isArtSHA, isArtUUID, isPlatformArtKind, isArtPresentation, type ArtJob } from "@/lib/profile-art-refill-contract";
import { ArtPipelineError, readArtStream, withArtDeadline } from "@/lib/profile-art-io";

export function profileArtPrompt(job: ArtJob): string {
  return job.kind === "avatar" ? selectedAvatarPrompt(job) : selectedCoverPrompt(job);
}

export function profileArtGenerationRequest(job: ArtJob) {
  if (!isArtUUID(job.id) || !isPlatformArtKind(job.kind)) throw new ArtPipelineError("invalid_job");
  if (job.kind === "avatar" && !isArtPresentation(job.presentation)) throw new ArtPipelineError("invalid_presentation");
  return { model: POLICY.model, prompt: profileArtPrompt(job), n: 1, quality: "medium", size: job.kind === "avatar" ? "1024x1024" : "1536x1024", output_format: "webp", background: "opaque", moderation: "auto" };
}

/** Submission and review must agree on the exact JSONL bytes, including the newline. */
export function profileArtBatchPayload(job: ArtJob) {
  const body = profileArtGenerationRequest(job);
  function payload(prompt: string, styleVersion: string) {
    const line = JSON.stringify({custom_id: job.id, method: "POST", url: "/v1/images/generations", body: {...body, prompt}}) + "\n";
    return {line, sha: createHash("sha256").update(line).digest("hex"), prompt, styleVersion};
  }
  const current = payload(body.prompt, job.kind === "avatar" ? AVATAR_STYLE_VERSION : COVER_STYLE_VERSION);
  if (job.generationSHA === undefined && job.outputFileId == null) return current;
  if (job.generationSHA === current.sha) return current;
  // Only a recorded digest of the previous request for this job can select the old brief.
  if (isArtSHA(job.generationSHA)) {
    const legacy = job.kind === "avatar"
      ? payload(legacyAvatarPrompt(job), LEGACY_AVATAR_STYLE_VERSION)
      : payload(legacyCoverPrompt(job), LEGACY_COVER_STYLE_VERSION);
    if (job.generationSHA === legacy.sha) return legacy;
  }
  throw new ArtPipelineError("batch_prompt_changed");
}

export function decodeProfileArtImage(payload: unknown): Uint8Array {
  const data = (payload as {data?: {b64_json?: unknown; url?: unknown}[]})?.data;
  if (!Array.isArray(data) || data.length !== 1 || typeof data[0]?.b64_json !== "string" || data[0].url != null) throw new ArtPipelineError("provider_invalid");
  const base64 = data[0].b64_json;
  if (!base64.length || base64.length > Math.ceil(POLICY.maxInputBytes / 3) * 4 || base64.length % 4 || /[^A-Za-z0-9+/=]/.test(base64)) throw new ArtPipelineError("provider_invalid");
  const image = Buffer.from(base64, "base64");
  if (!image.length || image.byteLength > POLICY.maxInputBytes || image.toString("base64") !== base64) throw new ArtPipelineError("provider_invalid");
  return image;
}

export function createProfileArtProducer({ enabled = false, apiKey, fetcher = fetch }: { enabled?: boolean; apiKey?: string; fetcher?: typeof fetch } = {}) {
  return async (job: ArtJob, parent?: AbortSignal): Promise<Uint8Array> => {
    if (!enabled) throw new ArtPipelineError("producer_disabled");
    if (!apiKey || !apiKey.trim()) throw new ArtPipelineError("provider_unavailable");
    if (!isArtUUID(job.id) || !isPlatformArtKind(job.kind)) throw new ArtPipelineError("invalid_job");
    if (job.kind === "avatar" && !isArtPresentation(job.presentation)) throw new ArtPipelineError("invalid_presentation");
    return withArtDeadline(async signal => {
      // One attempt only; unknown outcomes must never trigger an automatic paid retry.
      const response = await fetcher("https://api.openai.com/v1/images/generations", {
        method: "POST", redirect: "error", cache: "no-store", signal,
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(profileArtGenerationRequest(job)),
      });
      if (!response.ok) { void response.body?.cancel().catch(() => undefined); throw new ArtPipelineError("provider_failed"); }
      if (!response.headers.get("content-type")?.toLowerCase().includes("application/json")) { void response.body?.cancel().catch(() => undefined); throw new ArtPipelineError("provider_invalid"); }
      const declared = Number(response.headers.get("content-length") ?? 0);
      if (declared > POLICY.maxResponseBytes) { void response.body?.cancel().catch(() => undefined); throw new ArtPipelineError("body_too_large"); }
      const bytes = await readArtStream(response.body, POLICY.maxResponseBytes, signal);
      let payload: unknown;
      try { payload = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new ArtPipelineError("provider_invalid"); }
      return decodeProfileArtImage(payload);
    }, parent, POLICY.providerTimeoutMs);
  };
}
