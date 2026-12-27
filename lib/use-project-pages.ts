"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/public-session";
import { useProjectBrowseMemory } from "@/components/NativeProjectBrowseMemory";
import { retainProjectPage } from "./project-browse-memory";
import { projectPageQueryKey, projectPageScope, projectPageMatchesPhase, type ProjectPage, type ProjectPageQuery } from "./project-browse-page";

export function useProjectPages(enabled: boolean, query: ProjectPageQuery, extent: number) {
  const memory = useProjectBrowseMemory(), { userId, sessionId, isLoaded } = useAuth();
  const scope = projectPageScope(userId, sessionId), key = projectPageQueryKey(query);
  const [result, setResult] = useState<{ page: ProjectPage; keys: string[]; scope: string } | null>(() => enabled && memory?.page && memory.aliases.includes(key) && projectPageMatchesPhase(memory.page, query) ? { page: memory.page, keys: memory.aliases, scope } : null);
  const [unavailable, setUnavailable] = useState(false), [pending, setPending] = useState(true), [error, setError] = useState(false), [revision, setRevision] = useState(0);
  const [checked, setChecked] = useState<{ scope: string; revision: number } | null>(null);
  const active = useRef<{ scope: string; revision: number } | null>(null);
  const generation = useRef(0), inflight = useRef<AbortController | null>(null), suspended = useRef(false), workCovered = useRef(false);
  const latest = useRef(result);
  const invalidate = useCallback(() => {
    generation.current++; inflight.current?.abort(); inflight.current = null;
    active.current = null; setChecked(null); setPending(true);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (document.visibilityState === "hidden" || suspended.current) return;
      invalidate(); clearTimeout(timer); timer = setTimeout(() => setRevision(n => n + 1), 75);
    };
    const suspend = () => { suspended.current = true; clearTimeout(timer); invalidate(); };
    const resume = () => { if (workCovered.current || document.visibilityState === "hidden") return; suspended.current = false; refresh(); };
    const cover = () => { workCovered.current = true; suspend(); };
    const uncover = () => { workCovered.current = false; resume(); };
    const visibility = () => document.visibilityState === "hidden" ? suspend() : resume();
    window.addEventListener("focus", refresh); window.addEventListener("pageshow", refresh); window.addEventListener("cinegenius:app-resume", refresh);
    window.addEventListener("cinegenius:native-workspace-presented", cover); window.addEventListener("cinegenius:native-workspace-dismissed", uncover);
    document.addEventListener("visibilitychange", visibility);
    return () => { clearTimeout(timer); window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", refresh); window.removeEventListener("cinegenius:app-resume", refresh); window.removeEventListener("cinegenius:native-workspace-presented", cover); window.removeEventListener("cinegenius:native-workspace-dismissed", uncover); document.removeEventListener("visibilitychange", visibility); };
  }, [enabled, invalidate]);
  useEffect(() => {
    if (!enabled || !memory || !isLoaded || (userId && !sessionId) || suspended.current || document.visibilityState === "hidden") return;
    const controller = new AbortController(), run = ++generation.current;
    inflight.current = controller;
    const owns = () => run === generation.current && inflight.current === controller && !suspended.current;
    const valid = () => owns() && !controller.signal.aborted;
    const timeout = setTimeout(() => {
      if (!valid()) return;
      generation.current++; controller.abort(); inflight.current = null; active.current = null;
      setPending(false); setError(true);
    }, 15000);
    const prior = latest.current;
    const sameLive = active.current?.scope === scope && active.current.revision === revision && prior?.scope === scope && prior.keys.includes(key);
    const candidate = sameLive ? prior!.page : memory.aliases.includes(key) ? memory.page : null;
    const cached = projectPageMatchesPhase(candidate, query) ? candidate : null;
    const send = async (body: object) => {
      if (!valid()) throw new DOMException("Aborted", "AbortError");
      const response = await fetch("/api/projects/browse", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, signal: controller.signal, body: JSON.stringify({ scope, ...body }) });
      const data = await response.json();
      if (!valid()) throw new DOMException("Aborted", "AbortError");
      if (!response.ok) throw Object.assign(new Error("project_page_failed"), { code: data.code });
      return data;
    };
    void (async () => {
      // Let layout restoration finish before sending: the initial24 and restored72
      // must not start two revision checks for the same real history entry.
      await Promise.resolve();
      if (!valid()) return;
      setPending(true); setError(false); setUnavailable(false);
      let page = cached;
      // Reserve the saved list geometry while proof is pending. Results are inert,
      // aria-hidden and their images unmounted until this generation is checked.
      if (cached && !sameLive) setResult({ page: cached, keys: [key, cached.queryKey], scope });
      if (page && !sameLive) {
        try { if (!(await send({ mode: "check", query: page.query, ticket: page.ticket })).unchanged) page = null; }
        catch (cause) { if ((cause as { code?: string }).code === "invalid_cursor") page = null; else throw cause; }
      }
      const target = Math.max(24, Math.min(10000, extent));
      for (let restart = 0; restart < 2; restart++) {
        try {
          if (!page) page = await send({ mode: "page", query, limit: 24 }) as ProjectPage;
          if (!projectPageMatchesPhase(page, query)) throw Error("inconsistent_phase");
          while (page.nextCursor && page.items.length < target) {
            const next = await send({ mode: "page", query: page.query, cursor: page.nextCursor, limit: target - page.items.length >= 48 ? 48 : 24 }) as ProjectPage;
            if (!projectPageMatchesPhase(next, query) || next.revision !== page.revision || next.queryKey !== page.queryKey || !next.items.length || next.items.some(item => page!.items.some(old => old.id === item.id))) throw Error("inconsistent_page");
            page = { ...next, items: [...page.items, ...next.items] };
          }
          break;
        } catch (cause) {
          if (restart === 0 && ["catalogue_changed", "invalid_cursor"].includes((cause as { code?: string }).code ?? "")) { page = null; continue; }
          throw cause;
        }
      }
      if (!valid() || !page) return;
      retainProjectPage(memory, page, key);
      latest.current = { page, keys: [key, page.queryKey], scope };
      setResult(latest.current);
      setChecked({ scope, revision });
      active.current = { scope, revision };
      setPending(false);
    })().catch(cause => {
      if (!valid()) return;
      setUnavailable((cause as { code?: string }).code === "unavailable");
      setError(true); setPending(false); active.current = null;
    }).finally(() => { clearTimeout(timeout); if (owns()) inflight.current = null; });
    return () => { controller.abort(); clearTimeout(timeout); if (owns()) inflight.current = null; };
    // Query object is fully represented by its stable canonical key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, memory, key, scope, isLoaded, userId, sessionId, extent, revision]);
  const current = enabled && isLoaded && result?.scope === scope && result.keys.includes(key) && projectPageMatchesPhase(result.page, query) ? result.page : null;
  const checking = !current || checked?.scope !== scope || checked.revision !== revision || error;
  return { page: current, checking, loading: pending || !current && !error, error, unavailable,
    retry: () => { invalidate(); setRevision(n => n + 1); } };
}
