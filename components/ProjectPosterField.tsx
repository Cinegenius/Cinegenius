"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, X } from "lucide-react";
import { isOwnedProtectedMedia } from "@/lib/protected-media";
import { uiErrorMessage } from "@/lib/ui-error-message";
import MediaImage from "@/components/MediaImage";

type Props = {
  userId: string;
  value: string;
  disabled: boolean;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
};

/** Only a private upload reference can enter the editor's recovery copy. */
export default function ProjectPosterField({ userId, value, disabled, onChange, onBusy }: Props) {
  const t = useTranslations();
  const request = useRef<AbortController | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => () => { request.current?.abort(); }, []);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setUploading(true);
    onBusy(true);
    try {
      const { compressImage, MAX_FUNCTION_UPLOAD_BYTES } = await import("@/lib/compressImage");
      const image = await compressImage(file, { maxWidth: 1600, maxHeight: 2400, maxBytes: MAX_FUNCTION_UPLOAD_BYTES, translate: t });
      if (controller.signal.aborted) return;
      const form = new FormData();
      form.append("file", image);
      const response = await fetch("/api/upload", { method: "POST", body: form, signal: controller.signal });
      const result = await response.json();
      if (!response.ok || typeof result.url !== "string" || !isOwnedProtectedMedia(result.url, userId)) {
        throw new Error(result.error || t("mediaSecurity.saveFailed"));
      }
      if (!controller.signal.aborted) onChange(result.url);
    } catch (cause) {
      if (!controller.signal.aborted) setError(uiErrorMessage(cause, t("mediaSecurity.saveFailed")));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setUploading(false);
        onBusy(false);
      }
    }
  }

  return (
    <fieldset className="min-w-0 border-t border-border pt-3" disabled={disabled || uploading} aria-busy={uploading}>
      <legend className="pe-3 text-xs font-semibold text-text-secondary">{t("Ui.text_a7870018166fb2")}</legend>
      <div className="flex flex-wrap items-center gap-4">
        {value && isOwnedProtectedMedia(value, userId) && (
          <MediaImage src={value} width={128} height={192} alt={t("Ui.text_69337f6de91475")}
            className="h-auto max-h-48 w-28 object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 border border-border px-3 py-2 text-sm font-semibold text-gold focus-within:outline outline-2 outline-gold">
              {uploading ? <Loader2 size={17} className="shrink-0 animate-spin" aria-hidden="true" /> : <ImagePlus size={17} className="shrink-0" aria-hidden="true" />}
              <span className="min-w-0 break-words">{uploading ? t("profile.uploading") : t("profile.uploadCover")}</span>
              <input className="absolute inset-0 h-full w-full cursor-pointer opacity-0" type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={choose} />
            </label>
            {value && <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm text-text-secondary"
              onClick={() => { setError(""); onChange(""); }}><X size={16} aria-hidden="true" />{t("profile.removePhoto")}</button>}
          </div>
          <p className="mt-2 text-xs leading-5 text-text-muted">{t("Ui.text_bc48b00de3f650")}</p>
          {error && <p role="alert" className="mt-2 break-words text-sm text-red-400">{error}</p>}
        </div>
      </div>
    </fieldset>
  );
}
