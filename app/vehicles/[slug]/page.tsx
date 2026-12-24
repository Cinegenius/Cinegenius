import ProfileLinks from '@/components/ProfileLinks';
import {publicProfileLinks} from '@/lib/profile-links';
import { getServiceListingProvider } from "@/lib/managed-services-server";
import ListingProductionSummary from '@/components/ListingProductionSummary';
import { productionContext, publicProductionDetails } from '@/lib/listing-production-details';
import {canReadListingPresentation,listingPresentationMode,type ListingPresentationMode,type ListingPresentationParams} from "@/lib/listing-presentation-access";
import ListingPreviewNotice from "@/components/ListingPreviewNotice";
export const dynamic="force-dynamic";
import { getTranslations as getPageTranslations } from "next-intl/server";
import {placeReadFields} from "@/lib/places/catalog";
import {placeDisplay} from "@/lib/places/core";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import { getLocale, getTranslations } from "next-intl/server";
import MarketplaceOfferSummary from "@/components/MarketplaceOfferSummary";
import { listingPriceLabel, listingPriceMetadata, listingStructuredOffers } from "@/lib/listing-price";
import Link from "next/link";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { auth } from "@clerk/nextjs/server";
import {
  MapPin, CheckCircle, Car, Calendar, Shield,
  ArrowRight, Zap, Pencil,
} from "lucide-react";
import InquiryForm from "@/components/InquiryForm";
import FavoriteButton from "@/components/FavoriteButton";
import ReviewsSection from "@/components/ReviewsSection";
import ReportButton from "@/components/ReportButton";
import VehicleImageGallery from "@/components/VehicleImageGallery";
import ListingProviderCard from "@/components/ListingProviderCard";

async function getVehicle(slug: string, mode: ListingPresentationMode) {
  const locale=await getLocale();
  try {
    const { data, error } = await db
      .from("listings")
      .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id, user_id, company_id, type, category, title, city, price, created_at, image_url, description, metadata, extra_images, responsible_person, published")
      .eq("id", slug)
      .eq("type", "vehicle")
      .maybeSingle();

    if (error) throw new Error(`Fahrzeug konnte nicht geladen werden: ${error.message}`);
    if (!data) { console.error("[getVehicle] no listing found for slug:", slug); return null; }
    if (!await canReadListingPresentation(data,mode)) return null;

  const provider = await getServiceListingProvider(data, null);
  const ownerName = provider.name;

  const rawMetadata = data.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
    ? data.metadata as Record<string, unknown>
    : {};
  const focalPoint = rawMetadata.focal_point && typeof rawMetadata.focal_point === "object"
    ? rawMetadata.focal_point as { x?: unknown; y?: unknown }
    : null;

  const catalog=await getTranslations("MarketplaceCatalog");
  return {
    id: data.id,
    title: data.title,
    type: marketplaceCategoryLabel(data.category ?? "Fahrzeug",catalog),
    make: typeof rawMetadata.make === "string" ? rawMetadata.make.trim() : "",
    model: typeof rawMetadata.model === "string" ? rawMetadata.model.trim() : listingPriceMetadata(rawMetadata).marketplace?.model ?? "",
    year: typeof rawMetadata.year === "number" ? rawMetadata.year : 0,
    color: typeof rawMetadata.color === "string" ? rawMetadata.color : "",
    era: typeof rawMetadata.era === "string" ? rawMetadata.era : null,
    condition: typeof rawMetadata.condition === "string" ? rawMetadata.condition : "Gut",
    location: placeDisplay(placeReadFields(data.city??"",data,locale),data.city??"",locale),
    vendor: ownerName,
    dailyRate: data.price ?? 0,
    productionDetails: publicProductionDetails(rawMetadata.production_details, productionContext('vehicle',data.category,listingPriceMetadata(rawMetadata).marketplace?.mode ?? (rawMetadata.rental_type === 'kauf' ? 'sale' : undefined))!),
    profileLinks: publicProfileLinks(rawMetadata.profile_links),
    pricing: listingPriceMetadata(rawMetadata),
      marketplaceCategory:data.category ?? "Bild-Fahrzeug",
    image: data.image_url ?? "",
    tags: (data.created_at && (Date.now() - new Date(data.created_at as string).getTime() < 3 * 24 * 60 * 60 * 1000) ? ["Neu"] : []) as string[],
    instantBook: false,
    verified: false,
    delivery: rawMetadata.delivery === true,
    focalPoint: typeof focalPoint?.x === "number" && typeof focalPoint?.y === "number"
      ? { x: focalPoint.x, y: focalPoint.y }
      : null,
    description: data.description ?? "",
    ownerId: provider.contactUserId ?? "",
    ownerName,
    provider,
    extra_images: data.extra_images ?? [],
  };
  } catch (error) {
    console.error("[getVehicle] failed:", error);
    throw error;
  }
}

export async function generateMetadata({
  params,searchParams,
}: ListingPresentationParams): Promise<Metadata> {
  const pageCopy = await getPageTranslations("PageCopy");
  try {
    const { slug } = await params;
    const mode=await listingPresentationMode(searchParams);
    const vehicle = await getVehicle(slug,mode);
    const market=await getTranslations("MarketplaceOffer"),locale=await getLocale();
    if (!vehicle) return {robots:{index:false,follow:false}};
    if(mode.preview)return{title:vehicle.title,robots:{index:false,follow:false}};
    const title = vehicle.title ?? "Fahrzeug";
    return {
    alternates: { canonical: `https://www.cinegenius.co/vehicles/${encodeURIComponent(slug)}` },
      title,
      description: pageCopy("p_b310d30e5a6b", { value0: String(vehicle.type), value1: String(listingPriceLabel(vehicle.dailyRate,vehicle.pricing,"/Tag",locale,market)) }),
      openGraph: {
        title: `${title} | CineGenius`,
        description: pageCopy("p_fc8a627c6c07", { value0: String(vehicle.type) }),
        ...(vehicle.image ? { images: [{ url: vehicle.image, width: 800, height: 600, alt: title }] } : {}),
      },
    };
  } catch (e) {
    console.error("[vehicle generateMetadata]", e);
    return {};
  }
}

export default async function VehicleDetailPage({
  params,searchParams,
}: ListingPresentationParams) {
  const pageCopy = await getPageTranslations("PageCopy");
  const uiText = await getTranslations();

  const { slug } = await params;
  const { userId } = await auth();
  const mode=await listingPresentationMode(searchParams);
  const vehicle = await getVehicle(slug,mode);
  const market=await getTranslations("MarketplaceOffer"),locale=await getLocale();
  if (!vehicle) notFound();
  const isOwner = !!userId && userId === vehicle.ownerId;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": vehicle.title,
    "description": vehicle.description || pageCopy("p_29049e735211", { value0: String(vehicle.type) }),
    "image": vehicle.image,
    "category": vehicle.type,
    offers:listingStructuredOffers(vehicle.dailyRate,vehicle.pricing),
  };

  return (
    <div data-frame-item="vehicle" className="pt-16 min-h-screen">
      {mode.preview?<ListingPreviewNotice id={vehicle.id}/>:<JsonLd data={jsonLd} />}
      <div data-item-shell className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div data-item-return className="flex items-center gap-2 text-xs text-text-muted mb-6">
          <Link href="/" className="hover:text-gold transition-colors">{uiText("Ui.text_3a78695388b38b")}</Link>
          <span>/</span>
          <Link href="/vehicles" className="hover:text-gold transition-colors">{uiText("footer.links_vehicles")}</Link>
          <span>/</span>
          <span className="text-text-secondary truncate">{vehicle.title}</span>
        </div>

        <header data-offer-heading className="mb-6 min-w-0 space-y-3">
          <h1 className="min-w-0 break-words font-display text-3xl font-bold leading-tight text-text-primary sm:text-4xl [overflow-wrap:anywhere]">{vehicle.title}</h1>
          <span className="inline-block max-w-full break-words rounded-full border border-border bg-bg-elevated px-3 py-1 text-sm text-text-muted">{vehicle.type}</span>
        </header>

        <div data-item-columns className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="min-w-0 lg:col-span-2 space-y-6">
            <div className="relative">
              <VehicleImageGallery
                title={vehicle.title}
                image={vehicle.image}
                extraImages={vehicle.extra_images}
                focalPoint={vehicle.focalPoint}
              />
              <div className="absolute top-4 left-4 flex gap-2">
                {vehicle.instantBook && (
                  <span className="px-3 py-1 bg-gold text-bg-primary text-xs font-semibold rounded-full flex items-center gap-1">{uiText.rich("Ui.text_d64964f565b304", { part1: () => (<Zap size={11} />) })}</span>
                )}
                {vehicle.verified && (
                  <span className="px-3 py-1 bg-bg-primary/80 border border-border text-text-secondary text-xs rounded-full flex items-center gap-1">{uiText.rich("Ui.text_712de43869af36", { part1: () => (<CheckCircle size={11} className="text-success" />) })}</span>
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-3" data-offer-actions>
              <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-11 [&_button]:min-w-11">
                  {isOwner && (
                    <Link href="/dashboard?tab=listings"
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-gold/40 text-gold text-xs font-medium rounded-lg hover:bg-gold/10 transition-colors">{uiText.rich("Ui.text_603ead2ae843f0", { part1: () => (<Pencil size={12} />) })}</Link>
                  )}
                  <FavoriteButton
                    listingId={vehicle.id}
                    listingType="vehicle"
                    listingTitle={vehicle.title}
                    listingCity={vehicle.location}
                    listingPrice={vehicle.dailyRate}
                    listingImage={vehicle.image}
                  />
                  <ReportButton listingId={vehicle.id} />
              </div>
              <p className="flex min-w-0 flex-wrap items-center gap-1 break-words text-sm text-text-muted [&_svg]:shrink-0 [overflow-wrap:anywhere]">
                <MapPin size={14} /> {vehicle.location} · {vehicle.vendor}
              </p>
              <div className="flex flex-wrap gap-2">
                {vehicle.tags.map((t) => (
                  <span key={t} className="px-3 py-1 bg-bg-elevated border border-border text-text-secondary text-xs rounded-full">{t}</span>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl border border-border bg-bg-secondary">
              <h2 className="font-semibold text-text-primary mb-3">{uiText("Ui.text_b74f22ce5ac411")}</h2>
              <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere]">
                {"description" in vehicle && vehicle.description
                  ? String(vehicle.description)
                  : uiText("Ui.text_4d02e3a23026f2", { value1: String(vehicle.make), value2: String(vehicle.model), value3: String(vehicle.year > 0 ? uiText("Ui.text_5a645beba35392", { value1: String(vehicle.year) }) : ""), value4: String(vehicle.condition.toLowerCase()), value5: String(vehicle.delivery ? uiText("Ui.text_00765e09a9664c") : vehicle.location ? uiText("Ui.text_2b67c088c59a94", { value1: String(vehicle.location) }) : "") })
                }
              </p>
            </div>

            <ProfileLinks value={vehicle.profileLinks}/>
            <MarketplaceOfferSummary category={vehicle.marketplaceCategory} price={vehicle.dailyRate} metadata={vehicle.pricing} />
            <ListingProductionSummary context={productionContext("vehicle",vehicle.marketplaceCategory,vehicle.pricing.marketplace?.mode ?? (vehicle.pricing.rental_type === "kauf" ? "sale" : undefined))!} value={vehicle.productionDetails} />

            {(vehicle.make || vehicle.model || vehicle.year > 0 || vehicle.color) && (
              <div className="p-5 rounded-xl border border-border bg-bg-secondary">
                <h2 className="font-semibold text-text-primary mb-4 flex items-center gap-2">{uiText.rich("Ui.text_9efaf7df880fdb", { part1: () => (<Car size={16} className="text-gold" />) })}</h2>
                <div className="grid min-w-0 grid-cols-2 gap-4 sm:grid-cols-3">
                  {[
                    { label: uiText("Ui.text_9badc274ec9504"), value: vehicle.make || "—" },
                    { label: uiText("MarketplaceOffer.fields.model"), value: vehicle.model || "—" },
                    { label: uiText("Ui.text_1145a55035d8d6"), value: vehicle.year > 0 ? String(vehicle.year) : "—" },
                    { label: uiText("Ui.text_a952c8f76f58ad"), value: vehicle.color || "—" },
                    { label: uiText("Ui.text_c01f139341c7ba"), value: vehicle.era ?? uiText("Ui.text_eef6c7f6ddd406") },
                    { label: uiText("props.conditionLabel"), value: vehicle.condition },
                  ].map(({ label, value }) => (
                    <div key={label} className="min-w-0">
                      <p className="text-xs uppercase tracking-widest text-text-muted font-semibold mb-1">{label}</p>
                      <p className="break-words text-sm font-medium text-text-primary [overflow-wrap:anywhere]">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {vehicle.delivery !== undefined && (
              <div className="p-5 rounded-xl border border-border bg-bg-secondary">
                <h2 className="font-semibold text-text-primary mb-3 flex items-center gap-2">{uiText.rich("Ui.text_caabca627ea8db", { part1: () => (<Calendar size={16} className="text-gold" />) })}</h2>
                <div className="space-y-3 text-sm text-text-secondary">
                  <div className="flex justify-between py-2">{uiText.rich("Ui.text_32322ffdc13f16", { part1: chunks => (<span>{chunks}</span>), value3: () => (vehicle.delivery ? uiText("common.available") : uiText("Ui.text_f58e79dff3c014")), part2: chunks => (<span className={vehicle.delivery ? "text-success font-medium" : "text-text-muted"}>{chunks}</span>) })}</div>
                </div>
              </div>
            )}
          </div>

          <div data-item-sidebar className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className="p-6 rounded-2xl border border-border bg-bg-secondary">
                <div className="mb-5">
                  <span className="font-display text-3xl font-bold text-gold">{listingPriceLabel(vehicle.dailyRate,vehicle.pricing,"/Tag",locale,market)}</span>
                  <span className="text-text-muted text-sm">{uiText("Ui.text_2bf4c50be2aec3")}</span>
                </div>

                {vehicle.provider.service ? <p className="mb-3 text-sm text-text-secondary">{uiText("ManagedServices.useInquiry")}</p> : vehicle.ownerId ? <Link
                  href={`/booking/checkout?type=vehicle&id=${vehicle.id}&title=${encodeURIComponent(vehicle.title)}&price=${vehicle.dailyRate}`}
                  className="block w-full py-3.5 bg-gold text-bg-primary font-semibold text-center rounded-xl hover:bg-gold-light transition-colors flex items-center justify-center gap-2 mb-3"
                >{uiText.rich("Ui.text_84219c9af6466b", { part1: () => (<Calendar size={16} />) })}</Link> : <p className="mb-3 rounded-lg border border-gold/30 bg-gold/10 p-3 text-xs leading-5 text-text-secondary">{uiText("Ui.text_f43ef22d799759")}</p>}

                {"ownerId" in vehicle && vehicle.ownerId ? (
                  <InquiryForm serviceScope={vehicle.provider.service?.id}
                    listingId={vehicle.id}
                    listingTitle={vehicle.title}
                    listingType="vehicle"
                    ownerId={vehicle.ownerId as string}
                    ownerName={vehicle.ownerName as string}
                  />
                ) : (
                  <div className="mt-4 flex items-start gap-2 p-3 bg-gold-subtle rounded-lg border border-gold/20">
                    <Shield size={14} className="text-gold shrink-0 mt-0.5" />
                    <p className="text-xs text-text-muted leading-relaxed">{uiText("Ui.text_97454add1d86a2")}</p>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-text-primary text-sm">{uiText("profile.catAnbieterLabel")}</h3>
                <ListingProviderCard provider={vehicle.provider} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-border mb-12">
          <ReviewsSection
            targetId={vehicle.id}
            targetType="vehicle"
            targetName={vehicle.title}
          />
        </div>

        <div className="mt-0 pt-8 border-t border-border">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-2xl font-bold text-text-primary">{uiText("Ui.text_e254416128fcec")}</h2>
            <Link href="/vehicles" className="text-sm text-gold hover:text-gold-light flex items-center gap-1">{uiText.rich("Ui.text_85c18f09370e39", { part1: () => (<ArrowRight size={14} />) })}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
