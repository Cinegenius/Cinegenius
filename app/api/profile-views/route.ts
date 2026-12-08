import { NextResponse } from "next/server";

// Retired: old clients cannot retrieve identities, visit counts or history.
export function GET() {
  return NextResponse.json({ code: "profile_views_retired" }, {
    status: 410,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
