import { NextResponse } from "next/server";

// Retired. Cached clients may still ping; acknowledge without reading or storing activity.
export async function POST() {
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
