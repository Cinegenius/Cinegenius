import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight, Clapperboard } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { focusDestinations } from "@/lib/focus-reference-server";
import type { FocusReference, FocusDestination } from "@/lib/focus-references";
import { FOCUS_ID, publicFocusProjection } from "@/lib/focus-server-validation";
import { focusCard } from "@/lib/focus-browse";
import ProfileStoryImage from "./ProfileStoryImage";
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

type ProfileStory = {id:string; title:string; role?:string|null};

// The profile query owns consent, ordering and roles. Fetch covers for just
// those stories through the same viewer-specific projection as the directory.
async function profileCovers(ids:string[], viewer:string|null) {
  const {data,error}=await db.rpc("focus_publications",{
    p_viewer:viewer, p_id:ids.length===1 ? ids[0] : null, p_highlights:false,
  }).in("id",ids);
  if (error || !Array.isArray(data)) return null;
  const covers=new Map<string,ReturnType<typeof focusCard>>();
  for (const row of data) {
    const entry=publicFocusProjection(row);
    if (entry && ids.includes(entry.id)) covers.set(entry.id,focusCard(entry));
  }
  return covers;
}

/** Called only for a visible profile. Do not cache viewer-specific decisions. */
export async function profileSpotlight(owner:string,viewer:string|null) {
  try {
    const [result,t]=await Promise.all([
      db.rpc("focus_profile_stories",{p_owner:owner,p_viewer:viewer}),getTranslations("Focus"),
    ]);
    if(result.error || !Array.isArray(result.data)) return null;
    const stories:ProfileStory[]=result.data.filter(row=>FOCUS_ID.test(row.id));
    if (!stories.length) return null;
    const covers=await profileCovers(stories.map(row=>row.id),viewer).catch(()=>null);
    // A failed preview request keeps the approved text links. A successful
    // request can exclude an edition that has since been withdrawn or replaced.
    const items=stories.flatMap(story=>{
      const card=covers?.get(story.id);
      if (covers && (!card || card.title!==story.title)) return [];
      const category=card && (card.editorial ? t("seekingFunding") : t("kind."+card.kind));
      return [<li key={story.id}>
        <Link prefetch={false} href={"/spotlight/"+story.id}>
          {card?.image && <ProfileStoryImage key={card.image} src={card.image}/>}
          <span className={s.copy}>
            {category && <span className={s.category}>{category}</span>}
            <strong><bdi>{story.title}</bdi></strong>
            {story.role && <small><bdi>{story.role}</bdi></small>}
          </span>
          <ArrowUpRight size={17} aria-hidden/>
        </Link>
      </li>];
    });
    if (!items.length) return null;
    return <section className={s.profile} data-profile-spotlight="">
      <h2><Clapperboard size={18} aria-hidden/>{t("title")}</h2>
      <ul>{items}</ul>
    </section>;
  } catch {return null;}
}
