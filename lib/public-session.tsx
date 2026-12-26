"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAuth as useClerkAuth, useClerk as useClerkClient, useSession as useClerkSession, useUser as useClerkUser } from "@clerk/nextjs";

// Read-only presentation state for surfaces shared by guests and members.
// The server still checks every request. A guest cannot obtain a session/token.
const guest = {
  auth: { isLoaded: true, isSignedIn: false, userId: null, sessionId: null, orgId: null, getToken: async () => null },
  account: { isLoaded: true, isSignedIn: false, user: null },
  session: { isLoaded: true, isSignedIn: false, session: null },
  client: { loaded: true, signOut: async () => { throw new Error("no_active_session"); } },
} as const;

type Session = {
  auth: Pick<ReturnType<typeof useClerkAuth>, "isLoaded" | "isSignedIn" | "userId" | "sessionId" | "orgId" | "getToken">;
  account: ReturnType<typeof useClerkUser>;
  session: ReturnType<typeof useClerkSession>;
  client: Pick<ReturnType<typeof useClerkClient>, "loaded" | "signOut">;
};

const PublicSession = createContext<Session | typeof guest>(guest);

/** Mounted inside the real provider whenever an account may be in use. */
export function ConnectedSession({ children }: { children: ReactNode }) {
  const auth = useClerkAuth();
  const account = useClerkUser();
  const session = useClerkSession();
  const client = useClerkClient();
  return <PublicSession.Provider value={{ auth, account, session, client }}>{children}</PublicSession.Provider>;
}

export const useAuth = () => useContext(PublicSession).auth;
export const useUser = () => useContext(PublicSession).account;
export const useSession = () => useContext(PublicSession).session;
export const useClerk = () => useContext(PublicSession).client;
