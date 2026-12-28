import {getTranslations} from "next-intl/server";
import {ROLE_BY_ID} from "@/lib/filmRoles";
import {taxonomyLabel} from "@/lib/departments";
import {listPublicFocus} from "@/lib/focus-server";
import {focusCard} from "@/lib/focus-browse";
import {HomeSpotlight} from "./FocusBrowse";

export default async function FocusHome() {
  const [items,t]=await Promise.all([listPublicFocus(true).catch(()=>[]),getTranslations()]);
  if (!items.length) return null;
  return <HomeSpotlight items={items.map(entry=>focusCard(entry,need=>taxonomyLabel(ROLE_BY_ID[need]?.label??need,t)))}/>;
}
