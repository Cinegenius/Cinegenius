"use client";
import styles from "@/components/OfferDetail.module.css";
import ProfileLinks from '@/components/ProfileLinks';
import ListingProductionSummary from '@/components/ListingProductionSummary';
import { productionContext } from '@/lib/listing-production-details';

import { TranslatedText } from "@/components/ContentTranslation";

import MarketplaceOfferSummary from "@/components/MarketplaceOfferSummary";
import { useTranslations, useLocale } from "next-intl";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import { listingPriceLabel, type ListingPriceMetadata } from "@/lib/listing-price";


import { useState, useEffect } from "react";
import Link from "next/link";
import ContextBackLink from "@/components/ContextBackLink";
import {
  ArrowLeft, Star,
  MapPin, Package, Truck, Pencil,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";

import InquiryForm from "@/components/InquiryForm";
import FavoriteButton from "@/components/FavoriteButton";
import ReviewsSection from "@/components/ReviewsSection";
import ReportButton from "@/components/ReportButton";
import { ProductionCreditsDisplay } from "@/components/ProductionCredits";
import type { ProductionCredit } from "@/lib/production-credits";
import ListingPhotoGallery from "@/components/ListingPhotoGallery";
import ListingProviderCard from "@/components/ListingProviderCard";
import type { ListingProvider } from "@/lib/listing-provider";

type Prop = {
  id: string;
  isFundus?: boolean;
  title: string;
  category: string;
  vendor: string;
  location: string;
  dailyRate: number;
  pricing?: ListingPriceMetadata;
  productionDetails?: Record<string,string>;
  image: string;
  condition: string;
  era: string | null;
  delivery: boolean;
  focalPoint?: { x: number; y: number } | null;
  description?: string;
  profileLinks?: unknown;
  ownerId?: string;
  ownerName?: string;
  provider: ListingProvider;
  extra_images?: string[];
  productionCredits?: ProductionCredit[];
};


const conditionColors: Record<string, string> = {
  "Neuwertig": "text-success border-success/30 bg-success/10",
  "Sehr gut": "text-gold border-gold/30 bg-gold-subtle",
  "Gut": "text-text-secondary border-border bg-bg-elevated",
  "Akzeptabel": "text-text-muted border-border bg-bg-elevated",
};

export default function PropDetail({ prop }: { prop: Prop }) {
  const uiText = useTranslations();






  const { user } = useUser();
  const market=useTranslations("MarketplaceOffer"),catalog=useTranslations("MarketplaceCatalog"),locale=useLocale();
  const service = prop.pricing?.marketplace?.mode === "service";
  const isOwner = !!user && user.id === prop.ownerId;

  const [liveRating, setLiveRating] = useState<{ avg: number; count: number } | null>(null);
  const [myRating, setMyRating] = useState<number>(0);
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    fetch(`/api/listing-ratings?ids=${prop.id}`)
      .then(r => r.json())
      .then(({ ratings, myRatings, eligible: elig }) => {
        if (ratings?.[prop.id]) setLiveRating(ratings[prop.id]);
        if (myRatings?.[prop.id]) setMyRating(myRatings[prop.id]);
        setEligible((elig ?? []).includes(prop.id));
      })
      .catch(() => {});
  }, [prop.id]);

  const canRate = !!user && !isOwner && eligible;

  const handleRate = async (star: number) => {
    if (!canRate) return;
    const prev = myRating;
    setMyRating(star);
    setLiveRating(r => {
      const cur = r ?? { avg: 0, count: 0 };
      const newCount = prev ? cur.count : cur.count + 1;
      const newSum = prev ? cur.avg * cur.count - prev + star : cur.avg * cur.count + star;
      return { avg: Math.round((newSum / newCount) * 10) / 10, count: newCount };
    });
    try {
      await fetch("/api/listing-ratings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing_id: prop.id, owner_id: prop.ownerId, rating: star }),
      });
    } catch {
      setMyRating(prev);
    }
  };

  const images = [prop.image, ...(prop.extra_images ?? [])].filter(Boolean) as string[];

  return (
    <div data-frame-item="prop" className={`pt-16 min-h-screen ${styles.market}`}>
      <div data-item-shell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ContextBackLink href="/props" className="inline-flex items-center gap-2 text-sm text-text-muted hover:text-gold transition-colors mb-6">{uiText.rich("Ui.text_b9e55c90e630d4", { part1: () => (<ArrowLeft size={14} />) })}</ContextBackLink>

        <header data-offer-heading className="mb-6 min-w-0">
            <div className="min-w-0 space-y-3 mb-3">
              <h1 className="min-w-0 break-words font-display text-3xl font-bold leading-tight text-text-primary sm:text-4xl [overflow-wrap:anywhere]">
                <TranslatedText kind="listing" id={prop.id} field="title">{prop.title}</TranslatedText>
              </h1>
            <div data-offer-tags className="flex flex-wrap gap-2 mb-3">
              <span className="max-w-full break-words rounded-full border border-border bg-bg-secondary px-2.5 py-1 text-xs text-text-muted [overflow-wrap:anywhere]">
                {marketplaceCategoryLabel(prop.category,catalog)}
              </span>
              {prop.era && (
                <span className="px-2.5 py-1 bg-gold-subtle border border-gold/20 text-gold text-xs rounded-full">
                  {prop.era}
                </span>
              )}
              {!service&&prop.condition&&<span className={`px-2.5 py-1 border text-xs rounded-full font-medium ${conditionColors[prop.condition] ?? conditionColors["Gut"]}`}>
                {prop.condition}
              </span>}
              {!service && prop.delivery && (
                <span className="px-2.5 py-1 bg-success/10 border border-success/20 text-success text-xs rounded-full flex items-center gap-1">{uiText.rich("Ui.text_0ead3d7dc888ff", { part1: () => (<Truck size={11} />) })}</span>
              )}
            </div>



            </div>



        </header>

        <ListingPhotoGallery images={images} title={prop.title} label={uiText("Ui.text_b4115e7d5bd859")} focalPoint={prop.focalPoint} />

        <div data-item-columns className="flex gap-10 flex-col lg:flex-row">
          {/* LEFT */}
          <div className="flex-1 min-w-0">
            <div data-offer-actions className="mb-5 min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-11 [&_button]:min-w-11">
                {isOwner && (
                  <Link href={prop.isFundus ? `/dashboard/fundus?item=${encodeURIComponent(prop.id)}` : "/dashboard?tab=listings"}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-gold/40 text-gold text-xs font-medium rounded-lg hover:bg-gold/10 transition-colors">{uiText.rich("Ui.text_603ead2ae843f0", { part1: () => (<Pencil size={12} />) })}</Link>
                )}
                <FavoriteButton
                  listingId={prop.id}
                  listingType="prop"
                  listingTitle={prop.title}
                  listingCity={prop.location}
                  listingPrice={prop.dailyRate}
                  listingImage={prop.image}
                />
                <ReportButton listingId={prop.id} />
              </div>
            <div className="flex min-w-0 flex-wrap items-center gap-3 break-words text-sm text-text-muted mb-4 [&_svg]:shrink-0 [overflow-wrap:anywhere]">
              <span className="flex items-center gap-1"><Package size={14} className="text-gold" /> {prop.vendor}</span>
              <span>·</span>
              <span className="flex items-center gap-1"><MapPin size={14} className="text-gold" /> {prop.location}</span>
            </div>
            </div>

            <div className="mb-8">
              <h2 className="font-display text-xl font-bold text-text-primary mb-3">{uiText("Ui.text_23a2f2f64fae98")}</h2>
              {prop.description ? (
                <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere]"><TranslatedText kind="listing" id={prop.id} field="description">{prop.description}</TranslatedText></p>
              ) : (
                <p className="text-text-muted italic text-sm">{uiText("Ui.text_ce2a8b66be4591")}</p>
              )}
            </div>

            {/* Rating */}
            <div data-item-rating className="flex items-center gap-3 py-4 border-y border-border mb-6">
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map((s) => (
                  <button key={s} type="button"
                    onClick={() => handleRate(s)}
                    disabled={!canRate}
                    className={`transition-transform ${canRate ? "hover:scale-110 active:scale-125" : "cursor-default"}`}
                    title={!user ? uiText("Ui.text_0e87ce8126b5d8") : isOwner ? uiText("Ui.text_288d8b63c75378") : !eligible ? uiText("Ui.text_c05dd8c953b77c") : uiText("Ui.text_8dc8762909a7e9", { value1: String(s), value2: String(s !== 1 ? "e" : "") })}>
                    <Star size={18} className={`transition-colors ${s <= (myRating || Math.round(liveRating?.avg ?? 0)) ? "text-gold fill-gold" : "text-border fill-border"}`} />
                  </button>
                ))}
              </div>
              {liveRating && liveRating.count > 0 ? (
                <>{uiText.rich("Ui.text_eda0715004d2ec", { value2: () => (liveRating.avg.toFixed(1)), part1: chunks => (<span className="font-semibold text-text-primary">{chunks}</span>), value4: () => (liveRating.count), count5: liveRating.count, part3: chunks => (<span className="text-text-muted text-sm">{chunks}</span>) })}</>
              ) : (
                <span className="text-text-muted text-sm">{canRate ? uiText("Ui.text_a375a02f805fef") : user && !isOwner ? uiText("Ui.text_c05dd8c953b77c") : uiText("home.reviewsEmpty")}</span>
              )}
            </div>

            <div data-item-facts className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
              {[
                { label: market("mode"), value: listingPriceLabel(prop.dailyRate,prop.pricing,"/Tag",locale,market) },
                ...(!service ? [{ label: uiText("props.conditionLabel"), value: prop.condition || "—" }] : []),
                { label: uiText("props.categoryBtn"), value: marketplaceCategoryLabel(prop.category,catalog) },
                ...(!service ? [{ label: uiText("Ui.text_7847a535dc2e1f"), value: prop.pricing?.marketplace ? prop.pricing.marketplace.fulfilment.map(value=>market(value)).join(" · ") || "—" : prop.delivery ? uiText("Ui.text_a9e5a9a46e2694") : uiText("Ui.text_df2631edf950ad") }] : []),
              ].map(({ label, value }) => (
                <div key={label} className="p-4 bg-bg-secondary border border-border rounded-xl text-center">
                  <div className="text-xs uppercase tracking-widest text-text-muted mb-1">{label}</div>
                  <div className="text-sm font-semibold text-text-primary">{value}</div>
                </div>
              ))}
            </div>

            <MarketplaceOfferSummary category={prop.category} price={prop.dailyRate} metadata={prop.pricing} />
            <ListingProductionSummary context={productionContext("prop",prop.category,prop.pricing?.marketplace?.mode ?? (prop.pricing?.rental_type === "kauf" ? "sale" : undefined))!} value={prop.productionDetails} />


            <ProductionCreditsDisplay credits={prop.productionCredits ?? []} heading={uiText("Ui.text_92fc4f28b0bd15")} />



            <div className="mb-8">
              <ReviewsSection
                targetId={prop.id}
                targetType="prop"
                targetName={prop.title}
              />
            </div>

            <ProfileLinks value={prop.profileLinks} className="mb-4"/>
            <ListingProviderCard provider={prop.provider} />
          </div>

          {/* BOOKING SIDEBAR */}
          <div data-item-sidebar className="lg:w-[360px] shrink-0">
            <div className="sticky top-20">
              <div className="bg-bg-secondary border border-border rounded-xl p-6">
                <div className="flex items-end gap-1 mb-5">
                  <span className="text-3xl font-bold font-display text-text-primary">{listingPriceLabel(prop.dailyRate,prop.pricing,"/Tag",locale,market)}</span>

                </div>

                {prop.ownerId ? (
                  <InquiryForm serviceScope={prop.provider.service?.id}
                    listingId={prop.id}
                    listingTitle={prop.title}
                    listingType="prop"
                    ownerId={prop.ownerId}
                    ownerName={prop.ownerName ?? "Anbieter"}
                  />
                ) : (
                  <div className="rounded-xl border border-gold/30 bg-gold/10 p-4 text-sm leading-6 text-text-secondary">{uiText("Ui.text_231a3311d2e5f9")}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
