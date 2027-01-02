"use client";

import Link from "next/link";
import {useState, type ReactNode} from "react";
import {ArrowUpRight, Bookmark, Play} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {profilePhotoStyle} from "@/lib/profile-photo";
import MediaImage from "@/components/MediaImage";
import {focusByline, focusKinds, focusNeeds} from "@/lib/focus";
import {cardView, type Facets, type FocusCard, type FocusTab} from "@/lib/focus-browse";
import {FocusBookmark, type useSavedFocus} from "./FocusActions";
import s from "./Focus.module.css";

// Keep the same layout in the editor without creating links to a draft.
function CardLink({href,children}:{href?:string;children:ReactNode}) {
  return href ? <Link prefetch={false} href={href}>{children}</Link> : <a>{children}</a>;
}

type Marks = ReturnType<typeof useSavedFocus>;
type CardContext={tab?:FocusTab;filters?:Facets};
export default function ListingCard({item,marks,tab,filters,hero=false,compact=false}:{item:FocusCard;marks?:Marks;hero?:boolean;compact?:boolean} & CardContext) {
  const t=useTranslations("Focus");
  const locale=useLocale();
  const [broken,setBroken]=useState<string>();
  const kinds=focusKinds(item);
  const {active:activeKind,portrait,request,summary}=cardView(item,tab,filters);
  const funding=activeKind==="funding";
  const project=!portrait && (!activeKind || funding) ? item.editorial : undefined;
  // This verified edition has only samples of other work, no still from the proposed film.
  const face=project && item.authorPhoto?.src!==broken ? item.authorPhoto : undefined;
  const image=compact && project ? face?.src : item.image;
  const picture=image && image!==broken;
  const article="/spotlight/"+item.id;
  const detail=activeKind && kinds.length>1 ? article+"#"+activeKind : article;
  const profile=article+"/profil";
  const ui=useTranslations();
  const category=t("kind."+item.kind);
  const roles=focusNeeds(item);
  const selected=roles.find(role=>role.need===filters?.need) ?? roles[0];
  const Heading=hero?"h2":"h3";
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const byline=portrait?focusByline(item.author,item.title,locale):focusByline(item.title,item.author,locale);
  const phase=item.phase && t("phase."+item.phase);
  const info=compact ? byline : [face || (portrait && item.editorial) ? undefined : byline,item.city,!portrait && phase && phase!==category && phase,item.year].filter(Boolean).join(" · ");
  return <article className={hero?"browse-card "+s.hero:s.card} data-compact={compact || undefined} data-picture={!!picture} data-feature={project && !compact ? "funding" : undefined} data-author-photo={face ? true : undefined}>
    <CardLink href={marks && (portrait?profile:detail)}>
      {picture && <div className={s.photo}>
        <MediaImage src={image} unoptimized alt="" fill mediaSize={hero?"detail":"thumbnail"}
          style={face ? profilePhotoStyle(face.focalPoint) : undefined}
          onError={()=>setBroken(image)} loading={hero?"eager":"lazy"}/>
      </div>}
      <div className={s.caption}>
        <span className={s.kicker}>
          {item.available && <Play size={14} aria-hidden/>}
          <span>{project?t("seekingFunding"):category}</span>
        </span>
        <Heading dir="auto">{portrait?item.author:item.title}<ArrowUpRight size={19} aria-hidden/></Heading>
        {!compact && face && <div className={s.writer}>
          <span><MediaImage src={face.src} alt="" fill mediaSize="thumbnail" unoptimized
            style={profilePhotoStyle(face.focalPoint)} onError={()=>setBroken(face.src)}/></span>
          <bdi>{item.author}</bdi>
        </div>}
        {info && <p className={s.muted}>{info}</p>}
        {!compact && <>
          {portrait && <span className={s.action}>{ui("profile.viewProfile")} <ArrowUpRight size={15}/></span>}
          {project && <p className={s.pitch}>{t("filmPitch")}</p>}
          {request && <p className={s.request}><strong>{t("wanted")}</strong> <bdi>{item.editorial?t(item.editorial.request):request}</bdi></p>}
          {!project && !(request && funding) && (hero||!picture||activeKind||item.kind!=="film") && <p dir="auto" className={s.excerpt}>{summary}</p>}
          {portrait && item.editorial && <p className={s.works}>{t("collection")} · <bdi>{item.editorial.book}</bdi><br/>{t("kind.script")} · <bdi>{item.editorial.screenplay}</bdi></p>}
          {funding && item.goal && <div className={s.meter}>
            {item.raised!=null && <progress aria-label={t("funding")} value={item.raised} max={item.goal}/>}
            {item.raised!=null?euros.format(item.raised)+" / ":""}{euros.format(item.goal)} · {t("estimate")}
          </div>}
          {!portrait && item.screening && <p className={s.showing}>
            <time dateTime={item.screening.date}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(item.screening.date))}</time>
            {item.screening.time && <> <bdi>{item.screening.time}</bdi></>} · <bdi>{item.screening.name}</bdi>
          </p>}
          {!portrait && !funding && selected && <p className={s.need}>
            {selected.need} · {t("pay."+selected.pay)}
            {roles.length>1 && <bdi dir="ltr" title={roles.filter(role=>role!==selected).map(role=>role.need+" · "+t("pay."+role.pay)).join(", ")}>+{roles.length-1}</bdi>}
          </p>}
        </>}
      </div>
    </CardLink>
    {!compact && (portrait || request || funding) && <div className={s.cardActions}>
      <CardLink href={marks && (portrait?detail:profile)}>{portrait?ui("FocusBlog.introduction"):ui("profile.viewProfile")} <ArrowUpRight size={15}/></CardLink>
      <CardLink href={marks && article+"/kontakt"}>{t("write")} <ArrowUpRight size={15}/></CardLink>
    </div>}
    <div className={s.save}>{marks ? <FocusBookmark marks={marks} id={item.id} title={item.title}/> : <span className={s.icon} aria-hidden><Bookmark size={20}/></span>}</div>
  </article>;
}
