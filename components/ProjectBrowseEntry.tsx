"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/public-session";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import ProjectsContent from "@/app/projects/ProjectsContent";
import { nativeAppAppearanceSnapshot, useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useProjectBrowseMemory, disableProjectAppHint } from "./NativeProjectBrowseMemory";
import { viewRecord, writeViewRecord } from "@/lib/navigation-context";
import { projectMainRoute } from "@/lib/project-browse-page";
import { setProjectRestore } from "@/lib/project-browse-memory";
import type { BrowseProject } from "@/lib/projects-browse";
import type { ProjectCategoryId } from "@/lib/project-category-filter";

export default function ProjectBrowseEntry({ paged, projects, category = null }: { paged: boolean; projects: BrowseProject[]; category?: ProjectCategoryId | null }) {
  const native = useNativeAppAppearance(), memory = useProjectBrowseMemory();
  const { userId, sessionId, isLoaded } = useAuth();
  const path = usePathname(), router = useRouter(), t = useTranslations("common");
  const key = JSON.stringify([path, userId, sessionId, isLoaded]);
  const [ready, setReady] = useState("");
  const webRefresh = useRef(false);
  useLayoutEffect(() => {
    if (!paged || !projectMainRoute(path)) return;
    if (!native) { if (!nativeAppAppearanceSnapshot() && !webRefresh.current) { webRefresh.current = true; disableProjectAppHint(); router.refresh(); } return; }
    if (!isLoaded || (userId && !sessionId) || !memory) return;
    const owner = userId ?? "guest", current = viewRecord(history.state, path, owner), saved = memory.views.get(path);
    // Real Back history wins. A new main-tab entry may reuse only this session's
    // previous controls; never replace Next's own routing state or move history.
    if (!Object.keys(current.fields).length && saved) {
      writeViewRecord(path, owner, saved);

    }
    const scroll = current.nativeScroll ?? saved?.nativeScroll;
    if (scroll?.session === (sessionId ?? null)) setProjectRestore(memory, { path, session: sessionId ?? null, y: scroll.y });
    // Restore history controls before mounting hooks that write their defaults.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(key);
    const cancel = () => { setProjectRestore(memory, null); };
    window.addEventListener("wheel", cancel, { passive: true }); window.addEventListener("touchstart", cancel, { passive: true });
    return () => { window.removeEventListener("wheel", cancel); window.removeEventListener("touchstart", cancel); };
  }, [paged, native, isLoaded, userId, sessionId, memory, key, path, router]);
  if (!paged) return <ProjectsContent projects={projects} category={category} />;
  if (!native || !isLoaded || ready !== key || !projectMainRoute(path)) return <p role="status" className="site-container py-6">{t("loading")}</p>;
  return <ProjectsContent projects={[]} category={category} paged />;
}
