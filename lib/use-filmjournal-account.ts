"use client";

import { useAuth, useSession } from "@clerk/nextjs";
import { useNativeFilmjournal } from "./use-native-simple-app";
import { nativeBootSession } from "./native-app-boot-readiness";

/** Reader identity only; Clerk, drafts and server authorization remain unchanged. */
export function useFilmjournalAccount() {
  const auth = useAuth();
  const current = useSession();
  const filmjournal = useNativeFilmjournal();
  if (!filmjournal) return auth;
  const state = nativeBootSession({
    authLoaded: auth.isLoaded, sessionLoaded: current.isLoaded,
    signedIn: auth.isSignedIn, userId: auth.userId, sessionId: auth.sessionId,
    session: current.session,
  });
  if (state === "member" || state === "guest") return auth;
  return { ...auth, userId: null, sessionId: null, isLoaded: false, isSignedIn: false };
}
