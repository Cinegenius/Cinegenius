"use client";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { useLocale } from "next-intl";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { createProjectBrowseMemory, type ProjectBrowseMemory } from "@/lib/project-browse-memory";

const Context = createContext<ProjectBrowseMemory | null>(null);
let hintDisabled = false;
export function disableProjectAppHint() {
  hintDisabled = true;
  document.cookie = "cg-project-app=; Max-Age=0; Path=/; SameSite=Lax";
}
export function NativeProjectBrowseMemory({ children }: { children: ReactNode }) {
  const native = useNativeAppAppearance(), { userId, sessionId, isLoaded } = useAuth(), locale = useLocale();
  // Rotation happens during render: old data are unreachable even before effects run.
  const memory = useMemo(() => createProjectBrowseMemory(JSON.stringify([userId, sessionId, isLoaded, locale])), [userId, sessionId, isLoaded, locale]);
  useEffect(() => {
    if (native && !hintDisabled) document.cookie = `cg-project-app=1; Path=/; SameSite=Lax; Max-Age=86400${location.protocol === "https:" ? "; Secure" : ""}`;
  }, [native]);
  return <Context.Provider value={native ? memory : null}>{children}</Context.Provider>;
}
export const useProjectBrowseMemory = () => useContext(Context);
