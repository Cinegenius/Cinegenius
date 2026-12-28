import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight, Clapperboard } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { focusDestinations } from "@/lib/focus-reference-server";
import type { FocusReference, FocusDestination } from "@/lib/focus-references";
import { FOCUS_ID } from "@/lib/focus-server-validation";
import s from "./StoryLinks.module.css";

export function DestinationList({items,heading,labels}:{
  items:FocusDestination[];heading:string;labels:Partial<Record<FocusDestination["kind"],string>>;
}) {
  if (!items.length) return null;
  return <section className={s.links}>
    <h2><Clapperboard size={19} aria-hidden/>{heading}</h2>
    <ul>{items.map(item=>{
      const external=item.kind==="external";
      const contents=<>
        <span>
          {(labels[item.kind] || item.role) && <small>{labels[item.kind]}{item.role && <>{labels[item.kind] && " · "}<bdi>{item.role}</bdi></>}</small>}
          <strong><bdi>{item.label}</bdi></strong>
          {external && <small dir="ltr">{new URL(item.href).hostname}</small>}
        </span>
        <ArrowUpRight size={17} aria-hidden/>
      </>;
      return <li key={item.kind+":"+item.href}>
        {external?<a href={item.href} target="_blank" rel="noopener noreferrer nofollow ugc">{contents}</a>
          :<Link prefetch={false} href={item.href}>{contents}</Link>}
      </li>;
    })}</ul>
  </section>;
}

export async function StoryLinks({refs,id}:{refs:FocusReference[];id:string}) {
  const [user,t]=await Promise.all([getCurrentUser(),getTranslations("FocusLinks")]);
  const items=await focusDestinations(refs,user?.userId??null,id).catch(()=>[]);
  const labels=Object.fromEntries(items.map(item=>[item.kind,t("kind."+item.kind)]));
  return <DestinationList items={items} labels={labels} heading={t("title")}/>;
}

/** Called only for a visible profile. Do not cache viewer-specific decisions. */
export async function profileSpotlight(owner:string,viewer:string|null) {
  try {
    const [result,t]=await Promise.all([
      db.rpc("focus_profile_stories",{p_owner:owner,p_viewer:viewer}),getTranslations("Focus"),
    ]);
    if(result.error || !Array.isArray(result.data) || !result.data.length) return null;
    const items:FocusDestination[]=result.data.filter(row=>FOCUS_ID.test(row.id)).map(row=>({
      kind:"spotlight",href:"/spotlight/"+row.id,label:row.title,role:row.role,
    }));
    if (!items.length) return null;
    return <DestinationList items={items} labels={{}} heading={t("title")}/>;
  } catch {return null;}
}
