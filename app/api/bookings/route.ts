import { listingCurrency } from "@/lib/currency";
import { localizedNotification } from "@/lib/i18n/notification-copy";
// Required Supabase table:
// CREATE TABLE IF NOT EXISTS bookings (
//   id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
//   ref text NOT NULL UNIQUE,
//   user_id text NOT NULL,
//   listing_id text,
//   listing_title text NOT NULL,
//   listing_type text NOT NULL,
//   start_date date NOT NULL,
//   end_date date NOT NULL,
//   days integer NOT NULL DEFAULT 1,
//   daily_rate numeric NOT NULL DEFAULT 0,
//   subtotal numeric NOT NULL DEFAULT 0,
//   platform_fee numeric NOT NULL DEFAULT 0,
//   total numeric NOT NULL DEFAULT 0,
//   notes text,
//   status text NOT NULL DEFAULT 'pending',
//   created_at timestamptz DEFAULT now()
// );
// CREATE INDEX bookings_user_id_idx ON bookings(user_id, created_at DESC);

import {appLocale, DEFAULT_EMAIL_LOCALE} from "@/lib/i18n/locales";
import {bookingDays} from "@/lib/booking-request";
import { db } from "@/lib/db";
import { requireAuth, getCurrentUser } from "@/lib/auth";
import { clerkClient } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { sendNewBookingEmail } from "@/lib/email";
import { getTranslations as getResponseTranslations } from "next-intl/server";

function generateRef(): string {
  return "CG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

// POST /api/bookings — create a booking
export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const body = await req.json();
  const { listingId, startDate, endDate, notes } = body;

  if (!listingId || !startDate || !endDate) {
    return NextResponse.json({ error: tResponse('System.m_3b85b95ef017') }, { status: 400 });
  }

  // SECURITY: read price and title server-side from DB — never trust client
  const { data: listing } = await db
    .from("privacy_visible_listings")
    .select("id, title, type, price, metadata, user_id, published")
    .eq("id", listingId)
    .eq("published", true)
    .maybeSingle();

  if (!listing) return NextResponse.json({ error: tResponse('System.m_853de52d816c') }, { status: 404 });
  if (listing.user_id === userId) return NextResponse.json({ error: tResponse('System.m_434858c76794') }, { status: 400 });

  // Compute days server-side
  const start = new Date(startDate);
  const end   = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    return NextResponse.json({ error: tResponse('System.m_30af6a8382bf') }, { status: 400 });
  }
  const days         = bookingDays(startDate, endDate);
  const listingTitle = listing.title;
  const dailyRate    = Number(listing.price) || 0;
  const currency = listingCurrency(listing.metadata);
  if ((body.expectedCurrency !== undefined && body.expectedCurrency !== currency) || (body.expectedPrice !== undefined && body.expectedPrice !== dailyRate)) return NextResponse.json({error:tResponse("System.requestFailed")},{status:409});
  const subtotal  = dailyRate * days;
  const platformFee = 0;
  const total     = subtotal;
  const ref       = generateRef();

  const { data: booking, error } = await db
    .from("bookings")
    .insert({
      ref,
      user_id: userId,
      listing_id: listing.id,
      listing_title: listing.title,
      listing_type: listing.type,
      start_date: startDate,
      end_date: endDate,
      days,
      daily_rate: dailyRate,
      currency,
      subtotal,
      platform_fee: platformFee,
      total,
      notes: typeof notes === "string" ? notes.slice(0, 1000) : null,
      status: "pending",
    })
    .select("id, ref")
    .single();

  if (error?.message === "service_inquiry_required") return NextResponse.json({error:tResponse("ManagedServices.useInquiry")},{status:409});
  if (error) {
    console.error("Booking insert failed", {code: error.code ?? "UNKNOWN"});
    return NextResponse.json({ error: tResponse('System.m_12b6f4e80f14') }, { status: 500 });
  }

  // In-app notification for the buyer
  await db.from("notifications").insert({
    user_id: userId,
    type: "booking_request",
    ...localizedNotification({ title: { key: "bookingSentTitle" }, body: { key: "bookingSentBody", values: {title: listingTitle, ref} } }),

    href: `/dashboard?tab=bookings`,
  });

  // Notify + email the listing owner (fire-and-forget)
  try {
    const { data: senderProfile } = await db
      .from("profiles")
      .select("display_name")
      .eq("user_id", userId)
      .maybeSingle();
    const guestName = senderProfile?.display_name ?? "Jemand";

    if (listingId) {
      const { data: listingData } = await db
        .from("listings")
        .select("user_id")
        .eq("id", listingId)
        .maybeSingle();

      if (listingData?.user_id && listingData.user_id !== userId) {
        let ownerUser = null;
        try {
          ownerUser = await (await clerkClient()).users.getUser(listingData.user_id);
        } catch { /* In-app delivery must not depend on the email account lookup. */ }
        const ownerLocale = appLocale(ownerUser?.locale) ?? appLocale(ownerUser?.privateMetadata?.cinegeniusLocale) ?? appLocale(ownerUser?.unsafeMetadata?.cinegeniusLocale) ?? appLocale(ownerUser?.unsafeMetadata?.locale) ?? appLocale(ownerUser?.publicMetadata?.locale) ?? DEFAULT_EMAIL_LOCALE;
        await db.from("notifications").insert({
          user_id: listingData.user_id,
          type: "booking_request",
          ...localizedNotification({ title: { key: "bookingIncomingTitle" }, body: { key: "bookingIncomingBody", values: {name: guestName, title: listingTitle} } }),

          href: "/dashboard?tab=bookings",
        });

        const ownerEmail = ownerUser?.emailAddresses[0]?.emailAddress;
        if (ownerEmail) await sendNewBookingEmail(ownerEmail, listingTitle, guestName, ownerLocale);
      }
    }
  } catch { /* email is best-effort */ }

  return NextResponse.json({ id: booking.id, ref: booking.ref });
}

// GET /api/bookings — list bookings for current user, or single by ?ref=CG-XXXXX
// ?incoming=true → requests for listings owned by the current user
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ bookings: [] });
  const { userId } = user;

  const searchParams = new URL(req.url).searchParams;
  const listingId = searchParams.get("listingId");
  if (listingId) {
    const {data: listing, error} = await db.from("privacy_visible_listings")
      .select("id,title,type,price,metadata,user_id").eq("id",listingId).eq("published",true).maybeSingle();
    if (error) return NextResponse.json({error:tResponse("System.requestFailed")},{status:503});
    if (!listing || listing.user_id === userId) return NextResponse.json({error:tResponse("System.requestFailed")},{status:404});
    return NextResponse.json({quote:{id:listing.id,title:listing.title,type:listing.type,price:Number(listing.price)||0,currency:listingCurrency(listing.metadata)}},{headers:{"Cache-Control":"private, no-store"}});
  }
  const ref      = searchParams.get("ref");
  const incoming = searchParams.get("incoming") === "true";

  if (ref) {
    const { data } = await db
      .from("bookings")
      .select("currency, id, ref, listing_id, listing_title, listing_type, start_date, end_date, days, daily_rate, subtotal, platform_fee, total, notes, status, created_at")
      .eq("user_id", userId)
      .eq("ref", ref)
      .maybeSingle();
    if (!data) return NextResponse.json({ error: tResponse('System.m_e3ebaa16dd9d') }, { status: 404 });
    return NextResponse.json({ booking: data });
  }

  if (incoming) {
    // Get listing IDs owned by this user
    const { data: ownedListings } = await db
      .from("listings")
      .select("id")
      .eq("user_id", userId)
      .limit(500);
    const ownedIds = (ownedListings ?? []).map((l) => l.id);
    if (ownedIds.length === 0) return NextResponse.json({ bookings: [] });

    const { data } = await db
      .from("bookings")
      .select("currency, id, ref, user_id, listing_id, listing_title, listing_type, start_date, end_date, days, daily_rate, total, notes, status, created_at")
      .in("listing_id", ownedIds)
      .order("created_at", { ascending: false })
      .limit(100);

    // Enrich with booker display_name
    const bookerIds = [...new Set((data ?? []).map((b) => b.user_id))];
    const nameMap: Record<string, string> = {};
    if (bookerIds.length > 0) {
      const { data: profiles } = await db
        .from("profiles")
        .select("user_id, display_name")
        .in("user_id", bookerIds);
      (profiles ?? []).forEach((p) => { nameMap[p.user_id] = p.display_name ?? "Unbekannt"; });
    }

    const enriched = (data ?? []).map((b) => ({ ...b, booker_name: nameMap[b.user_id] ?? "Unbekannt" }));
    return NextResponse.json({ bookings: enriched });
  }

  const { data } = await db
    .from("bookings")
    .select("currency, id, ref, listing_title, listing_type, start_date, end_date, days, total, status, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json({ bookings: data ?? [] });
}
