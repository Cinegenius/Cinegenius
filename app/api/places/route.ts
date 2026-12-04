import { isAppLocale } from "@/lib/i18n/locales";
import { NextRequest, NextResponse } from "next/server";
import { resolvePlace } from "@/lib/places/catalog";
import { searchPlaces } from "@/lib/places/search";

const PRIVATE = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams, country = s.get("country") ?? "", region = s.get("region") ?? "", locale = s.get("locale") ?? "de";
  if (!isAppLocale(locale)) return NextResponse.json({ error: "locale" }, { status: 400, headers: PRIVATE });
  // Resolve can echo arbitrary free-form input. Never put that response in a shared cache.
  if (s.has("resolve")) return NextResponse.json(resolvePlace((s.get("resolve") ?? "").slice(0, 300)), { headers: PRIVATE });
  // Output depends exclusively on the versioned public catalogue and URL params,
  // never on session, cookies, inferred locale, user location or inventory visibility.
  return NextResponse.json(searchPlaces(country, region, s.get("q") ?? "", locale), {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=3600", "CDN-Cache-Control": "public, s-maxage=3600", "Vercel-CDN-Cache-Control": "public, s-maxage=3600" },
  });
}
