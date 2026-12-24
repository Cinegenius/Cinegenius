"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, ChevronDown, MapPin } from "lucide-react";
import { listingPriceLabel, type ListingPriceMetadata } from "@/lib/listing-price";
import { TranslatedText } from "./ContentTranslation";
import ListingImage from "./ListingImage";
import styles from "./ProfileLocationGallery.module.css";

type Location = {
  id: string; title: string; city: string; image_url: string | null;
  focal_point?: { x: number; y: number } | null;
  price: number | null; pricing?: ListingPriceMetadata;
};

/** Receives the same visible listing rows as the profile, without another query. */
export default function ProfileLocationGallery({ locations, wide = false }: { locations: Location[]; wide?: boolean }) {
  const t = useTranslations("CompanyListings"), market = useTranslations("MarketplaceOffer");
  const locale = useLocale(), id = useId();
  const [expanded, setExpanded] = useState(false);
  if (!locations.length) return null;

  const limit = wide && locations.length !== 4 ? 3 : 2;
  const visible = expanded ? locations : locations.slice(0, limit);
  return <section data-profile-places="" className={wide ? "site-container" : undefined} aria-labelledby={id}>
    <div className={styles.gallery}>
      <div className={styles.heading}>
        <h2 id={id}><MapPin size={20} aria-hidden="true" />{t("locations")} <span>{locations.length.toLocaleString(locale)}</span></h2>
        {locations.length > limit && <button type="button" aria-expanded={expanded} aria-controls={id + "-grid"} onClick={() => setExpanded(!expanded)}>
          {expanded ? t("showLess") : t("showAll", {count: locations.length})}
          <ChevronDown size={16} aria-hidden="true" />
        </button>}
      </div>
      <ul className={styles.grid} id={id + "-grid"} data-columns={Math.min(visible.length, limit)}>
        {locations.map((place, index) => {
          const href = `/locations/${place.id}`;
          if (index >= visible.length) return <li key={place.id} hidden><a href={href}>{place.title}</a></li>;
          const focus = place.focal_point;
          return <li key={place.id}>
            <Link href={href} prefetch={false} className={styles.place}>
              <div className={styles.photo}>
                {place.image_url ? <ListingImage src={place.image_url} fill alt="" loading="lazy" mediaSize="detail"
                  sizes={wide ? "(max-width: 639px) 95vw, (max-width: 1023px) 46vw, 620px" : "(max-width: 639px) 95vw, 400px"}
                  style={{objectFit: "cover", objectPosition: focus ? `${focus.x}% ${focus.y}%` : "center"}} />
                  : <MapPin size={30} aria-hidden="true" />}
              </div>
              <div className={styles.caption}>
                <div>
                  <h3><TranslatedText kind="listing" field="title" id={place.id}>{place.title}</TranslatedText></h3>
                  {place.city && <p>{place.city}</p>}
                </div>
                <span>{listingPriceLabel(place.price, place.pricing ?? place, "/Tag", locale, market)}</span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </div>
            </Link>
          </li>;
        })}
      </ul>
    </div>
  </section>;
}
