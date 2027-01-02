import Link from "next/link";
import { Suspense } from "react";
import GalleryReels from "@/components/GalleryReels";
import { homeShowreels } from "@/lib/home-showreels";
import { ArrowRight, Clapperboard, Images, LayoutGrid } from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { PhotoGallery } from "@/components/PhotoGallery";
import { getTranslations } from "next-intl/server";
import { getCommunityMedia } from "@/lib/community-media-server";
import styles from "./page.module.css";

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

const photoPageSize = 48;
const views = [
  { key: "all", href: "/photo", messageKey: "home.framesAll", icon: LayoutGrid },
  { key: "videos", href: "/photo?view=videos", messageKey: "home.framesAllVideos", icon: Clapperboard },
  { key: "photos", href: "/photo?view=photos", messageKey: "home.framesAllPhotos", icon: Images },
] as const;

async function GalleryVideos({ viewerId, standalone }: { viewerId: string | null; standalone: boolean }) {
  // A rotating sample would briefly put older uploads ahead of the latest eight.
  const reels = standalone ? await homeShowreels(viewerId, AbortSignal.timeout(3500)).catch(() => []) : [];
  return <GalleryReels key={standalone ? "videos" : "overview"} reels={reels} standalone={standalone} />;
}

function photoPageHref(page: number) {
  return `/photo?view=photos${page > 1 ? "&page=" + page : ""}#frame-top`;
}

export default async function PhotoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const uiText = await getTranslations();

  const params = await searchParams;
  const profileParam = typeof params.profile_id === "string" ? params.profile_id : "";
  const imageParam = typeof params.image_url === "string" ? params.image_url : "";
  const resumeLike = params.action === "like";
  const { userId } = await auth();
  // Existing photo links and old ?page= links still open in the mixed gallery.
  const view = params.view === "photos" ? "photos" : params.view === "videos" && !imageParam ? "videos" : "all";
  const photosOnly = view === "photos";
  const videosOnly = view === "videos";
  let page = photosOnly && typeof params.page === "string" && /^[1-9]\d{0,5}$/.test(params.page) ? Number(params.page) : 1;
  const loadPhotos = (number: number) => getCommunityMedia({
    page: number, limit: photoPageSize, viewerId: userId, includeTotal: photosOnly,
  });
  let grid = videosOnly ? { photos: [], total: 0 } : await loadPhotos(page);
  if (page > 1 && grid.total <= (page - 1) * photoPageSize) {
    // A bookmarked page can disappear when people withdraw their photos.
    page = 1;
    grid = await loadPhotos(page);
  }
  const gridItems = grid.photos;
  const pages = Math.ceil(grid.total / photoPageSize);
  // Reuse only this request's freshly permission-checked grid, never a stored
  // preview. A deep link outside the current page still needs its own lookup.
  const selectedInGrid = profileParam && imageParam ? gridItems.find(photo =>
    photo.imageUrl === imageParam && (profileParam.startsWith("media:") || photo.profileId === profileParam)) : null;
  const selectedWithLikes = profileParam && imageParam
    ? selectedInGrid ?? (await getCommunityMedia({ ownerId: profileParam.startsWith("media:") ? undefined : profileParam, imageUrl: imageParam, limit: 1, viewerId: userId, includeTotal: false })).photos[0] ?? null : null;
  return (
    <div id="frame-top" data-frame-gallery="" className="relative min-h-screen bg-bg-primary">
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
        <div className="site-container">
          <div className={styles.views} data-gallery-views="" role="group" aria-label={uiText("home.framesView")}>
            {views.map(({ key, href, messageKey, icon: Icon }) => (
              <Link key={key} href={href} prefetch={false} scroll={false} aria-current={view === key ? "page" : undefined}>
                <Icon size={16} aria-hidden="true" />
                <span>{uiText(messageKey)}</span>
              </Link>
            ))}
          </div>
        </div>
        {imageParam && !selectedWithLikes && <p role="status" className="site-container mb-6 text-sm text-text-muted">{uiText("Ui.text_c115f0a7e58370")}</p>}
        {!photosOnly && !selectedWithLikes && (
          <Suspense fallback={videosOnly ? <p className="site-container" role="status">{uiText("Ui.text_9767238939207a")}</p> : null}>
            <GalleryVideos viewerId={userId} standalone={videosOnly} />
          </Suspense>
        )}
        {!videosOnly && <PhotoGallery items={gridItems} selectedPhoto={selectedWithLikes} resumeLike={resumeLike} />}
        {photosOnly && pages > 1 && (
          <nav className={`site-container ${styles.pages}`} aria-label={uiText("home.framesAllPhotos")}>
            {page > 1 && <Link rel="prev" href={photoPageHref(page - 1)} prefetch={false}>{uiText("OrganizationBrowser.previous")}</Link>}
            <span>{uiText("OrganizationBrowser.page", { page, pages })}</span>
            {page < pages && <Link rel="next" href={photoPageHref(page + 1)} prefetch={false}>{uiText("OrganizationBrowser.next")}</Link>}
          </nav>
        )}
      </div>
    </div>
  );
}
