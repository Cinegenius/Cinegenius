import Link from "next/link";
import { Suspense } from "react";
import GalleryReels from "@/components/GalleryReels";
import { homeShowreels } from "@/lib/home-showreels";
import { ArrowRight } from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { PhotoGallery } from "@/components/PhotoGallery";
import { getTranslations } from "next-intl/server";
import { getCommunityMedia } from "@/lib/community-media-server";

export async function generateMetadata(): Promise<import("next").Metadata> {
  const tMetadata = await getTranslations();
  return {
    alternates: { canonical: "https://www.cinegenius.co/photo" },
    title: tMetadata("Ui.text_00d91ff46043ce"),
    description: tMetadata("home.framesIntro"),
  };
}

export const revalidate = 300;
export const dynamic = "force-dynamic";

async function GalleryVideos({ viewerId }: { viewerId: string | null }) {
  // Keep the fast checked upload sample visible while the client pages through all sources.
  const reels = await homeShowreels(viewerId, AbortSignal.timeout(3500)).catch(() => []);
  return <GalleryReels reels={reels} />;
}

export default async function PhotoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const uiText = await getTranslations();

  const params = await searchParams;
  const profileParam = typeof params.profile_id === "string" ? params.profile_id : "";
  const imageParam = typeof params.image_url === "string" ? params.image_url : "";
  const resumeLike = params.action === "like";
  const { userId } = await auth();
  // Photo discovery is a single bounded selection, including visits through old page links.
  const { photos: gridItems } = await getCommunityMedia({ page: 1, limit: 48, viewerId: userId, includeTotal: false });
  // Reuse only this request's freshly permission-checked grid, never a stored
  // preview. A deep link outside the current page still needs its own lookup.
  const selectedInGrid = profileParam && imageParam ? gridItems.find(photo =>
    photo.imageUrl === imageParam && (profileParam.startsWith("media:") || photo.profileId === profileParam)) : null;
  const selectedWithLikes = profileParam && imageParam
    ? selectedInGrid ?? (await getCommunityMedia({ ownerId: profileParam.startsWith("media:") ? undefined : profileParam, imageUrl: imageParam, limit: 1, viewerId: userId, includeTotal: false })).photos[0] ?? null : null;
  return (
    <div data-frame-gallery="" className="relative min-h-screen bg-bg-primary">
      <div className="relative z-10 pb-24">
        <section className="site-container pb-8 pt-32 sm:pb-10 sm:pt-36">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <h1 className="mb-3 font-display text-4xl font-bold text-text-primary sm:text-5xl">{uiText("Ui.text_00d91ff46043ce")}</h1>
              <p className="max-w-xl leading-relaxed text-text-muted">{uiText("home.framesIntro")}</p>
            </div>
            <Link href="/creators" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-bg-primary transition-colors hover:bg-gold-light">{uiText.rich("Ui.text_a5a362cd6aedad", { part1: () => (<ArrowRight size={14} />) })}</Link>
          </div>
        </section>
        {imageParam && !selectedWithLikes && <p role="status" className="site-container mb-6 text-sm text-text-muted">{uiText("Ui.text_c115f0a7e58370")}</p>}
        {!selectedWithLikes && <Suspense fallback={null}><GalleryVideos viewerId={userId} /></Suspense>}
        <PhotoGallery items={gridItems} selectedPhoto={selectedWithLikes} resumeLike={resumeLike} />
      </div>
    </div>
  );
}
