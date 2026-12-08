"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";

const Context = createContext<{ menuOpen: boolean; openMenu: () => void; closeMenu: () => void; desktopVisibleIds: string[]; setDesktopVisibleIds: Dispatch<SetStateAction<string[]>> } | null>(null);

export function SiteNavigationProvider({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopVisibleIds, setDesktopVisibleIds] = useState<string[]>([]);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const value = useMemo(() => ({ menuOpen, openMenu, closeMenu, desktopVisibleIds, setDesktopVisibleIds }), [menuOpen, openMenu, closeMenu, desktopVisibleIds]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSiteNavigation() {
  const value = useContext(Context);
  if (!value) throw new Error("Site navigation requires SiteNavigationProvider");
  return value;
}
