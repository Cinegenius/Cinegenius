import {useLocale,useTranslations} from "next-intl";
import {formatOfferAmount,isCurrencyCode} from "@/lib/currency";
import {TranslatedText} from "@/components/ContentTranslation";

export default function ServicePrice({note,id}:{note:string;id?:string}){
  const t=useTranslations(), locale=useLocale();
  const price=/^(\d+(?:\.\d{1,6})?) ([A-Z]{3}) \/ project$/.exec(note);
  if(price && isCurrencyCode(price[2]))return <bdi>{formatOfferAmount(Number(price[1]),price[2],locale)} / {t("MarketplaceOffer.project")}</bdi>;
  return id ? <TranslatedText kind="service" id={id} field="price_note">{note}</TranslatedText> : <>{note}</>;
}
