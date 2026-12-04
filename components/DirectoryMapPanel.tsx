"use client";

import { createContext, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";

export const DirectoryMapActivity = createContext<boolean | undefined>(undefined);

/** Lazy on first opening; retain the same map across local list/grid toggles.
 * Route unmounts and account/session changes still discard the whole instance. */
export default function DirectoryMapPanel({ visible, children, className }: { visible: boolean; children: ReactNode; className?: string }) {
  const { userId, sessionId } = useAuth();
  const scope = JSON.stringify([userId ?? null, sessionId ?? null]);
  return <SessionMapPanel key={scope} visible={visible} className={className}>{children}</SessionMapPanel>;
}
function SessionMapPanel({ visible, children, className }: { visible: boolean; children: ReactNode; className?: string }) {
  const [opened, setOpened] = useState(visible);
  if (visible && !opened) setOpened(true);
  return opened || visible ? <div className={className} hidden={!visible} style={visible ? undefined : { display: "none" }}>
    <DirectoryMapActivity.Provider value={visible}>{children}</DirectoryMapActivity.Provider>
  </div> : null;
}
