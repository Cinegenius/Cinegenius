"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2, Undo2 } from "lucide-react";
import { MAX_VIDEO_REELS, parseReel, validateVideoReels, type VideoReelInput } from "@/lib/profile-reels";
import styles from "./ExternalReelEditor.module.css";

type Props = {
  value: VideoReelInput[];
  onChange: (items: VideoReelInput[]) => void;
};

export function ExternalReelEditor({ value, onChange }: Props) {
  const t = useTranslations();
  const id = useId();
  const editor = useRef<HTMLDivElement>(null);
  const [undo, setUndo] = useState<{ before: VideoReelInput[]; after: VideoReelInput[]; index: number } | null>(null);
  const rows = value.length ? value : [{ url: "", title: "" }];
  const reels = rows.map(item => parseReel(item.url));
  const empty = rows.findIndex(item => !item.url.trim() && !item.title.trim());
  const link = (index: number) => t("ProfileLinks.number", { number: index + 1 });

  function change(next: VideoReelInput[], focus?: number) {
    onChange(next);
    if (focus !== undefined) requestAnimationFrame(() => {
      editor.current?.querySelectorAll<HTMLInputElement>("[data-reel-url]")[focus]?.focus();
    });
  }

  function move(index: number, to: number) {
    const next = [...value];
    next.splice(to, 0, ...next.splice(index, 1));
    change(next, to);
  }

  function remove(index: number) {
    const next = value.filter((_, i) => i !== index);
    setUndo({ before: value, after: next, index });
    change(next, Math.min(index, Math.max(0, next.length - 1)));
  }

  return <div ref={editor} className={styles.editor} data-external-reel-editor>
    <ol>
      {rows.map((row, index) => {
        const reel = reels[index];
        const duplicate = reel ? reels.findIndex(item => item?.href === reel.href) : -1;
        const invalidTitle = !!reel && validateVideoReels([row]) === null;
        const error = index >= MAX_VIDEO_REELS ? `${index + 1} / ${MAX_VIDEO_REELS}`
          : !reel && (row.title.trim() || row.url.trim()) ? `${t("MoodboardStudio.invalidLink")} · ${t("Ui.text_a7a93fd1930a61")} / ${t("Ui.text_fb7accfff8c6f8")}`
          : duplicate >= 0 && duplicate < index ? `${link(index)} = ${link(duplicate)}`
          : invalidTitle ? `${t("CompanyVideos.title")} · ${row.title.length} / 100` : "";
        const errorId = `${id}-error-${index}`;
        const update = (patch: Partial<VideoReelInput>) =>
          change(rows.map((item, i) => i === index ? { ...item, ...patch } : item));
        return <li key={index} className={styles.row}>
          <label>
            <span>{link(index)}{reel && <bdi> · {reel.provider}</bdi>}</span>
            <input data-reel-url inputMode="url" dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder={t("profile.videoLinkPlaceholder")} value={row.url} maxLength={2000}
              onChange={event => update({ url: event.target.value })}
              onKeyDown={preventSubmit} aria-invalid={!!error && !invalidTitle}
              aria-describedby={error && !invalidTitle ? errorId : undefined} />
          </label>
          <label>
            <span>{t("CompanyVideos.title")}</span>
            <input dir="auto" value={row.title} maxLength={100}
              onChange={event => update({ title: event.target.value })} onKeyDown={preventSubmit}
              aria-invalid={invalidTitle} aria-describedby={invalidTitle ? errorId : undefined} />
          </label>
          {!!value.length && <div className={styles.actions}>
            {rows.length > 1 && <>
              <button type="button" disabled={index === 0} title={t("CompanyVideos.moveEarlier")}
                aria-label={`${link(index)} · ${t("CompanyVideos.moveEarlier")}`} onClick={() => move(index, index - 1)}>
                <ArrowUp size={17} aria-hidden="true" />
              </button>
              <button type="button" disabled={index === rows.length - 1} title={t("CompanyVideos.moveLater")}
                aria-label={`${link(index)} · ${t("CompanyVideos.moveLater")}`} onClick={() => move(index, index + 1)}>
                <ArrowDown size={17} aria-hidden="true" />
              </button>
            </>}
            <button type="button" className={styles.remove} aria-label={t("ProfileLinks.remove", { number: index + 1 })}
              onClick={() => remove(index)}><Trash2 size={15} aria-hidden="true" />{t("FocusStory.remove")}</button>
          </div>}
          {error && <p id={errorId} className={styles.error} role="status">{error}</p>}
        </li>;
      })}
    </ol>
    <div className={styles.footer}>
      {empty < 0 && rows.length < MAX_VIDEO_REELS && <button type="button" className={styles.add}
        onClick={() => change([...value, { url: "", title: "" }], value.length)}>
        <Plus size={17} aria-hidden="true" />{t("CompanyVideos.add")}
      </button>}
      {undo?.after === value && <button type="button" onClick={() => change(undo.before, undo.index)}>
        <Undo2 size={16} aria-hidden="true" />{t("BrowserWorkspace.undo")}
      </button>}
      {!!value.length && <span dir="ltr">{value.length} / {MAX_VIDEO_REELS}</span>}
    </div>
  </div>;
}

// These fields live in a larger profile or company form.
function preventSubmit(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
}
