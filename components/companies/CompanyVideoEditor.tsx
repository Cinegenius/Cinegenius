"use client";

import { useEffect, useRef, useState } from "react";
import { Columns2, Film, Loader2, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import MediaImage from "@/components/MediaImage";
import { MAX_COMPANY_VIDEOS, PORTFOLIO_VIDEO_MAX_SIDE, parseCompanyVideos, type CompanyVideo } from "@/lib/company-video";
import { SHOT_VIDEO_MAX_BYTES, SHOT_VIDEO_MAX_SECONDS } from "@/lib/shots-video";
import { importShotClip } from "@/lib/shots-video-client";
import CompanyVideoPortfolio from "./CompanyVideoPortfolio";

type Props = {
  accountId: string;
  scope: "company" | "profile";
  value: CompanyVideo[];
  onChange: (videos: CompanyVideo[]) => void;
  onBusyChange: (busy: boolean) => void;
  disabled?: boolean;
};

export default function CompanyVideoEditor({ accountId, scope, value, onChange, onBusyChange, disabled }: Props) {
  const t = useTranslations("CompanyVideos");
  const [selection, setSelection] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const beforeFor = useRef<string | undefined>(undefined);
  const pending = useRef<AbortController | null>(null);
  const active = value.find(video => video.after === selection) ?? value[0];

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  function chooseFile(after?: string) {
    beforeFor.current = after;
    input.current?.click();
  }

  function edit(video: CompanyVideo) {
    onChange(value.map(item => item.after === video.after ? video : item));
  }

  async function upload(file: File) {
    const target = beforeFor.current;
    if (!accountId || disabled || pending.current || (!target && value.length >= MAX_COMPANY_VIDEOS)) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(), 60000);
    setError("");
    setBusy(true);
    onBusyChange(true);
    let validFile = false;
    try {
      const poster = await importShotClip(file, controller.signal, PORTFOLIO_VIDEO_MAX_SIDE);
      validFile = true;
      const body = new FormData();
      body.append("scope", scope);
      body.append("video", file);
      body.append("poster", poster.blob, "poster.jpg");
      const response = await fetch("/api/media/company-video", { method: "POST", body, signal: controller.signal, headers: { "X-Profile-Account": accountId } });
      if (!response.ok) {
        validFile = response.status !== 400 && response.status !== 413 && response.status !== 415;
        throw new Error("video_upload");
      }
      const { url } = await response.json();
      const next = target
        ? value.map(video => video.after === target ? { ...video, before: url } : video)
        : [...value, { title: "", after: url }];
      if (typeof url !== "string" || !parseCompanyVideos(next)) throw new Error("video_upload");
      if (controller.signal.aborted) return;
      onChange(next);
      setSelection(target ?? url);
    } catch {
      if (pending.current === controller) setError(t(validFile || controller.signal.aborted ? "uploadFailed" : "invalid"));
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
        onBusyChange(false);
      }
    }
  }

  return (
    <fieldset disabled={!accountId || disabled || busy} className="min-w-0 space-y-3 rounded-2xl border border-border bg-bg-secondary p-4 [overflow-wrap:anywhere] sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex min-w-0 items-center gap-2 font-semibold text-text-primary">
          <Film size={19} className="shrink-0 text-gold" aria-hidden />{t("publicTitle")}
        </h3>
        <span dir="ltr" className="shrink-0 text-xs text-text-muted">{value.length} / {MAX_COMPANY_VIDEOS}</span>
      </div>
      <p className="text-sm leading-relaxed text-text-secondary">{t("hint")}</p>
      <p className="text-xs leading-relaxed text-text-muted">{t("limits", { seconds: SHOT_VIDEO_MAX_SECONDS, size: SHOT_VIDEO_MAX_BYTES / (1024 * 1024), side: PORTFOLIO_VIDEO_MAX_SIDE })}</p>
      <input ref={input} type="file" accept="video/mp4,.mp4" hidden aria-label={t("add")}
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void upload(file);
        }} />
      {value.length > 1 && <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {value.map((video, index) => <button type="button" key={video.after}
          aria-pressed={video === active} aria-label={video.title || t("video") + " " + (index + 1)}
          onClick={() => { setSelection(video.after); setError(""); }}
          className="relative min-h-11 overflow-hidden rounded-lg border-2 border-transparent aria-pressed:border-gold">
          <MediaImage src={video.after} alt="" width={160} height={90} className="aspect-video w-full object-cover" />
          <span className="absolute bottom-0 end-0 rounded-ss-md bg-bg-primary px-2 text-xs text-text-primary">{index + 1}</span>
        </button>)}
      </div>}
      {active && <div className="min-w-0 space-y-3">
        <CompanyVideoPortfolio key={active.after + (active.before ?? "")} videos={[active]} compact />
        <label className="block text-xs font-medium text-text-secondary">
          {t("title")}
          <input className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary focus:border-gold"
            maxLength={100} value={active.title} onChange={e => edit({ ...active, title: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <button type="button" className="flex min-h-11 items-center gap-2 text-start text-sm font-semibold text-gold"
            onClick={() => {
              if (!active.before) return chooseFile(active.after);
              edit({ title: active.title, after: active.after });
              setError("");
            }}>
            <Columns2 className="shrink-0" size={17} aria-hidden />{t(active.before ? "removeBefore" : "addBefore")}
          </button>
          <button type="button" className="flex min-h-11 items-center gap-2 text-start text-xs text-text-muted hover:text-crimson-light"
            onClick={() => { onChange(value.filter(item => item !== active)); setError(""); }}>
            <Trash2 size={15} className="shrink-0" aria-hidden />{t("remove")}
          </button>
        </div>
      </div>}
      {busy && <p role="status" className="flex items-center gap-2 text-sm text-text-secondary"><Loader2 className="animate-spin" size={16} />{t("uploading")}</p>}
      {error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}
      {value.length < MAX_COMPANY_VIDEOS && <button type="button" onClick={() => chooseFile()}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm font-semibold text-gold hover:border-gold disabled:opacity-50">
        <Plus size={16} className="shrink-0" aria-hidden />{t("add")}
      </button>}
    </fieldset>
  );
}
