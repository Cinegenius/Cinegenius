import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Legacy names entered by others are not public profiles. Keep original records
// private; neither metadata nor a redirect may disclose the named person.
export default function PersonPage() {
  notFound();
}
