import {listPublicFocus} from "@/lib/focus-server";
import {focusCard} from "@/lib/focus-browse";
import {HomeSpotlight} from "./FocusBrowse";

export default async function FocusHome() {
  const items=await listPublicFocus(true).catch(()=>[]);
  if (!items.length) return null;
  return <HomeSpotlight items={items.map(entry=>focusCard(entry))}/>;
}
