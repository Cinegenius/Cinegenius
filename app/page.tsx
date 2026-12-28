import FocusHome from "@/components/focus/FocusHome";
import FreshFrames, { FreshFramesLoading } from "@/components/FreshFrames";
import { homeShowreels } from "@/lib/home-showreels";
import HomeCommunityNote from "@/components/HomeCommunityNote";
import HomeApps from '@/components/apps/HomeApps';
import NativeHomePresentation from "@/components/app/NativeHomePresentation";
import NativeHomePhotos from "@/components/app/NativeHomePhotos";
import HomeDiscovery from '@/components/HomeDiscovery';
import { companyLogoBackground } from "@/lib/company-logo-background";
import { TranslatedText } from "@/components/ContentTranslation";
import { externalFeed } from "@/lib/external-job-feed";
import { homeMarketplaceOffers } from "@/lib/home-marketplace";
import { homeCompanies } from "@/lib/home-companies";
import { preferredBrowsePlace } from "@/lib/browse-preference-server";
import { geographicTop } from "@/lib/browse-geography";
import HomeOrganizations from "@/components/organizations/HomeOrganizations";
import { listingPriceLabel } from "@/lib/listing-price";
import { db } from "@/lib/db";
import { getListingProviders } from "@/lib/listing-provider";
import { listingDetailPath } from "@/lib/listing-routes";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import ListingImage from "@/components/ListingImage";
import { getTranslations, getLocale } from "next-intl/server";
import { Suspense } from "react";
import { SkeletonBox } from "@/components/Skeleton";

export async function generateMetadata(): Promise<import("next").Metadata> {
  const tMetadata = await getMetadataTranslations("Metadata");
  return {
  alternates: { canonical: "https://www.cinegenius.co/" },
  title: tMetadata('m_010d820e3a26'),
  description: tMetadata('m_7055aabe2bd3'),
  keywords: [tMetadata('m_74826d9e051a'), tMetadata('m_63f1bb517ac1'), tMetadata('m_d9753ec6bbbb'), tMetadata('m_9a871cebc0d9'), tMetadata('m_60e020d36246'), tMetadata('m_7a9a84b10b4d'), tMetadata('m_89a6dff9be40'), tMetadata('m_9b949f719483')],
  openGraph: {
    title: tMetadata('m_87ce3bba89a8'),
    description: tMetadata('m_d31d8b89cb0e'),
  },
};
}

export const revalidate = 60;

import {
  MapPin, ArrowRight, Check,
  Clock, Package2, Film, Smartphone, Building2, BriefcaseBusiness, ShoppingBag,
} from "lucide-react";
import HeroSearch from "@/components/HeroSearch";
import HomeCommunityBoard from "@/components/HomeCommunityBoard";
import HomeCompanyPartners from "@/components/HomeCompanyPartners";
import HomeCardRail from "@/components/HomeCardRail";
import { SiteBackdrop } from "@/components/PageHeader";
import { taxonomyLabel } from "@/lib/departments";
import { COMPANY_CATEGORIES } from "@/lib/companyCategories";
import { type DiscoverPhoto } from "@/components/HomePhotoDiscovery";
import { getCommunityMedia } from "@/lib/community-media-server";
import { getTranslations as getMetadataTranslations } from "next-intl/server";

async function getHomeData() {
  const [uiProfileText, market, marketLocale] = await Promise.all([getTranslations(), getTranslations("MarketplaceOffer"), getLocale()]);
  const currentTime = Date.now();
  const hasSupabaseCredentials = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

  // Local copy-only previews should still render the homepage when the Vercel
  // Development environment has no database credentials. Production keeps
  // the normal failure behavior, and this mode never connects to live data.
  if (
    process.env.NODE_ENV === "development" &&
    process.env.CINEGENIUS_LOCAL_PREVIEW === "1" &&
    !hasSupabaseCredentials
  ) {
    console.info("[homepage] Local preview without Supabase: dynamic sections are empty.");
    return {
      liveLocations: [],
      liveJobs: [],
      liveProps: [],
      companies: [],
      currentTime,
    };
  }

  const preferred = await preferredBrowsePlace().then(result => result.place).catch(() => null);
  const results = await Promise.all([
    geographicTop((clause, limit) => {
      let query = db.from("privacy_visible_listings").select("id,title,city,price,image_url,metadata,created_at").eq("type", "location").eq("published", true);
      if (clause) query = query.or(clause);
      return query.order("created_at", { ascending: false }).order("id").limit(limit);
    }, 10, preferred),
    geographicTop((clause, limit) => {
      let query = db.from("privacy_visible_listings").select("id,title,city,price,created_at").eq("type", "job").eq("published", true);
      if (clause) query = query.or(clause);
      return query.order("created_at", { ascending: false }).order("id").limit(limit);
    }, 4, preferred),
    homeMarketplaceOffers(currentTime, preferred),
    homeCompanies(currentTime, preferred),
  ]);
  if (results.some(result => result.error)) throw new Error("Homepage recommendations unavailable");
  const [
    { data: recentLocations },
    { data: recentJobs },
    { data: recentProps },
    { data: liveCompanies },
  ] = results;

  const propProviders = await getListingProviders((recentProps ?? []).map((p) => ({ user_id: p.user_id, company_id: p.company_id, responsible_person: p.responsible_person })));
  const liveLocations = (recentLocations ?? []).map((l) => ({
    id: l.id as string,
    title: l.title as string,
    city: (l.city ?? "") as string,
    price: (l.price ?? 0) as number,
    priceLabel: listingPriceLabel(l.price,l.metadata,"/Tag",marketLocale,market),
    image: (l.image_url ?? "") as string,
    focalPoint: (((l.metadata ?? {}) as Record<string, unknown>).focal_point as { x: number; y: number } | null) ?? null,
    isNew: l.created_at ? (currentTime - new Date(l.created_at as string).getTime()) < 3 * 24 * 60 * 60 * 1000 : false,
    created_at: (l.created_at ?? "") as string,
  }));

  const liveJobs = (recentJobs ?? []).map((j) => ({
    id: j.id as string,
    title: j.title as string,
    location: (j.city ?? "") as string,
    rawPrice: j.price as number | null,
    created_at: (j.created_at ?? "") as string,
  }));

  const liveProps = (recentProps ?? []).map((p, index) => ({
    id: p.id as string,
    title: p.title as string,
    city: (p.city ?? "") as string,
    price: (p.price ?? 0) as number,
    priceLabel: listingPriceLabel(p.price,p.metadata,"/Tag",marketLocale,market),
    image: (p.image_url ?? "") as string,
    focalPoint: (((p.metadata ?? {}) as Record<string, unknown>).focal_point as { x: number; y: number } | null) ?? null,
    type: (p.type ?? "prop") as string,
    providerName: propProviders[index]?.name ?? uiProfileText("Ui.text_fb0adca8892ab2"),
    detailHref: listingDetailPath(p.type ?? "prop", p.id),
    created_at: (p.created_at ?? "") as string,
  }));

  const companies = (liveCompanies ?? []).map((c: { id: string; slug: string | null; name: string; logo_url: string | null; logo_background?: unknown; city: string | null; categories: string[] | null }) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    logo: c.logo_url,
    logoBackground: companyLogoBackground(c.logo_background),
    city: (c.city ?? "").split(",")[0]?.trim() ?? "",
    category: Array.isArray(c.categories) && c.categories.length > 0 ? c.categories[0] : null,
  }));

  return {
    liveLocations,
    liveJobs,
    liveProps,
    companies,
    currentTime,
  };
}

type HomeDataPromise = Promise<Awaited<ReturnType<typeof getHomeData>> | null>;

async function HomeLocations({ dataPromise }: { dataPromise: HomeDataPromise }) {
  const [data, t, tc] = await Promise.all([dataPromise, getTranslations("home"), getTranslations("common")]);
  if (!data?.liveLocations.length) return null;
  return <section aria-labelledby="home-locations-title">
    <div className="home-row-heading">
      <h2 id="home-locations-title"><MapPin aria-hidden="true" /><span>{t("locationsTitle")}</span></h2>
      <Link href="/locations" aria-labelledby="home-locations-title home-locations-all" id="home-locations-all">{tc("viewAll")} <ArrowRight size={15} aria-hidden="true" /></Link>
    </div>
    <HomeCardRail id="home-locations-rail" labelledBy="home-locations-title" hint={t("locationScrollHint")} itemCount={data.liveLocations.length} variant="location" wide>
      {data.liveLocations.map(loc => <Link key={loc.id} href={`/locations/${loc.id}`} className="home-location">
        <div className="home-media">
          {loc.image ? <ListingImage src={loc.image} alt="" fill mediaSize="thumbnail" className="object-cover"
            style={{ objectPosition: loc.focalPoint ? `${loc.focalPoint.x}% ${loc.focalPoint.y}%` : "50% 50%" }}
            sizes="(min-width:1024px) 24vw,(min-width:640px) 45vw,72vw" /> : <MapPin size={28} aria-hidden="true" />}
        </div>
        <h3><TranslatedText kind="listing" id={loc.id} field="title">{loc.title}</TranslatedText></h3>
        <div className="home-location-info"><span>{loc.city}</span><span>{loc.priceLabel}</span></div>
      </Link>)}
    </HomeCardRail>
  </section>;
}

async function HomeRecommendations({ dataPromise }: { dataPromise: HomeDataPromise }) {
  const [data, t, tc] = await Promise.all([dataPromise, getTranslations("home"), getTranslations("common")]);
  if (!data) return <p role="status" className="text-sm text-text-muted">{t("recommendationsUnavailable")}</p>;
  if (!data.liveProps.length) return null;
  return <section aria-labelledby="home-marketplace-title">
    <div className="home-row-heading">
      <h2 id="home-marketplace-title"><ShoppingBag aria-hidden="true" /><span>{t("findEquipmentTitle")}</span></h2>
      <Link href="/marketplace" id="home-marketplace-all" aria-labelledby="home-marketplace-title home-marketplace-all" title={t("findEquipmentAndProps")}>{tc("viewAll")} <ArrowRight size={15} aria-hidden="true" /></Link>
    </div>
    <div className="home-products">
      {data.liveProps.map(prop => <Link key={prop.id} href={prop.detailHref ?? "/props"} className="home-product">
        <div className="home-media">
          {prop.image ? <ListingImage src={prop.image} alt="" fill mediaSize="thumbnail" className="object-contain"
            sizes="(max-width:859px) 45vw,(max-width:1440px) 23vw,320px" /> : <Package2 size={25} aria-hidden="true" />}
        </div>
        <div>
          <h3><TranslatedText kind="listing" id={prop.id} field="title">{prop.title}</TranslatedText></h3>
          <p title={prop.providerName}>{[prop.providerName, prop.city].filter(Boolean).join(" · ")}</p>
          <strong>{prop.priceLabel}</strong>
        </div>
      </Link>)}
    </div>
  </section>;
}

async function HomeExternalJobs() {
  const [jobs, locale, t, common] = await Promise.all([
    externalFeed("home"), getLocale(), getTranslations("ExternalJobs"), getTranslations("common"),
  ]);
  if (!jobs.length) return null;
  const regions = new Intl.DisplayNames(locale, {type:"region"});
  const dates = new Intl.DateTimeFormat(locale, {dateStyle:"medium", timeZone:"UTC"});
  return <section aria-labelledby="home-external-jobs-title">
    <div className="home-row-heading">
      <h2 id="home-external-jobs-title"><BriefcaseBusiness aria-hidden="true" /><span>{t("notices")}</span></h2>
      <Link href="/jobs/external" id="home-external-all" aria-labelledby="home-external-jobs-title home-external-all">
        {common("viewAll")} <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </div>
    {jobs.map(job => <Link key={job.id} href={`/jobs/external?job=${job.id}`} className="home-job home-external-job">
      <div><h3>{job.title}</h3><p className="mt-1 text-text-secondary"><bdi>{job.employer}</bdi></p></div>
      <div className="home-job-meta">
        <span><MapPin size={13} aria-hidden="true" /><bdi>{job.city}, {regions.of(job.country)}</bdi></span>
        <span><Clock size={13} aria-hidden="true" /><span>{t("deadline")} {dates.format(new Date(job.deadline))}</span></span>
      </div>
      <span>{t(job.pay)}</span>
      <ArrowRight size={15} aria-hidden="true" />
    </Link>)}
  </section>;
}

async function HomeJobs({ dataPromise }: { dataPromise: HomeDataPromise }) {
  const [uiText, uiLocale, t, tc, data] = await Promise.all([getTranslations(), getLocale(), getTranslations("home"), getTranslations("common"), dataPromise]);
  if (!data?.liveJobs.length) return null;
  const { liveJobs, currentTime } = data;
  function formatDate(iso: string): string {
    if (!iso) return "";
    const diff = Math.floor((currentTime - new Date(iso).getTime()) / 86400000);
    if (diff === 0) return tc("today");
    if (diff === 1) return tc("yesterday");
    if (diff < 7) return tc("daysAgo", { days: diff });
    if (diff < 14) return tc("weekAgo");
    return tc("weeksAgo", { weeks: Math.floor(diff / 7) });
  }
  return <section aria-labelledby="home-jobs-title">
    <div className="home-row-heading">
      <h2 id="home-jobs-title"><BriefcaseBusiness aria-hidden="true" /><span>{t("findJobsTitle")}</span></h2>
      <Link href="/jobs" id="home-jobs-all" aria-labelledby="home-jobs-title home-jobs-all" title={t("viewAllFilmJobs")}>{tc("viewAll")} <ArrowRight size={15} aria-hidden="true" /></Link>
    </div>
    {liveJobs.map(job => <Link key={job.id} href={`/jobs/${job.id}`} className="home-job">
      <h3><TranslatedText kind="listing" id={job.id} field="title">{job.title}</TranslatedText></h3>
      <div className="home-job-meta">
          {job.location && <span><MapPin size={13} aria-hidden="true" />{job.location}</span>}
          {job.created_at && <span><Clock size={13} aria-hidden="true" />{formatDate(job.created_at)}</span>}
      </div>
      <span>{job.rawPrice ? uiText("Ui.text_8ae8849cdb3aaa", { value1: String(job.rawPrice.toLocaleString(uiLocale)), value2: String(tc("perDay")) }) : tc("onRequest")}</span>
      <ArrowRight size={15} aria-hidden="true" />
    </Link>)}
  </section>;
}

async function HomePartnersAndLocations({ dataPromise }: { dataPromise: HomeDataPromise }) {
  const [data, uiText, t] = await Promise.all([dataPromise, getTranslations(), getTranslations("home")]);
  if (!data) return null;
  return <>
    <HomeLocations dataPromise={dataPromise} />
    {data.companies.length > 0 && <HomeCompanyPartners companies={data.companies.map(c => ({
      id: c.id, href: `/companies/${c.slug ?? c.id}`, name: c.name, logo: c.logo, logoBackground: c.logoBackground, city: c.city,
      category: taxonomyLabel(COMPANY_CATEGORIES.find(category => category.id === c.category)?.label ?? "", uiText) || undefined,
    }))}>
      <div className="home-row-heading">
        <h2 id="home-companies-title"><Building2 aria-hidden="true" /><span>{t("companiesTitle")}</span></h2>
        <Link href="/companies" id="home-companies-all" aria-labelledby="home-companies-title home-companies-all" title={t("discoverCompanies")}>{uiText("common.viewAll")} <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </HomeCompanyPartners>}
  </>;
}

async function homePhotos(viewerId: string | null): Promise<DiscoverPhoto[]> {
  try {
    const { photos } = await getCommunityMedia({ homeSelection: true, limit: 24, viewerId, diverse: true, includeTotal: false, signal: AbortSignal.timeout(4000) });
    return photos.slice(0, 24);
  } catch {
    console.error("[homepage] Photo discovery unavailable");
    return [];
  }
}

async function HomePhotoRecommendations({ photos }: { photos: Promise<DiscoverPhoto[]> }) {
  const newPhotos = await photos;
  return newPhotos.length ? <NativeHomePhotos photos={newPhotos} /> : null;
}

async function HomeFeature({ photos, viewerId, offline }: { photos: Promise<DiscoverPhoto[]>; viewerId: string | null; offline: boolean }) {
  const reels = offline ? [] : await homeShowreels(viewerId, AbortSignal.timeout(3500)).catch(() => []);
  return <FreshFrames photos={await photos} reels={reels} />;
}

export default async function HomePage() {
  // Public recommendation data is shared only within this page request.
  const dataPromise: HomeDataPromise = getHomeData().catch(() => {
    console.error("[homepage] Recommendations unavailable");
    return null;
  });
  const [{ userId }, t, discovery] = await Promise.all([auth(), getTranslations("home"), getTranslations("NativeSimpleDiscovery")]);
  const isLoggedIn = !!userId;
  const offline = process.env.NODE_ENV === "development" && process.env.CINEGENIUS_LOCAL_PREVIEW === "1" && !(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const photos = offline ? Promise.resolve([]) : homePhotos(userId);
  return <NativeHomePresentation
    backdrop={<SiteBackdrop className="pointer-events-none fixed inset-0 z-[-1]" />}
    intro={<div className="min-w-0"><HeroSearch /></div>}
    feature={<>
      <div className="home-positioning">
        <div className="home-positioning-content">
          <div>
            <h1>{t("positioningFrom")} <span>{t("positioningFor")}</span></h1>
            <p>{t("positioningDescription")}</p>
          </div>
          <ul>
            <li><Check aria-hidden="true" />{t("positioningProfiles")}</li>
            <li><Check aria-hidden="true" />{t("positioningCommission")}</li>
            <li><Check aria-hidden="true" />{t("positioningContact")}</li>
          </ul>
        </div>
      </div>
      <Suspense fallback={<FreshFramesLoading />}><HomeFeature photos={photos} viewerId={userId} offline={offline} /></Suspense>
      {!offline && <Suspense fallback={null}><FocusHome /></Suspense>}
    </>}
    discovery={<HomeDiscovery />}
    note={<HomeCommunityNote />}
    notice={<p data-home-app-notice><Smartphone size={15} aria-hidden="true"/>{t("appComingSoon")}</p>}
    jobs={<>
      <Suspense fallback={null}><HomeJobs dataPromise={dataPromise} /></Suspense>
      {!offline && <Suspense fallback={null}><HomeExternalJobs /></Suspense>}
    </>}
    news={<Suspense fallback={null}><HomeOrganizations /></Suspense>}
    recommendations={<Suspense fallback={<div aria-hidden="true" className="py-5"><SkeletonBox className="mb-3 h-6 w-48" /><SkeletonBox className="h-28 w-full" /></div>}><HomeRecommendations dataPromise={dataPromise} /></Suspense>}
    apps={<Suspense fallback={null}><HomeApps /></Suspense>}
    photos={<Suspense fallback={null}><HomePhotoRecommendations photos={photos} /></Suspense>}
    partners={<Suspense fallback={null}><HomePartnersAndLocations dataPromise={dataPromise} /></Suspense>}
    board={<HomeCommunityBoard loggedIn={isLoggedIn} />}
    projects={<Link href="/projects/alle" className="home-projects">
      <Film size={22} aria-hidden="true" />
      <span>{t("projectsTitle")}<small>{discovery("projectsDescription")}</small></span>
      <ArrowRight size={17} aria-hidden="true" />
    </Link>}
  />;
}
