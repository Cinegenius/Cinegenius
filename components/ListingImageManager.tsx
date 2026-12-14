"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Check, Loader2, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import UnoptimizedImage from "@/components/UnoptimizedImage";
import { compressImage, MAX_FUNCTION_UPLOAD_BYTES, safeObjectURL } from "@/lib/compressImage";
import { galleryUrlsFromEntries, MAX_LISTING_IMAGES, moveGalleryImage } from "@/lib/listing-image-gallery";
import { uiErrorMessage } from "@/lib/ui-error-message";

type Entry = {
  id: string;
  url?: string;
  previewUrl: string;
  status: "ready" | "uploading" | "failed";
  progress: number;
  stage?: "compressing" | "uploading";
  file?: File;
  replacementFile?: File;
  uploadId?: string;
  replacementPreview?: string;
  error?: string;
};

type UploadState = { uploading: boolean; failed: number };

export type Props = {
  renderImageOptions?: (url:string,index:number)=>import("react").ReactNode;
  value: string[];
  onChange: (images: string[]) => void;
  onStatusChange?: (state: UploadState) => void;
  label?: string;
  maxImages?: number;
  uploadUrl?: string;
  previewUrl?: (reference:string)=>string;
};

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function uniqueUrls(urls: string[]) {
  return [...new Set(urls.filter((url) => typeof url === "string" && url.trim()).map((url) => url.trim()))];
}

function uploadFile(translate: (key: string, values?: Record<string, string | number>) => string, file: File, onProgress: (progress: number) => void, uploadId: string, uploadUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const data = new FormData();
    data.append("file", file);
    data.append("upload_id", uploadId);
    request.open("POST", uploadUrl);
    request.timeout = 120_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error(translate("Ui.text_0767ea2944c880")));
    request.ontimeout = () => reject(new Error(translate("Ui.text_3cb58821eef83e")));
    request.onload = () => {
      let response: { url?: string; error?: string } = {};
      try { response = JSON.parse(request.responseText) as typeof response; } catch { /* handled below */ }
      if (request.status >= 200 && request.status < 300 && response.url) {
        resolve(response.url);
        return;
      }
      reject(new Error(request.status === 413
        ? translate("Ui.text_3e1d92ce421042")
        : response.error ?? translate("Ui.text_70f8fac9177f96")));
    };
    request.send(data);
  });
}

export default function ListingImageManager({ value, onChange, onStatusChange, label, maxImages = MAX_LISTING_IMAGES, uploadUrl = "/api/upload", previewUrl, renderImageOptions }: Props) {
  const uiText = useTranslations();
  if (label === undefined) label = uiText("Ui.text_62e0c060c11ffc");


  const optionalMedia = useTranslations("OptionalMedia");
  const initial = uniqueUrls(value).map((url) => ({
    id: `saved:${url}`,
    url,
    previewUrl: url,
    status: "ready" as const,
    progress: 100,
  }));
  const [entries, setEntries] = useState<Entry[]>(initial);
  const [notice, setNotice] = useState("");
  const [busy, setBusyState] = useState(false);
  const entriesRef = useRef(entries);
  const onChangeRef = useRef(onChange);
  const onStatusChangeRef = useRef(onStatusChange);
  const lastEmittedRef = useRef(JSON.stringify(uniqueUrls(value)));
  const reportedStatusRef = useRef<UploadState>({ uploading: false, failed: 0 });
  const busyRef = useRef(false);
  const emittedSignaturesRef = useRef(new Set<string>());
  const mountedRef = useRef(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const valueKey = JSON.stringify(value);

  const reportStatus = useCallback((next: UploadState) => {
    const previous = reportedStatusRef.current;
    if (previous.uploading === next.uploading && previous.failed === next.failed) return;
    reportedStatusRef.current = next;
    onStatusChangeRef.current?.(next);
  }, []);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => { onStatusChangeRef.current = onStatusChange; }, [onStatusChange]);

  useEffect(() => {
    const urls = uniqueUrls(value);
    const signature = JSON.stringify(urls);
    if (signature === lastEmittedRef.current) {
      if (!busyRef.current) emittedSignaturesRef.current.clear();
      return;
    }
    // Fast sequential uploads can commit a newer local list before the parent
    // acknowledges an earlier emission. Such acknowledgements are not external
    // resets and must not discard queued files or completed replacements.
    if (busyRef.current || emittedSignaturesRef.current.has(signature)) return;
    entriesRef.current.forEach((entry) => {
      if (entry.previewUrl.startsWith("blob:")) URL.revokeObjectURL(entry.previewUrl);
      if (entry.replacementPreview?.startsWith("blob:")) URL.revokeObjectURL(entry.replacementPreview);
    });
    const next = urls.map((url) => ({ id: `saved:${url}`, url, previewUrl: url, status: "ready" as const, progress: 100 }));
    entriesRef.current = next;
    lastEmittedRef.current = signature;
    setEntries(next);
  // `valueKey` tracks array contents while avoiding resets when the parent passes a new reference.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueKey]);

  useEffect(() => {
    const failed = entries.filter((entry) => entry.status === "failed" || !!entry.error).length;
    reportStatus({ uploading: busyRef.current, failed });
  }, [entries, reportStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      entriesRef.current.forEach((entry) => {
        if (entry.previewUrl.startsWith("blob:")) URL.revokeObjectURL(entry.previewUrl);
        if (entry.replacementPreview?.startsWith("blob:")) URL.revokeObjectURL(entry.replacementPreview);
      });
    };
  }, []);

  const writeEntries = (next: Entry[], emit = false) => {
    entriesRef.current = next;
    setEntries(next);
    if (emit) {
      const urls = galleryUrlsFromEntries(next);
      const signature = JSON.stringify(urls);
      lastEmittedRef.current = signature;
      emittedSignaturesRef.current.add(signature);
      onChangeRef.current(urls);
    }
  };

  const patchEntry = (id: string, patch: Partial<Entry>, emit = false) => {
    if (!mountedRef.current) return;
    const next = entriesRef.current.map((entry) => entry.id === id ? { ...entry, ...patch } : entry);
    writeEntries(next, emit);
  };

  const setBusy = (busy: boolean) => {
    busyRef.current = busy;
    setBusyState(busy);
    reportStatus({
      uploading: busy,
      failed: entriesRef.current.filter((entry) => entry.status === "failed" || !!entry.error).length,
    });
  };

  const runUpload = async (id: string, file: File, replacing: boolean, manageBusy = true) => {
    const existing = entriesRef.current.find((entry) => entry.id === id);
    if (!existing) return;
    const uploadId = existing.uploadId ?? crypto.randomUUID().replace(/-/g, "");
    patchEntry(id, { uploadId });
    if (manageBusy) setBusy(true);
    patchEntry(id, { status: "uploading", stage: "compressing", progress: 0, error: undefined }, false);
    try {
      const compressed = await compressImage(file, {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.82,
        maxBytes: MAX_FUNCTION_UPLOAD_BYTES,
       translate: uiText });
      if (!mountedRef.current) return;
      patchEntry(id, { stage: "uploading", progress: 0 }, false);
      const url = await uploadFile(uiText, compressed, (progress) => patchEntry(id, { progress }, false), uploadId, uploadUrl);
      if (!mountedRef.current) return;
      const current = entriesRef.current.find((entry) => entry.id === id);
      if (!current) return;
      const previewUrl = url;
      if (current.previewUrl.startsWith("blob:")) URL.revokeObjectURL(current.previewUrl);
      if (current.replacementPreview?.startsWith("blob:")) URL.revokeObjectURL(current.replacementPreview);
      const ready: Entry = {
        id,
        url,
        previewUrl,
        status: "ready",
        progress: 100,
      };
      const next = entriesRef.current.map((entry) => entry.id === id ? ready : entry);
      writeEntries(next, true);
    } catch (cause) {
      const message = uiErrorMessage(cause, uiText("Ui.text_70f8fac9177f96"));
      const current = entriesRef.current.find((entry) => entry.id === id);
      if (current && mountedRef.current) {
        const replacementPreview = current.replacementPreview ?? safeObjectURL(file) ?? undefined;
        const failed: Entry = replacing
          ? {
              ...current,
              status: "ready",
              stage: undefined,
              progress: 0,
              error: message,
              replacementFile: file,
              replacementPreview,
              previewUrl: replacementPreview ?? current.previewUrl,
            }
          : { ...current, status: "failed", stage: undefined, progress: 0, error: message, file };
        patchEntry(id, failed, false);
      }
    } finally {
      if (mountedRef.current && manageBusy) setBusy(false);
    }
  };

  const handleAddFiles = async (files: FileList | null) => {
    if (!files?.length || busyRef.current) return;
    const remaining = Math.max(0, maxImages - entriesRef.current.length);
    if (!remaining) {
      setNotice(uiText("Ui.text_43362bfd2f769d", { value1: String(maxImages) }));
      return;
    }
    const selected = Array.from(files);
    const accepted = selected.slice(0, remaining);
    setNotice(selected.length > remaining ? uiText("Ui.text_006df035bece06", { value1: String(remaining), value2: String(maxImages) }) : "");
    const additions = accepted.map((file) => {
      const previewUrl = safeObjectURL(file);
      return {
        id: makeId(),
        previewUrl: previewUrl ?? "",
        status: "uploading" as const,
        progress: 0,
        stage: "compressing" as const,
        file,
      };
    });
    writeEntries([...entriesRef.current, ...additions], false);
    setBusy(true);
    try {
      for (const entry of additions) await runUpload(entry.id, entry.file!, false, false);
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleReplacement = async (entry: Entry, file: File) => {
    if (busyRef.current) return;
    const preview = safeObjectURL(file);
    patchEntry(entry.id, {
      status: "uploading",
      stage: "compressing",
      progress: 0,
      error: undefined,
      replacementFile: file,
      uploadId: crypto.randomUUID().replace(/-/g, ""),
      replacementPreview: preview ?? undefined,
      previewUrl: preview ?? entry.previewUrl,
    }, false);
    await runUpload(entry.id, file, true);
  };

  const moveImage = (from: number, to: number) => {
    if (busyRef.current) return;
    writeEntries(moveGalleryImage(entriesRef.current, from, to), true);
  };

  const removeImage = (entry: Entry) => {
    if (busyRef.current) return;
    if (entry.previewUrl.startsWith("blob:")) URL.revokeObjectURL(entry.previewUrl);
    if (entry.replacementPreview?.startsWith("blob:")) URL.revokeObjectURL(entry.replacementPreview);
    writeEntries(entriesRef.current.filter((current) => current.id !== entry.id), true);
    setNotice("");
  };

  const retryImage = async (entry: Entry) => {
    if (busyRef.current) return;
    const file = entry.replacementFile ?? entry.file;
    if (!file) return;
    await runUpload(entry.id, file, !!entry.replacementFile);
  };

  const isBusy = busy;
  const failedCount = entries.filter((entry) => entry.status === "failed" || !!entry.error).length;
  const mainEntryId = entries.find((entry) => !!entry.url && (entry.status === "ready" || !!entry.replacementFile))?.id;

  return (
    <section aria-label={label} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-widest">{label} <span className="font-normal normal-case">({optionalMedia("optional")})</span></label>
          <p className="mt-1 text-xs text-text-muted">{uiText("Ui.text_3a6eba6a1465f6")}</p>
        </div>
        <span className="text-xs text-text-muted">{entries.length} / {maxImages}{uiText("Ui.text_1eded4052c6d46")}</span>
      </div>

      {entries.length === 0 && <p className="text-xs leading-5 text-text-muted">{optionalMedia("hint")}</p>}
      {entries.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {entries.map((entry, index) => {
            const showingReplacement = !!entry.replacementPreview && !!entry.error;
            return (
              <article key={entry.id} className={`relative overflow-hidden rounded-xl border bg-bg-secondary ${index === 0 ? "border-gold/60" : "border-border"}`}>
                <div className="relative aspect-[4/3] bg-bg-elevated">
                  {entry.previewUrl ? (
                    <UnoptimizedImage src={entry.previewUrl.startsWith("blob:")?entry.previewUrl:previewUrl?.(entry.previewUrl)??entry.previewUrl} alt={uiText("Ui.text_b84cfbd427c093", { value1: String(index + 1) })} className="h-full w-full object-contain" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-text-muted">{uiText("Ui.text_667fc4b9cc6f49")}</div>
                  )}
                  {entry.status === "uploading" && (
                    <div className="absolute inset-x-0 bottom-0 bg-bg-primary/90 px-3 py-2">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] text-text-secondary">
                        <Loader2 size={12} className="animate-spin text-gold" />
                        {entry.stage === "compressing" ? uiText("Ui.text_92cbd019e6f0a3") : uiText("Ui.text_6587ea86566bb7", { value1: String(entry.progress) })}
                      </div>
                      <div role="progressbar" aria-label={uiText("Ui.text_a55932f4b9bb67", { value1: String(index + 1) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={entry.stage === "uploading" ? entry.progress : undefined} className="h-1.5 overflow-hidden rounded-full bg-bg-elevated">
                        <div className={`h-full rounded-full bg-gold transition-[width] duration-150 ${entry.stage === "compressing" ? "w-1/4 animate-pulse" : ""}`} style={entry.stage === "uploading" ? { width: `${entry.progress}%` } : undefined} />
                      </div>
                    </div>
                  )}
                  {entry.status === "failed" && (
                    <div className="absolute inset-x-0 bottom-0 bg-red-950/90 px-3 py-2 text-[11px] text-red-100">{uiText("profile.uploadFailed")}</div>
                  )}
                  {entry.id === mainEntryId && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-gold/30 bg-bg-primary/90 px-2 py-1 text-[10px] font-semibold text-gold">{uiText.rich("Ui.text_4ccf4035b65b61", { part1: () => (<Star size={10} fill="currentColor" />) })}</span>
                  )}
                  {showingReplacement && (
                    <span className="absolute inset-x-2 top-10 rounded bg-bg-primary/90 px-2 py-1 text-center text-[10px] text-red-300">{uiText("Ui.text_cf27208a7750fb")}</span>
                  )}
                </div>

                {entry.url && renderImageOptions?.(entry.url,index)}

                {entry.error && (
                  <p role="alert" className="px-2 pt-2 text-[11px] leading-4 text-red-300">{entry.error}</p>
                )}

                <div className="flex flex-wrap items-center gap-1 p-2">
                  {index > 0 && (
                    <button type="button" disabled={isBusy} onClick={() => moveImage(index, index - 1)} aria-label={uiText("Ui.text_4354f507132db7", { value1: String(index + 1) })} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-2 text-[11px] text-text-secondary hover:border-gold hover:text-gold disabled:opacity-50">{uiText.rich("Ui.text_ee65cad7d10738", { part1: () => (<ArrowUp size={12} />) })}</button>
                  )}
                  {index < entries.length - 1 && (
                    <button type="button" disabled={isBusy} onClick={() => moveImage(index, index + 1)} aria-label={uiText("Ui.text_293daf6fb7a669", { value1: String(index + 1) })} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-2 text-[11px] text-text-secondary hover:border-gold hover:text-gold disabled:opacity-50">{uiText.rich("Ui.text_93d89ab59adc01", { part1: () => (<ArrowDown size={12} />) })}</button>
                  )}
                  <label className={`inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border border-border px-2 text-[11px] text-text-secondary hover:border-gold hover:text-gold ${isBusy ? "pointer-events-none opacity-50" : ""}`}>{uiText.rich("Ui.text_5c1e79c7cf8b94", { part1: () => (<RefreshCw size={11} />), part2: () => (<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" disabled={isBusy} onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      if (file) void handleReplacement(entry, file);
                      event.currentTarget.value = "";
                    }} />) })}</label>
                  {entry.status === "failed" || entry.error ? (
                    <button type="button" disabled={isBusy} onClick={() => void retryImage(entry)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-gold/40 px-2 text-[11px] text-gold hover:bg-gold/10 disabled:opacity-50">{uiText.rich("Ui.text_317ac8e468c94a", { part1: () => (<RefreshCw size={11} />) })}</button>
                  ) : entry.status === "ready" ? (
                    <span className="inline-flex min-h-11 items-center gap-1 px-1 text-[11px] text-success">{uiText.rich("Ui.text_d95eea9f99f8f2", { part1: () => (<Check size={12} />) })}</span>
                  ) : null}
                  <button type="button" disabled={isBusy} onClick={() => removeImage(entry)} aria-label={uiText("Ui.text_06bfac22b0fd2e", { value1: String(index + 1) })} className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-lg border border-red-500/20 px-2 text-[11px] text-red-300 hover:bg-red-500/10 disabled:opacity-50">{uiText.rich("Ui.text_958330d18739f1", { part1: () => (<Trash2 size={11} />) })}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={isBusy || entries.length >= maxImages} onClick={() => fileInputRef.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-text-secondary transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-50">
          {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
          {isBusy ? uiText("Ui.text_cd4d95699e7e8f") : uiText("Ui.text_a7731f9fd0df61")}
        </button>
        <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" disabled={isBusy || entries.length >= maxImages} onChange={(event) => {
          void handleAddFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }} />
        <span className="text-xs text-text-muted">{uiText("Ui.text_159102c349da5c")}</span>
      </div>

      {notice && <p role="status" className="text-xs text-gold">{notice}</p>}
      {failedCount > 0 && <p role="alert" className="text-xs text-red-300">{uiText.rich("Ui.text_a9f7da73a35d90", { value1: () => (failedCount), count2: failedCount })}</p>}
    </section>
  );
}
