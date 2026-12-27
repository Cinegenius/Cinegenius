"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useAuth, useSession } from "@/lib/public-session";
import type { ReviewScope } from "@/lib/inventory-review";

const day = 24 * 60 * 60 * 1000;
const overview = "/dashboard/inventory-review";
const inactive = () => null;
type Listener = () => void;

// A reminder is a pending task, separate from the inbox's read receipts. Keep
// only the destination in memory and share one request between bell and inbox.
function startReminder(account: string) {
  let href: string | null = null;
  let nextCheck = 0;
  let timer: number | undefined;
  let pending: AbortController | null = null;
  const listeners = new Set<Listener>();
  function publish(next: string | null) {
    if (next === href) return;
    href = next;
    listeners.forEach(listener => listener());
  }
  async function refresh() {
    if (pending || Date.now() < nextCheck || document.visibilityState !== "visible" || navigator.onLine === false) return;
    const controller = new AbortController();
    pending = controller;
    let delay = day;
    try {
      const response = await fetch("/api/inventory-review", {
        cache: "no-store", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
      });
      if (!response.ok) throw new Error();
      const data: { account: string; scopes: ReviewScope[] } = await response.json();
      if (controller.signal.aborted) return;
      if (data?.account !== account || !Array.isArray(data.scopes)) throw new Error();
      const due = data.scopes.filter(scope => scope.due === true);
      const first = due[0];
      if (!first) publish(null);
      else if (due.length > 1) publish(overview);
      else publish(overview + (first.companyId === null ? "?personal=1" : "?company=" + encodeURIComponent(first.companyId)));
      for (const scope of data.scopes) {
        const untilDue = Date.parse(scope.dueAt) - Date.now();
        if (!scope.due && untilDue > 0) delay = Math.min(delay, Math.max(60_000, untilDue));
      }
    } catch {
      if (!controller.signal.aborted) publish(null);
      delay = 15 * 60 * 1000;
    } finally {
      if (pending === controller) {
        pending = null;
        nextCheck = Date.now() + delay;
        window.clearTimeout(timer);
        timer = window.setTimeout(refresh, delay);
      }
    }
  }
  function invalidate() {
    pending?.abort();
    pending = null;
    nextCheck = 0;
    publish(null);
    void refresh();
  }
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);
  window.addEventListener("cg:inventory-reviewed", invalidate);
  void refresh();
  return {
    listeners,
    snapshot: () => href,
    stop() {
      pending?.abort();
      pending = null;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("cg:inventory-reviewed", invalidate);
    },
  };
}

const sessions = new Map<string, ReturnType<typeof startReminder>>();

export function useInventoryReminder() {
  const { isLoaded, isSignedIn, userId, sessionId } = useAuth();
  const { session } = useSession();
  const key = isLoaded && isSignedIn && userId && sessionId && session?.status === "active"
    && session.id === sessionId && session.user.id === userId ? JSON.stringify([userId, sessionId]) : null;
  const subscribe = useCallback((listener: Listener) => {
    if (!key || !userId) return () => {};
    const store = sessions.get(key) ?? startReminder(userId);
    sessions.set(key, store);
    store.listeners.add(listener);
    return () => {
      store.listeners.delete(listener);
      if (!store.listeners.size) {
        store.stop();
        sessions.delete(key);
      }
    };
  }, [key, userId]);
  return useSyncExternalStore(subscribe, () => key ? sessions.get(key)?.snapshot() ?? null : null, inactive);
}
