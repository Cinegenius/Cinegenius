import DirectoryMapPanel from "./DirectoryMapPanel";
import { ContentTranslationNotice } from "@/components/ContentTranslation";
import type { ReactNode } from "react";
import type { DirectoryView } from "./DirectoryViewControls";

/** One responsive result layout; the map first mounts only when explicitly selected. */
export default function DirectoryResults({ view, map, children }: {
  view: DirectoryView;
  map: ReactNode;
  children: ReactNode;
}) {
  return <div className="directory-results" data-view={view}>
    <DirectoryMapPanel visible={view === "map"} className="directory-results-map">{map}</DirectoryMapPanel>
    <div className="directory-results-content"><ContentTranslationNotice />{children}</div>
  </div>;
}
