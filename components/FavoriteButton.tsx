"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Heart, AlertCircle } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { connectFavorite, EMPTY_FAVORITE, type FavoriteSnapshot } from "@/lib/favorite-status-store";

interface Props {
  listingId: string;
  listingType: string;
  listingTitle?: string;
  listingCity?: string;
  listingPrice?: number;
  listingImage?: string | null;
  className?: string;
  size?: "sm" | "md";
}

export default function FavoriteButton({ listingId, listingType, className = "", size = "md" }: Props) {
  const ui = useTranslations();
  const { isSignedIn, isLoaded, userId, sessionId } = useAuth();
  const router = useRouter();
  const scope = JSON.stringify([userId, sessionId, listingId]);
  const currentScope = useRef(scope);
  const connection = useRef<ReturnType<typeof connectFavorite> | null>(null);
  const [snapshot, setSnapshot] = useState<{ scope: string; state: FavoriteSnapshot }>({ scope: "", state: EMPTY_FAVORITE });
  const state = snapshot.scope === scope ? snapshot.state : EMPTY_FAVORITE;
  const favorited = state.value, loading = state.pending, failed = !!state.error;
  useLayoutEffect(() => {
    currentScope.current = scope;
    return () => { currentScope.current = ""; };
  }, [scope]);
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId || !sessionId) return;
    const subscription = connectFavorite(userId, sessionId, listingId, state => {
      if (currentScope.current === scope) setSnapshot({ scope, state });
    });
    connection.current = subscription;
    return () => { subscription.disconnect(); if (connection.current === subscription) connection.current = null; };
  }, [listingId, isLoaded, isSignedIn, userId, sessionId, scope]);

  function toggle(event: React.MouseEvent) {
    event.preventDefault(); event.stopPropagation();
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      router.push(`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    if (state.error === "read") connection.current?.retry();
    else void connection.current?.toggle(listingType);
  }
  const action = ui(favorited ? "Ui.text_53968e5832d074" : "Ui.text_9203de1d551aa8");
  return <button type="button" onClick={event => void toggle(event)} disabled={loading || !isLoaded}
    aria-label={failed ? `${ui("System.requestFailed")} ${action}` : action}
    aria-pressed={state.known ? favorited : undefined} title={failed ? ui("System.requestFailed") : action}
    className={`flex min-h-11 min-w-11 items-center justify-center rounded-full border transition-all ${favorited ? "border-crimson/40 bg-crimson/10 text-crimson-light hover:bg-crimson/20" : "border-border bg-bg-primary/70 text-text-muted hover:border-crimson/40 hover:text-crimson-light"} backdrop-blur-sm ${loading ? "cursor-not-allowed opacity-60" : ""} ${className}`}>
    {failed ? <AlertCircle size={size === "sm" ? 16 : 19} aria-hidden="true" /> : <Heart size={size === "sm" ? 14 : 17} aria-hidden="true" className={`${favorited ? "fill-current" : ""} ${loading ? "animate-pulse" : ""}`} />}
  </button>;
}
