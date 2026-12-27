import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { profileAccessFor } from "@/lib/profile-privacy-server";
import { hasProfileBasics } from "@/lib/profile-setup-flow";
import { listingPriceLabel } from "@/lib/listing-price";
import { fundusKind, itemSpecs, type ManagedFundusItem, type PublicFundusItem } from "@/lib/fundus";
import type { MarketplaceOffer } from "@/lib/marketplace-offer";
import type { cityWriteFields } from "@/lib/places/catalog";

type Listing = {
  id: string; title: string; description: string | null; category: string; image_url: string | null;
  extra_images: string[] | null; published: boolean; created_at: string; marketplace?: MarketplaceOffer;
  price_currency?: string; rental_type?: string; price?: number; place_original?: string; city?: string; place_city_id?: string;
};
type PublicRow = Listing & { collection?: string; presentation?: PublicFundusItem["mode"]; specs?: Record<string,string> };
const columns = "id,title,description,category,image_url,extra_images,published,created_at";
const prices = "marketplace:metadata->marketplace,price_currency:metadata->>price_currency";
const photos = (row: Listing) => [...new Set([row.image_url, ...(Array.isArray(row.extra_images) ? row.extra_images : [])]
  .filter((src): src is string => typeof src === "string" && !!src))].slice(0,10);

// Read bounded pages with deterministic tie breaking, including accounts with
// many older entries. No loading of the complete listing metadata or private notes.
async function pages<T>(read: (from: number, to: number) => PromiseLike<{data: unknown; error: unknown}>) {
  const items: T[] = [];
  for (;;) {
    const res = await read(items.length, items.length + 199);
    if (res.error || !Array.isArray(res.data)) throw new Error("fundus_read_unavailable");
    items.push(...res.data);
    if (res.data.length < 200) return items;
  }
}

export async function publicFundus(userId: string, viewerId: string | null): Promise<PublicFundusItem[]> {
  try {
    if (!(await profileAccessFor([userId], viewerId)).get(userId)?.profile) return [];
    const [stock, locale, t] = await Promise.all([
      pages<PublicRow>((from,to) => db.from("profile_fundus_items")
        .select(columns + ",marketplace,price_currency,collection,presentation,specs")
        .eq("user_id",userId).order("created_at",{ascending:false}).order("id").range(from,to)),
      getLocale(), getTranslations("MarketplaceOffer"),
    ]);
    // Only an explicitly shared piece opens a section. Old marketplace offers
    // can complement that section, never create an unrelated one.
    const visibleKinds = new Set(stock.map(row => fundusKind(row.category)).filter(Boolean));
    if (!visibleKinds.size) return [];
    const offers = await pages<PublicRow>((from,to) => db.from("privacy_visible_listings")
        .select(columns + ",price,rental_type:metadata->>rental_type," + prices)
        .eq("user_id",userId).is("company_id",null).eq("type","prop").eq("published",true)
        .is("metadata->>fundus_item",null).order("created_at",{ascending:false}).order("id").range(from,to));
    const result: PublicFundusItem[] = [];
    for (const row of [...stock,...offers].sort((a,b) => b.created_at.localeCompare(a.created_at))) {
      const kind = fundusKind(row.category);
      if (!kind || !visibleKinds.has(kind) || !row.title || row.marketplace?.mode === "service") continue;
      const mode = row.presentation ?? row.marketplace?.mode ??
        (row.rental_type === "kauf" ? "sale" : row.rental_type === "beides" ? "both" : "rent");
      const specs = itemSpecs(kind, row.specs ?? { ...row.marketplace, ...row.marketplace?.specs });
      result.push({
        id: row.id, title: row.title, description: row.description ?? "", category: row.category, kind,
        collection: row.collection ?? "", specs, images: photos(row), mode, listingId: row.published ? row.id : null,
        ...(mode === "display" || mode === "crew" ? {} : { priceLabel: listingPriceLabel(row.price, row, "/Tag", locale, t) }),
      });
    }
    return result;
  } catch {
    // Keep the normal profile and its authorized listing links usable on outage.
    console.error("[fundus] profile read unavailable");
    throw new Error("fundus_read_unavailable");
  }
}

export async function fundusIdentity(userId: string) {
  const {data,error} = await db.from("profiles").select("slug,display_name,location,profile_type,profile_types,positions,role")
    .eq("user_id",userId).maybeSingle();
  if (error) throw new Error("fundus_identity_unavailable");
  if (!data || !hasProfileBasics(data) || data.display_name?.includes("@")) return null;
  return { label: data.display_name.trim() as string, slug: (data.slug || userId) as string };
}

type PrivateRow = { revision: number; visibility: ManagedFundusItem["visibility"]; presentation: ManagedFundusItem["mode"];
  shelf: string; collection: string; specs: ManagedFundusItem["specs"]; listings: Listing };
export async function ownedFundus(userId: string) {
  const rows = await pages<PrivateRow>((from,to) => db.from("personal_fundus")
    .select("revision,visibility,presentation,shelf,collection,specs,listings!inner("+columns+",city,place_original,place_city_id,"+prices+")")
    .eq("owner_id",userId).eq("listings.user_id",userId).is("listings.company_id",null).eq("listings.type","prop")
    .order("created_at",{ascending:false}).order("listing_id").range(from,to));
  return rows.map((entry): ManagedFundusItem => {
    const row = entry.listings, kind = fundusKind(row.category);
    if (!kind) throw new Error("fundus_category_unavailable");
    return {
      id:row.id, kind, category:row.category, title:row.title, description:row.description ?? "",
      visibility:entry.visibility, mode:entry.presentation, storage:entry.shelf, collection:entry.collection,
      images:photos(row), revision:entry.revision, specs:entry.specs, published:row.published,
      city:row.place_original || row.city || "", currency:row.price_currency ?? "EUR",
      ...(row.place_city_id ? {selectedCityId:row.place_city_id} : {}),
      rent:String(row.marketplace?.rent_price ?? ""), sale:String(row.marketplace?.sale_price ?? ""),
    };
  });
}

// Only an already published, owner-managed listing can keep a legacy place.
// The save RPC checks both revisions again inside the write transaction.
export async function publishedFundusPlace(userId: string, id: string, revision: number, requestId: string) {
  const {data,error} = await db.from("personal_fundus")
    .select("revision,last_request,listings!inner(city,place_original,place_city_id,place_region_id,place_country_code,place_city_name,place_region_name,place_status)")
    .eq("owner_id",userId).eq("listing_id",id).eq("visibility","marketplace")
    .eq("listings.user_id",userId).is("listings.company_id",null).eq("listings.type","prop").eq("listings.published",true)
    .maybeSingle<{revision:number;last_request:string;listings:ReturnType<typeof cityWriteFields>}>();
  if (error) throw new Error("fundus_read_unavailable");
  if (!data || (data.revision !== revision && data.last_request !== requestId)) return null;
  return data.listings;
}
