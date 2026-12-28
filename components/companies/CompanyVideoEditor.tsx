"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Columns2, Film, ImagePlus, Loader2, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  COMPANY_VIDEO_LIMITS as LIMITS, MAX_COMPANY_VIDEO_CREDITS, MAX_COMPANY_VIDEOS, PORTFOLIO_VIDEO_MAX_SIDE,
  normalizeCreditHref, parseCompanyVideos, type CompanyVideo, type CompanyVideoCredit,
} from "@/lib/company-video";
import { SHOT_VIDEO_MAX_BYTES, SHOT_VIDEO_MAX_SECONDS } from "@/lib/shots-video";
import { importShotClip } from "@/lib/shots-video-client";
import CompanyVideoPortfolio from "./CompanyVideoPortfolio";
import ShowreelThumbnail from "./ShowreelThumbnail";

type Props = {
  accountId: string;
  scope: "company" | "profile";
  value: CompanyVideo[];
  onChange: (videos: CompanyVideo[]) => void;
  onBusyChange: (busy: boolean) => void;
  onInvalidChange?: (invalid: boolean) => void;
  disabled?: boolean;
};

const label = "block min-w-0 text-xs font-medium text-text-secondary";
const field = "mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-base text-text-primary focus:border-gold aria-invalid:border-crimson-light sm:text-sm";
const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-text-secondary enabled:hover:border-gold enabled:hover:text-gold disabled:opacity-40";
const textButton = "flex min-h-11 min-w-11 max-w-full items-center gap-2 text-start text-sm font-semibold text-gold disabled:opacity-50";

function Panel({ title, invalid, children }: { title: string; invalid: boolean; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const open = expanded || invalid;
  return <div className="min-w-0 border-t border-border">
    <button type="button" aria-expanded={open} aria-controls={id} aria-disabled={invalid}
      onClick={() => { if (!invalid) setExpanded(!expanded); }}
      className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-start text-sm font-semibold text-text-primary">
      {title}<ChevronDown size={16} aria-hidden className={open ? "shrink-0 rotate-180" : "shrink-0"} />
    </button>
    <div id={id} hidden={!open} className="min-w-0 space-y-3 pb-4">{children}</div>
  </div>;
}

function Preview({ video, edit }: { video: CompanyVideo; edit: (video: CompanyVideo) => void }) {
  const t = useTranslations("CompanyVideos");
  const frame = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const onFrame = useCallback((seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    if (frame.current === null) setReady(true);
    frame.current = Math.min(LIMITS.coverTime, Math.round(seconds * 1000) / 1000);
  }, []);
  const cover = video.coverTime;
  return <div className="min-w-0 space-y-2">
    <CompanyVideoPortfolio videos={[video]} compact onFrame={onFrame} />
    <div className="flex min-w-0 items-center justify-between gap-3">
      <button type="button" disabled={!ready} className={textButton}
        onClick={() => { if (frame.current !== null) edit({ ...video, coverTime: frame.current }); }}>
        <ImagePlus size={16} aria-hidden className="shrink-0" />{t("setCover")}
      </button>
      {cover !== undefined && <button type="button" aria-label={t("resetCover")} title={t("resetCover")} className={iconButton}
        onClick={() => {
          const next = { ...video };
          delete next.coverTime;
          edit(next);
        }}>
        <RotateCcw size={16} aria-hidden />
      </button>}
    </div>
    <p className="text-xs leading-relaxed text-text-muted" aria-live="polite">
      {cover === undefined ? t("coverHint") : t("coverFrame", { time: Math.floor(cover / 60) + ":" + (cover % 60).toFixed(3).padStart(6, "0") })}
    </p>
  </div>;
}

function invalidHref(credit: CompanyVideoCredit) {
  return Boolean(credit.href?.trim() && !normalizeCreditHref(credit.href));
}

function hasInvalidYear(video: CompanyVideo) {
  return Boolean(video.year && !/^[0-9]{4}$/.test(video.year));
}

function hasInvalidCredits(video: CompanyVideo) {
  return video.credits?.some(credit => !credit.name.trim() || invalidHref(credit)) ?? false;
}

function Metadata({ video, edit }: { video: CompanyVideo; edit: (video: CompanyVideo) => void }) {
  const t = useTranslations("CompanyVideos");
  const credits = video.credits ?? [];
  const invalidYear = hasInvalidYear(video);
  const invalidCredits = hasInvalidCredits(video);
  const id = useId();

  function updateCredit(index: number, entry: CompanyVideoCredit) {
    edit({ ...video, credits: credits.map((item, i) => i === index ? entry : item) });
  }

  return <div className="min-w-0">
    <label className={label + " mb-3"}>
      {t("title")}
      <input className={field} dir="auto" maxLength={LIMITS.title} value={video.title}
        onChange={e => edit({ ...video, title: e.target.value })} />
    </label>
    <Panel title={t("details")} invalid={invalidYear}>
      <label className={label}>
        {t("project")}
        <input className={field} dir="auto" maxLength={LIMITS.project} value={video.project ?? ""}
          onChange={e => edit({ ...video, project: e.target.value })} />
      </label>
      <div className="grid min-w-0 grid-cols-1 gap-3 @sm:grid-cols-[minmax(0,1fr)_6rem]">
        <label className={label}>
          {t("role")}
          <input className={field} dir="auto" maxLength={LIMITS.role} value={video.role ?? ""}
            onChange={e => edit({ ...video, role: e.target.value })} />
        </label>
        <label className={label}>
          {t("year")}
          <input className={field} dir="ltr" inputMode="numeric" maxLength={LIMITS.year} value={video.year ?? ""}
            aria-invalid={invalidYear} aria-describedby={invalidYear ? id + "-year" : undefined}
            onChange={e => edit({ ...video, year: e.target.value })} />
        </label>
      </div>
      {invalidYear && <p id={id + "-year"} role="alert" className="text-xs text-crimson-light">{t("yearInvalid")}</p>}
      <label className={label}>
        <span className="flex justify-between gap-2">{t("description")}<span dir="ltr" className="shrink-0 tabular-nums text-text-muted" aria-hidden>{video.description?.length ?? 0} / {LIMITS.description}</span></span>
        <textarea className={field + " resize-y py-2"} dir="auto" rows={3} maxLength={LIMITS.description} value={video.description ?? ""}
          onChange={e => edit({ ...video, description: e.target.value })} />
      </label>
    </Panel>
    <Panel title={t("credits") + (credits.length ? " (" + credits.length + ")" : "")} invalid={invalidCredits}>
      {credits.map((credit, index) => {
        const missing = !credit.name.trim();
        const badLink = invalidHref(credit);
        const rowId = id + "-credit-" + index;
        return <div key={index} className="min-w-0 space-y-2 border-s-2 border-border ps-3">
          <div className="flex min-w-0 items-end gap-2">
            <label className={label + " flex-1"}>
              {t("creditName")}
              <input id={rowId} className={field} dir="auto" value={credit.name} maxLength={LIMITS.creditName}
                aria-invalid={missing} aria-describedby={missing ? rowId + "-name" : undefined}
                onChange={e => updateCredit(index, { ...credit, name: e.target.value })} />
            </label>
            <button type="button" className={iconButton} aria-label={t("creditRemove") + " " + (index + 1)} title={t("creditRemove")}
              onClick={() => edit({ ...video, credits: credits.filter((_, i) => index !== i) })}>
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
          {missing && <p id={rowId + "-name"} role="alert" className="text-xs text-crimson-light">{t("creditNameRequired")}</p>}
          <label className={label}>
            {t("creditLink")}
            <input className={field} dir="ltr" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
              value={credit.href ?? ""} maxLength={LIMITS.creditHref} aria-invalid={badLink} aria-describedby={badLink ? rowId + "-href" : undefined}
              onChange={e => {
                const raw = e.target.value;
                updateCredit(index, raw ? { ...credit, href: normalizeCreditHref(raw) ?? raw } : { name: credit.name });
              }} />
          </label>
          {badLink && <p id={rowId + "-href"} role="alert" className="text-xs text-crimson-light">{t("creditInvalid")}</p>}
        </div>;
      })}
      {credits.length < MAX_COMPANY_VIDEO_CREDITS && <button type="button" className={textButton} disabled={invalidCredits}
        onClick={() => {
          edit({ ...video, credits: [...credits, { name: "" }] });
          requestAnimationFrame(() => document.getElementById(id + "-credit-" + credits.length)?.focus());
        }}>
        <Plus size={16} className="shrink-0" aria-hidden />{t("addCredit")}
      </button>}
    </Panel>
  </div>;
}

export default function CompanyVideoEditor({ accountId, scope, value, onChange, onBusyChange, onInvalidChange, disabled }: Props) {
  const t = useTranslations("CompanyVideos");
  const [selection, setSelection] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const beforeFor = useRef<string | undefined>(undefined);
  const pending = useRef<AbortController | null>(null);
  const selected = value.find(video => video.after === selection) ?? value[0];
  // Keep incomplete fields out of the parent's restorable draft. An externally
  // restored clip or a different account must never inherit temporary edits.
  const [incomplete, setIncomplete] = useState<{ accountId: string; base: CompanyVideo; video: CompanyVideo } | null>(null);
  const active = incomplete && incomplete.base === selected && incomplete.accountId === accountId ? incomplete.video : selected;
  const invalid = active !== selected;
  const index = value.indexOf(selected);
  const clipNumber = `${t("video")} ${index + 1}`;
  const clipTitle = active?.title.trim() || active?.project?.trim();
  const clipLabel = [clipNumber, clipTitle].filter(Boolean).join(" · ");

  useEffect(() => {
    if (!invalid) return;
    const report = onInvalidChange ?? onBusyChange;
    report(true);
    return () => report(false);
  }, [invalid, onInvalidChange, onBusyChange]);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  function chooseFile(after?: string) {
    beforeFor.current = after;
    input.current?.click();
  }

  function edit(video: CompanyVideo) {
    const next = value.map(item => item.after === video.after ? video : item);
    if (hasInvalidYear(video) || hasInvalidCredits(video) || !parseCompanyVideos(next)) {
      setIncomplete({ accountId, base: selected, video });
      return;
    }
    setIncomplete(null);
    onChange(next);
  }

  function move(delta: number) {
    const target = index + delta;
    if (invalid || index < 0 || target < 0 || target >= value.length) return;
    const next = [...value];
    next.splice(index, 1);
    next.splice(target, 0, selected);
    setSelection(selected.after);
    onChange(next);
  }

  function remove(part: "sample" | "before") {
    if (!active || !accountId || disabled || busy || pending.current) return;
    const beforeOnly = part === "before";
    if (beforeOnly && (!active.before || invalid)) return;
    const action = t(beforeOnly ? "removeBefore" : "remove");
    const versions = !beforeOnly && active.before ? `\n${t("before")} + ${t("after")}` : "";
    if (!window.confirm(`${action}?\n${clipLabel}${versions}`)) return;
    if (beforeOnly) {
      const next = { ...active };
      delete next.before;
      edit(next);
    } else {
      setIncomplete(null);
      setSelection(value[index + 1]?.after ?? value[index - 1]?.after);
      onChange(value.filter(item => item !== selected));
    }
    setError("");
  }

  async function upload(file: File) {
    const target = beforeFor.current;
    if (!accountId || disabled || invalid || pending.current || (!target && value.length >= MAX_COMPANY_VIDEOS)) return;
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
      {!active && <p className="text-sm leading-relaxed text-text-secondary">{t("hint")}</p>}
      <input ref={input} type="file" disabled={invalid} accept="video/mp4,.mp4" hidden aria-label={t("add")}
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void upload(file);
        }} />
      {value.length > 1 && <>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {value.map((video, i) => <button type="button" key={video.after} disabled={invalid}
            aria-pressed={video === selected} aria-label={video.title || video.project || t("video") + " " + (i + 1)}
            onClick={() => { setSelection(video.after); setError(""); }}
            className="relative min-h-11 overflow-hidden rounded-lg border-2 border-transparent aria-pressed:border-gold">
            <span className="relative block aspect-video w-full">
              <ShowreelThumbnail video={video} />
            </span>
            <span className="absolute bottom-0 end-0 rounded-ss-md bg-bg-primary px-2 text-xs text-text-primary">{i + 1}</span>
          </button>)}
        </div>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 text-xs leading-relaxed" aria-live="polite">
            {index === 0 && <span className="flex items-center gap-1 font-semibold text-gold">
              <Star size={14} aria-hidden className="shrink-0" />{t("featured")}
            </span>}
            <p className="text-text-muted">{t("orderHint")}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" className={iconButton} disabled={invalid || index === 0} aria-label={t("moveEarlier")} title={t("moveEarlier")} onClick={() => move(-1)}>
              <ArrowLeft size={17} aria-hidden className="rtl:rotate-180" />
            </button>
            <button type="button" className={iconButton} disabled={invalid || index === value.length - 1} aria-label={t("moveLater")} title={t("moveLater")} onClick={() => move(1)}>
              <ArrowRight size={17} aria-hidden className="rtl:rotate-180" />
            </button>
          </div>
        </div>
      </>}
      {active && <div className="@container min-w-0">
        <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-3">
          <span className="min-w-0 flex-1 basis-32 truncate text-sm font-semibold text-text-primary">
            {clipNumber}{clipTitle && <> · <bdi>{clipTitle}</bdi></>}
          </span>
          <button type="button" className="inline-flex min-h-11 min-w-11 max-w-full items-center gap-2 rounded-lg border border-border-light px-3 py-2 text-start text-sm font-semibold text-text-primary enabled:hover:border-crimson-light enabled:hover:text-crimson-light disabled:opacity-50"
            aria-label={t("remove") + " · " + clipLabel} onClick={() => remove("sample")}>
            <Trash2 size={16} className="shrink-0" aria-hidden />{t("remove")}
          </button>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 @2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @2xl:gap-5">
          <div className="min-w-0">
            <Preview key={"preview:" + active.after + (active.before ?? "")} video={active} edit={edit} />
            <button type="button" className={textButton + " mt-2 w-full border-t border-border pt-1"} disabled={invalid}
              aria-label={t(active.before ? "removeBefore" : "addBefore") + " · " + clipLabel}
              onClick={() => active.before ? remove("before") : chooseFile(active.after)}>
              <Columns2 className="shrink-0" size={17} aria-hidden />{t(active.before ? "removeBefore" : "addBefore")}
            </button>
          </div>
          <Metadata key={active.after} video={active} edit={edit} />
        </div>
        {invalid && !hasInvalidCredits(active) && !hasInvalidYear(active) &&
          <p role="alert" className="text-sm text-crimson-light">{t("saveError")}</p>}
      </div>}
      {busy && <p role="status" className="flex items-center gap-2 text-sm text-text-secondary"><Loader2 className="animate-spin" size={16} />{t("uploading")}</p>}
      {error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}
      {(!active?.before || value.length < MAX_COMPANY_VIDEOS) &&
        <p className="text-xs leading-relaxed text-text-muted">{t("limits", { seconds: SHOT_VIDEO_MAX_SECONDS, size: SHOT_VIDEO_MAX_BYTES / (1024 * 1024), side: PORTFOLIO_VIDEO_MAX_SIDE })}</p>}
      {value.length < MAX_COMPANY_VIDEOS && <button type="button" disabled={invalid} onClick={() => chooseFile()}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm font-semibold text-gold hover:border-gold disabled:opacity-50">
        <Plus size={16} className="shrink-0" aria-hidden />{t("add")}
      </button>}
    </fieldset>
  );
}
