import {focusCards} from "@/lib/focus-cards-server";
import {getLocale,getTranslations} from "next-intl/server";
import {ROLE_BY_ID} from "@/lib/filmRoles";
import {taxonomyLabel} from "@/lib/departments";
import {listPublicFocus} from "@/lib/focus-server";
import {HomeSpotlight} from "./FocusBrowse";

export default async function FocusHome() {
  const [items,t,locale]=await Promise.all([listPublicFocus(true).catch(()=>[]),getTranslations(),getLocale()]);
  return <HomeSpotlight items={await focusCards(items,locale,need=>taxonomyLabel(ROLE_BY_ID[need]?.label??need,t))}/>;
}
