"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useViewState } from "@/lib/use-view-state";

const CommunityBoard = dynamic(() => import("@/components/CommunityBoard"));

/** Load the board near the viewport, then keep drafts and open forms mounted. */
export default function HomeCommunityBoard({ loggedIn }: { loggedIn: boolean }) {
  const t = useTranslations("home");
  const root = useRef<HTMLDivElement>(null);
  // Back can land below the observer's range. Restore the board, never its content.
  const [visible, setVisible] = useViewState("home.boardVisible", false);

  useEffect(() => {
    if (visible) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    if (!root.current) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (active && entries.some(entry => entry.isIntersecting)) {
        active = false;
        setVisible(true);
      }
    }, { rootMargin: "300px 0px" });
    observer.observe(root.current);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [visible, setVisible]);

  return <div ref={root} className="home-section-divider home-section-divider--wide">
    {visible ? <CommunityBoard loggedIn={loggedIn} /> : <div className="site-container py-4"><Link href="/community" className="inline-flex min-h-11 items-center text-sm text-gold">{t("boardSeeAll")}</Link></div>}
  </div>;
}
