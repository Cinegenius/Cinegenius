"use client";

import { useRef, useSyncExternalStore, useLayoutEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { NativeProjectBrowseMemory } from "@/components/NativeProjectBrowseMemory";
import LegalLanguageNotice from "@/components/LegalLanguageNotice";
import NavigationRestoration from "@/components/NavigationRestoration";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import { ServerAdminContext } from "@/lib/server-admin-context";
import { SiteNavigationProvider } from "@/contexts/SiteNavigationContext";
import SiteNavigationMenu from "@/components/SiteNavigationMenu";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeSimpleAppDecision, useNativeFilmjournal } from "@/lib/use-native-simple-app";
import NativeWorkUnavailable from "@/components/app/NativeWorkUnavailable";
import { useNativeAppContentRegion } from "@/lib/use-native-app-content-region";
import { useNativeAppBootReadiness } from "@/lib/use-native-app-boot-readiness";
import styles from "@/components/app/NativeAppSurface.module.css";
import filmjournal from "@/components/app/NativeFilmjournal.module.css";
import look from "@/components/app/NativeSimpleLook.module.css";
import {nativeWorkTeamContainerAvailable,nativeWorkTeamContainerServer,nativeWorkTeamContainerSubscribe} from "@/lib/native-work-team-container";

import {nativeWorkBrowserContainerAvailable,nativeWorkBrowserContainerServer,nativeWorkBrowserContainerSubscribe} from '@/lib/native-work-browser-container';

export default function AppChrome({ children, initialIsSignedIn, initialAdminUserId = null, initialWorkspaceUserId = null }: { children: ReactNode; initialIsSignedIn: boolean; initialAdminUserId?: string | null; initialWorkspaceUserId?: string | null }) {
  const pathname = usePathname();
  const nativeAppearance = useNativeAppAppearance();
  const simpleApp = useNativeSimpleAppDecision();
  const journal = useNativeFilmjournal();
  const workRoute = pathname === "/work" || pathname.startsWith("/work/") || pathname === "/app/workspace" || pathname.startsWith("/app/workspace/");
  const workPending = workRoute && simpleApp === null;
  const workPaused = workRoute && simpleApp === true;
  const workWithheld = workPending || workPaused;
  const adminArea = pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/services" || pathname.startsWith("/services/");
  const guidedSetup = pathname.startsWith("/profile-setup");
  const browserWorkspace = pathname === '/work' || pathname.startsWith('/work/') || pathname === '/app/workspace';
  const teamContainer=useSyncExternalStore(nativeWorkTeamContainerSubscribe,nativeWorkTeamContainerAvailable,nativeWorkTeamContainerServer)&&pathname==="/work/teams"&&!workWithheld;
  const workContainer=useSyncExternalStore(nativeWorkBrowserContainerSubscribe,nativeWorkBrowserContainerAvailable,nativeWorkBrowserContainerServer)&&pathname==='/work'&&!workWithheld;
  useLayoutEffect(()=>{
    if(!workContainer)return;
    const root=document.documentElement,previous=root.getAttribute('data-cg-native-work-browser-container');
    root.setAttribute('data-cg-native-work-browser-container','v1');
    return()=>{if(previous===null)root.removeAttribute('data-cg-native-work-browser-container');else root.setAttribute('data-cg-native-work-browser-container',previous);};
  },[workContainer]);
  useLayoutEffect(()=>{
    if(!teamContainer)return;
    const root=document.documentElement,previous=root.getAttribute('data-cg-native-work-team-container');
    const style=document.createElement('style');style.dataset.nativeWorkTeamBackground='v1';
    style.textContent='html[data-cg-native-work-team-container="v1"],html[data-cg-native-work-team-container="v1"] body{background:transparent!important;background-image:none!important;}';
    root.setAttribute('data-cg-native-work-team-container','v1');document.head.appendChild(style);
    return()=>{style.remove();if(previous===null)root.removeAttribute('data-cg-native-work-team-container');else root.setAttribute('data-cg-native-work-team-container',previous);};
  },[teamContainer]);
  const content = useRef<HTMLElement>(null);
  useNativeAppContentRegion(nativeAppearance && !guidedSetup, content);
  useNativeAppBootReadiness(nativeAppearance, pathname);

  if(workContainer)return <ServerAdminContext.Provider value={initialAdminUserId}><SiteNavigationProvider><NavigationRestoration/><main data-native-work-browser-container="v1" className="min-h-dvh min-w-0 bg-bg-primary text-text-primary">{children}</main></SiteNavigationProvider></ServerAdminContext.Provider>;

  if(teamContainer)return <ServerAdminContext.Provider value={initialAdminUserId}><SiteNavigationProvider><NavigationRestoration/><main data-native-work-team-container="v1" className="flex h-dvh max-h-dvh min-h-0 min-w-0 flex-col overflow-hidden bg-transparent text-text-primary">{children}</main></SiteNavigationProvider></ServerAdminContext.Provider>;

  if (guidedSetup) {
    return <main data-native-onboarding-surface="v1" className={`flex-1 ${journal ? filmjournal.surface : ""}`}>{children}</main>;
  }

  return <ServerAdminContext.Provider value={initialAdminUserId}>
    <SiteNavigationProvider>
    <NavigationRestoration />
    <Navbar initialIsSignedIn={initialIsSignedIn} initialAdminUserId={initialAdminUserId} initialWorkspaceUserId={initialWorkspaceUserId} />
    <main ref={content} data-browser-workspace={!nativeAppearance && browserWorkspace ? "v1" : undefined} data-native-app-surface={nativeAppearance ? "v1" : undefined} data-native-filmjournal-look={journal ? "v1" : undefined} data-native-simple-look={nativeAppearance && simpleApp === true ? "v1" : undefined} data-native-simple-area={nativeAppearance && simpleApp === true ? pathname.split("/")[1] || "home" : undefined} className={`site-main flex-1 pb-[var(--mobile-nav-clearance)] lg:pb-0 ${nativeAppearance ? styles.surface : ""} ${journal ? filmjournal.surface : nativeAppearance && simpleApp === true ? look.surface : ""}`}>
      <LegalLanguageNotice />
      <NativeProjectBrowseMemory>{workWithheld ? <NativeWorkUnavailable pending={workPending} /> : children}</NativeProjectBrowseMemory>
    </main>
    {!nativeAppearance && !adminArea && !browserWorkspace && pathname !== "/messages" && <Footer />}
    <BottomNav />
    <SiteNavigationMenu />
    </SiteNavigationProvider>
  </ServerAdminContext.Provider>;
}
