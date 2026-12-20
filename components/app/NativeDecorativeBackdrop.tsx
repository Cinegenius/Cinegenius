"use client";

import type { ReactNode } from "react";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";

/** Decorative website artwork only; real content images never enter this gate. */
export default function NativeDecorativeBackdrop({ children }: { children: ReactNode }) {
  return useNativeFilmjournal() ? null : children;
}
