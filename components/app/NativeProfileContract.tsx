"use client";

import { useEffect, useState } from "react";
import { nativeProfileContractJSON, type NativeProfilePresentation } from "@/lib/native-profile-contract";

/** Keyed by the current presentation/session scope. Remount hides the old revision immediately. */
export default function NativeProfileContract({value}: {value: NativeProfilePresentation}) {
  const [revision, setRevision] = useState<string | null>(null);
  useEffect(() => {
    // Generate only after hydration. Never persist or use this nonce as authorization.
    if (typeof globalThis.crypto?.randomUUID !== "function") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Bind browser-generated metadata after hydration, not during server rendering.
    setRevision(globalThis.crypto.randomUUID());
  }, []);
  return revision ? <script type="application/json" data-native-profile-contract="v1" dangerouslySetInnerHTML={{__html: nativeProfileContractJSON(value, revision)}} /> : null;
}
