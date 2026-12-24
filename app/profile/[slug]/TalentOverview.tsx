import { useTranslations } from "next-intl";
import { Camera, Eye, Film, Footprints, Languages, MapPin, Play, Ruler, ScanFace, Shirt, UserRound, Car, CircleDollarSign, Globe, type LucideIcon } from "lucide-react";
import type { UserProfile } from "@/lib/profile-types";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import ShowreelThumbnail from "@/components/companies/ShowreelThumbnail";
import ResilientPublicImage from "@/components/ResilientPublicImage";
import css from "./TalentWeb.module.css";

export function TalentFeature({ photo, video, onOpen }: {
  photo?: string;
  video?: NonNullable<UserProfile["portfolio_videos"]>[number];
  onOpen: (url: string) => void;
}) {
  const t = useTranslations();
  const native = useNativeAppAppearance();
  if (native) return null;
  if (video) return (
    <a className={css.feature} href="#talent-reel">
      <ShowreelThumbnail video={video} />
      <span className={css.play}><Play size={20} fill="currentColor" aria-hidden /></span>
      <span className={css.caption}><Film size={15} aria-hidden />{t("CompanyVideos.publicTitle")}</span>
    </a>
  );
  if (!photo) return null;
  return (
    <button type="button" className={css.feature} onClick={() => onOpen(photo)}>
      <ResilientPublicImage src={photo} alt="" className="absolute inset-0" loading="eager" />
      <span className={css.caption}><Camera size={15} aria-hidden />{t("Ui.text_1853eb2e9e5ed2")}</span>
    </button>
  );
}

export function TalentStat({ label, value }: { label: string; value?: string | number | null }) {
  const t = useTranslations();
  if (value == null || value === "") return null;
  const icons: Record<string, LucideIcon> = {
    [t("creators.filterAge")]: ScanFace,
    [t("MarketplaceOffer.fields.size")]: Ruler,
    [t("Ui.text_4d0a63d41fbd12")]: Shirt,
    [t("Ui.text_edccd3bba39b7b")]: Footprints,
    [t("profile.castingEyes")]: Eye,
    [t("profile.sectionLanguages")]: Languages,
    [t("Ui.text_c36026be4f20c4")]: Languages,
    [t("Ui.text_b64c9c6e5a0fcd")]: Car,
    [t("Ui.text_e43c71342ddc3d")]: CircleDollarSign,
    [t("creators.filterTravel")]: Globe,
    [t("Places.location")]: MapPin,
    [t("Ui.text_74fa1b2d740dc4")]: Film,
  };
  const Icon = icons[label] ?? UserRound;
  return (
    <div className={`${css.fact} flex min-w-0 max-w-full flex-col gap-0.5`}>
      <Icon className={css.symbol} aria-hidden size={18} />
      <span className="text-[9px] uppercase tracking-[0.15em] text-gold font-bold">{label}</span>
      <span className="min-w-0 max-w-full break-words text-sm font-semibold text-text-primary leading-snug [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}
