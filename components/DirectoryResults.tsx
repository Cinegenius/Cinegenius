"use client";

import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import styles from "./DirectoryResults.module.css";
import { ContentTranslationNotice } from "@/components/ContentTranslation";
import type { ReactNode } from "react";
import type { DirectoryView } from "./DirectoryViewControls";

/** One responsive result layout; the map mounts only when explicitly selected. */
export default function DirectoryResults({ view, map, children, filmjournal: filmjournalRequested = false }: {
  filmjournal?: boolean;
  view: DirectoryView;
  map: ReactNode;
  children: ReactNode;
}) {
  const filmjournal = useNativeFilmjournal() && filmjournalRequested;
  return <div className={filmjournal ? `directory-results ${styles.filmjournal}` : "directory-results"} data-filmjournal-directory={filmjournal || undefined} data-view={view}>
    {view === "map" && <div className="directory-results-map">{map}</div>}
    <div className="directory-results-content"><ContentTranslationNotice />{children}</div>
  </div>;
}
