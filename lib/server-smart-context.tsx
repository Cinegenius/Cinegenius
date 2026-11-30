"use client";

import { createContext, type ReactNode } from "react";

/** Current server-confirmed Smart account only. No admin permission or allowlist
 * is exposed. Consumers also compare the current Clerk identity. APIs recheck. */
export const ServerSmartContext = createContext<string | null>(null);

export function ServerSmartProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  return <ServerSmartContext.Provider value={userId}>{children}</ServerSmartContext.Provider>;
}
