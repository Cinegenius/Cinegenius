"use client";

import { useSyncExternalStore } from "react";
import { nativeSimpleAppSnapshot, nativeSimpleAppServerSnapshot, subscribeNativeSimpleApp, nativeFilmjournalSnapshot, subscribeNativeFilmjournal } from "./native-simple-app";

export function useNativeSimpleApp(): boolean {
  return useSyncExternalStore(subscribeNativeSimpleApp, nativeSimpleAppSnapshot, nativeSimpleAppServerSnapshot);
}

export function useNativeFilmjournal(): boolean {
  return useSyncExternalStore(subscribeNativeFilmjournal, nativeFilmjournalSnapshot, nativeSimpleAppServerSnapshot);
}

const undecidedServerSnapshot = (): null => null;

/** The server cannot know the document-start Page-World capability. Defer Work
 * children until the first client decision, including their mount effects. */
export function useNativeSimpleAppDecision(): boolean | null {
  return useSyncExternalStore(subscribeNativeSimpleApp, nativeSimpleAppSnapshot, undecidedServerSnapshot);
}
