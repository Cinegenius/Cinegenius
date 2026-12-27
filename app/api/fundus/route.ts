import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { cityWriteFields } from "@/lib/places/catalog";
import { validMarketplaceLocation } from "@/lib/places/marketplace";
import { FUNDUS_UUID, fundusOffer, parseFundusDraft } from "@/lib/fundus";
import { fundusIdentity, ownedFundus, publishedFundusPlace } from "@/lib/fundus-server";
import { validateMarketplaceResponsiblePerson } from "@/lib/responsible-person-server";
import { getListingProvider } from "@/lib/listing-provider";
import { validateListingPublication } from "@/lib/listing-publication";

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control":"private, no-store, max-age=0" } });
}
function changed() {
  revalidateTag("profiles", { expire: 0 });
  revalidateTag("listings", { expire: 0 });
  revalidatePath("/props");
}
export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  try {
    const [items, profile] = await Promise.all([ownedFundus(auth.userId),fundusIdentity(auth.userId)]);
    return reply({ account:auth.userId, items, profile });
  } catch { return reply({code:"failed"},503); }
}
export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const {userId} = auth;
  if (Number(request.headers.get("content-length")) > 32_768) return reply({code:"invalid"},413);
  const body = await request.json().catch(() => null);
  if (!body || body.account !== userId) return reply({code:"conflict"},403);
  const item = parseFundusDraft(body.item, userId);
  if (!item || typeof body.requestId !== "string" || !FUNDUS_UUID.test(body.requestId)) return reply({code:"invalid"},400);
  const market = item.visibility === "marketplace";
  try {
    if (!(await rateLimit("fundus:"+userId,100,60)).allowed ||
        (market && !(await rateLimit("listing:"+userId,10,3600)).allowed)) return reply({code:"limit"},429);
    const metadata = fundusOffer(item);
    if (!metadata) return reply({code:"invalid"},400);
    let place = cityWriteFields(item.city,item.selectedCityId);
    if (market) {
      const valid = validMarketplaceLocation(item.city, place, item.selectedCityId);
      // Older clients may omit a previously verified city ID. Never replace it
      // with a guess, and never accept client-supplied publication flags.
      const prior = item.revision > 0 && (!item.selectedCityId || !valid)
        ? await publishedFundusPlace(userId,item.id,item.revision,body.requestId) : null;
      if (prior && (prior.place_original || prior.city)?.trim() === item.city &&
          (!item.selectedCityId || prior.place_city_id === item.selectedCityId)) {
        place = prior;
      } else if (!valid) return reply({code:"Places.marketplaceRequired"},400);
    }
    if (item.visibility !== "private" && !await fundusIdentity(userId)) return reply({code:"profileNeeded"},409);
    let contact = null;
    if (market) {
      const resolved = await validateMarketplaceResponsiblePerson(undefined,userId,true);
      if (resolved.response || !resolved.person?.profileName) return reply({code:"profileNeeded"},409);
      contact = resolved.person;
      const provider = await getListingProvider(userId,null,null,contact);
      if (validateListingPublication({type:"prop",title:item.title,city:place.city,category:item.category,
        imageUrl:item.images[0],providerAssigned:provider.kind!=="unassigned",providerContactable:Boolean(provider.contactUserId)})) return reply({code:"invalid"},400);
    }
    const {data,error} = await db.rpc("save_personal_fundus",{
      p_owner:userId,p_id:item.id,p_revision:item.revision,p_request:body.requestId,
      p_data:{
        visibility:item.visibility,mode:item.mode,storage:item.storage,collection:item.collection,specs:item.specs,
        listing:{ title:item.title,description:item.description,category:item.category,metadata,
          image_url:item.images[0],extra_images:item.images.slice(1),...place,responsible_person:contact,
          price: (item.mode==="sale" ? metadata.marketplace.sale_price : metadata.marketplace.rent_price) ?? 0 },
      },
    });
    if (error) return error.code==="PT409" ? reply({code:"conflict"},409) : reply({code:"failed"},503);
    if (data==="profile_required") return reply({code:"profileNeeded"},409);
    if (data==="conflict" || data==="restricted" || data==="invalid") return reply({code:data},409);
    if (data!=="saved" && data!=="unchanged") return reply({code:"failed"},503);
    if (item.revision || item.visibility!=="private") changed();
    return reply({id:item.id});
  } catch { return reply({code:"failed"},503); }
}

export async function DELETE(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const body = await request.json().catch(() => null);
  if (!body || body.account !== auth.userId || typeof body.id !== "string" ||
      !FUNDUS_UUID.test(body.id) || !Number.isSafeInteger(body.revision)) return reply({code:"invalid"},400);
  try {
    if (!(await rateLimit("fundus:"+auth.userId,100,60)).allowed) return reply({code:"limit"},429);
    const {data,error} = await db.rpc("delete_personal_fundus",{p_owner:auth.userId,p_id:body.id,p_revision:body.revision});
    if (error) return reply({code:"failed"},503);
    if (data!==true) return reply({code:"conflict"},409);
    changed();
    return reply({ok:true});
  } catch { return reply({code:"failed"},503); }
}
