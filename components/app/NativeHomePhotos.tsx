"use client";

import Link from "next/link";
import { useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { selectHomeDiscoveryPhotos } from "@/lib/home-discovery";
import { useViewState } from "@/lib/use-view-state";
import { useNativeSimpleApp, useNativeFilmjournal } from "@/lib/use-native-simple-app";
import { HomePhotoDiscovery, type DiscoverPhoto } from "@/components/HomePhotoDiscovery";
import ResilientPublicImage from "@/components/ResilientPublicImage";
import { communityPreviewUrl } from "@/lib/community-preview";
import { markPhotoNavigation, photoHref } from "@/lib/photo-link";
import styles from "./NativeSimpleDiscovery.module.css";

/** The same request-scoped, privacy-projected photo reader feeds either presentation. */
export default function NativeHomePhotos({ photos }: { photos: DiscoverPhoto[] }) {
  const simple = useNativeSimpleApp();
  return simple ? <Community photos={selectHomeDiscoveryPhotos(photos)} /> : <HomePhotoDiscovery ratedPhotos={[]} newPhotos={photos} />;
}

function Community({ photos }: { photos: DiscoverPhoto[] }) {
  const journal = useNativeFilmjournal();
  const t = useTranslations("NativeSimpleDiscovery"), gallery = useTranslations("MediaGallery"), ui = useTranslations();
  const rail = useRef<HTMLDivElement>(null);
  // Existing history/account boundary stores only a coordinate, never media.
  const [offset, setOffset] = useViewState("native.simple.home.photo-scroll", 0);
  useEffect(() => {
    if (rail.current && Number.isFinite(offset)) rail.current.scrollLeft = offset;
  }, [offset]);
  function remember() {
    markPhotoNavigation();
    setOffset(rail.current?.scrollLeft ?? 0);
  }
  const featured = photos[0];
  if (journal && featured) return <section className={styles.community} aria-label={t("communityTitle")}>
    <figure className={styles.communityFeature}>
      <Link href={photoHref(featured.profileId, featured.imageUrl)} prefetch={false} onClick={remember} className={styles.photo}>
        <ResilientPublicImage src={communityPreviewUrl(featured.imageUrl)} alt={featured.caption || ui("Ui.text_504589ed9cc129", { value1: featured.author })}
          imageClassName={featured.fit === "contain" ? styles.containImage : styles.photoImage} />
      </Link>
      <figcaption><p>{t("communityTitle")}</p>{featured.caption && <h2>{featured.caption}</h2>}<span>{featured.author}</span>
        <Link href={photoHref(featured.profileId, featured.imageUrl)} prefetch={false} onClick={remember} className={styles.openPhoto}>{gallery("enlargeOne")}</Link>
      </figcaption>
    </figure>
  </section>;
  return <section className={styles.community} aria-labelledby="native-home-community-title">
    <div className={styles.sectionTitle}><h2 id="native-home-community-title">{t("communityTitle")}</h2><Link href="/photo" prefetch={false} onClick={remember}>{gallery("gallery")}</Link></div>
    {photos.length ? <div ref={rail} className={styles.photoRail} role="region" aria-label={t("communityTitle")} tabIndex={0}>
      {photos.map(photo => <Link key={`${photo.profileId}:${photo.imageUrl}`} href={photoHref(photo.profileId, photo.imageUrl)} prefetch={false} onClick={remember} className={styles.photo}>
        <ResilientPublicImage src={communityPreviewUrl(photo.imageUrl)} alt={photo.caption || ui("Ui.text_504589ed9cc129", { value1: photo.author })}
          imageClassName={photo.fit === "contain" ? styles.containImage : styles.photoImage} />
      </Link>)}
    </div> : <p className={styles.status}>{ui("Ui.text_f6e1c9e8c598bf")}</p>}
  </section>;
}
