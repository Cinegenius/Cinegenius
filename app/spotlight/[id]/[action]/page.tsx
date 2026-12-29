import {notFound,redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {db} from "@/lib/db";
import {FOCUS_ID} from "@/lib/focus-server-validation";
import {focusAuthorPath} from "@/lib/focus-links";

export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};

export default async function Page({params}:{params:Promise<{id:string;action:string}>}) {
  const {id,action}=await params;
  if(!FOCUS_ID.test(id) || (action!=="profil" && action!=="kontakt")) notFound();
  const viewer=(await getCurrentUser())?.userId??null;
  const {data,error}=await db.rpc("focus_public_author",{p_viewer:viewer,p_id:id}).maybeSingle();
  if(error) throw Error("Spotlight author unavailable");
  const target=focusAuthorPath(id,action,viewer,data);
  if(!target) notFound();
  redirect(target);
}
