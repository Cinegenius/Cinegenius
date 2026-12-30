import {focusEdition} from "@/lib/focus-editions";
import ArticleTabs,{type ArticleSection} from "@/components/focus/ArticleTabs";
import ProfileCardPhoto from "@/components/ProfileCardPhoto";
import {focusPortrait} from "@/lib/focus-portrait-server";
import {StoryFacts} from "@/components/focus/StoryDetails";
import {focusByline,focusKinds,focusNeeds,focusQuestions} from "@/lib/focus";
import {StoryLinks} from "@/components/focus/StoryLinks";
import {cache} from "react";
import {notFound} from "next/navigation";
import {getLocale,getTranslations} from "next-intl/server";
import {ArrowLeft,ArrowUpRight,Download} from "lucide-react";
import Link from "next/link";
import ContextBackLink from "@/components/ContextBackLink";
import DirectoryPage from "@/components/DirectoryPage";
import FocusActions from "@/components/focus/FocusActions";
import SpotlightBlog from "@/components/focus/SpotlightBlog";
import FocusMedia from "@/components/focus/FocusMedia";
import s from "@/components/focus/Focus.module.css";
import {publicPageMetadata} from "@/lib/public-page-metadata";
import {getPublicFocus} from "@/lib/focus-server";
import {focusCampaign,focusPayPal} from "@/lib/focus-links";
import {ROLE_BY_ID} from "@/lib/filmRoles";
import {taxonomyLabel} from "@/lib/departments";

export const dynamic="force-dynamic";
type Props={params:Promise<{id:string}>};
const read=cache(getPublicFocus);
export async function generateMetadata({params}:Props) {
  const item=await read((await params).id);
  if(!item) notFound();
  return publicPageMetadata("/spotlight/"+item.id,item.title,focusEdition(item,await getLocale()).intro);
}

export default async function SpotlightArticle({params}:Props) {
  const [source,t,locale]=await Promise.all([read((await params).id),getTranslations(),getLocale()]);
  if(!source) notFound();
  const item=focusEdition(source,locale);
  const translated=!!item.originalLocale;
  const original=(value?:string)=>translated && value && <details className={s.chapter}>
    <summary>{t("contentTranslation.showOriginal")}</summary>
    <p lang={item.originalLocale} dir="auto" className={s.story}>{value}</p>
  </details>;
  const {title,intro,body,author,image,photos,clip,vimeo,phase,genre,year,minutes,city,country,language,credits,goal,raised,purpose,until}=item;
  const campaign=item.campaign&&focusCampaign(item.campaign);
  const paypal=item.paypal&&focusPayPal(item.paypal);
  const euro=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"});
  const profile=item.profileSlug?"/profile/"+encodeURIComponent(item.profileSlug):"/spotlight/"+item.id+"/profil";
  const facts=[
    [t("ProjectPhase.label"),phase&&t("Focus.phase."+phase)],
    [t("profile.labelGenre"),genre],
    [t("CompanyVideos.year"),year],
    [t("BookingRequest.duration"),minutes&&new Intl.NumberFormat(locale,{style:"unit",unit:"minute"}).format(minutes)],
    [t("creators.filterCity"),city],[t("creators.filterCountry"),country],
    [t("creators.filterLanguage"),language],[t("CompanyVideos.credits"),credits],
  ].filter(row=>row[1]);
  const kinds=focusKinds(item);
  const needs=focusNeeds(item);
  const support=item.answers?.support?.trim();
  const questions=focusQuestions(kinds).filter(key=>key!=="support" && item.answers?.[key]?.trim());
  const videoFirst=!!(item.videoFirst && (clip || vimeo));
  const editorial=item.editorial;
  const hasPortrait=kinds.includes("self");
  const person=hasPortrait && kinds.length>1 ? await focusPortrait(item.id,locale) : null;
  const hasCover=!editorial && !!(image || photos?.length);
  const hasMedia=hasCover || !!(clip || vimeo);
  const story=body?.trim()!==intro.trim() ? body?.trim() : "";
  const chapters=kinds.filter(kind=>kind!=="funding" && item.sections?.[kind]?.trim());
  const fundingText=kinds.includes("funding") && item.sections?.funding?.trim();
  const funding=!!(fundingText || goal || purpose || campaign || paypal || until);
  const statements=(["expertise","availableFor"] as const).filter(key=>item[key]?.trim());
  const closed=until && until<new Date().toISOString().slice(0,10);
  const byline=focusByline(title,author,locale);
  const portrait=kinds.length===1 && kinds[0]==="self" && hasCover && !clip && !vimeo &&
    !photos?.some(photo=>photo!==(image || photos[0]));

  // A sparse portrait needs neither a reserved image nor a rail just for profile actions.
  const shortStory=!!story && story.length<=560 && !chapters.length && !questions.length;
  const narrative=!!((story && !shortStory) || chapters.length || questions.length || item.facts?.length);
  const supporting=!!(needs.length || funding || statements.length || facts.length);
  const columns=(chapters.length>=2 || questions.length>=3) &&
    (needs.length>0 || funding || statements.length>0 || facts.length>=4);
  const compact = !!(chapters.length || questions.length || item.facts?.length || story && story.length>560);
  const text=story && <p className={s.story} dir={translated?undefined:"auto"}>{story}</p>;
  const interview=questions.map(key=><div key={key}>
    <h3>{t("FocusStory.question."+key)}</h3>
    <p dir="auto" className={s.statement}>{item.answers?.[key]}</p>
    {original(source.answers?.[key])}
  </div>);
  const finance=funding && <section className={s.block}>
      <h2>{t("Focus.funding")}</h2>
      {fundingText && <p className={s.statement} dir="auto">{fundingText}</p>}
      {purpose && purpose.trim()!==fundingText && <p dir="auto">{purpose}</p>}
      {goal && <div className={s.meter}>
        <strong>{raised!=null?euro.format(raised)+" / ":""}{euro.format(goal)}</strong>
        {raised!=null&&<progress value={raised} max={goal} aria-label={t("Focus.funding")}/>}
        <p className={s.info}>{t("Focus.estimate")}</p>
      </div>}
      {until && <p>{t("FocusDesk.until")} {date.format(new Date(until))}</p>}
      {!closed && campaign && <a className={s.action} href={campaign} target="_blank" rel="noopener noreferrer nofollow ugc">{t("Focus.campaign")} · {new URL(campaign).hostname}<ArrowUpRight size={18}/></a>}
      {!closed && paypal && <a className={s.action} href={paypal} target="_blank" rel="noopener noreferrer nofollow ugc">{t("Focus.paypal")} · {new URL(paypal).pathname.slice(1)}<ArrowUpRight size={18}/></a>}
      {!closed && (campaign||paypal)&&<p className={s.info}>{t("Focus.paypalNote")}</p>}
    </section>;
  const download=kinds.includes("script") && item.screenplay && <a className={s.action} href={item.screenplay} download>
    <Download size={18} aria-hidden/>{t("FocusPdf.download")}
  </a>;
  const pitch=<><p className={s.intro} dir={translated?undefined:"auto"}>{intro}</p>{original(source.intro)}</>;
  const request=support && <>
    <p className={s.request}>{!editorial && <strong>{t("Focus.wanted")} </strong>}<bdi>{support}</bdi></p>
    {original(source.answers?.support)}
  </>;
  const contact=<Link prefetch={false} href={"/spotlight/"+item.id+"/kontakt"} className={s.button}>
    {t("Focus.write")} <ArrowUpRight size={17} aria-hidden/>
  </Link>;
  const crewLink=<Link prefetch={false} href={profile} className={s.action}>{t("profile.viewProfile")} <ArrowUpRight size={17} aria-hidden/></Link>;
  const bio=story && story.length>560 && !editorial
    ? <details className={s.chapter}><summary><h2>{t("FocusBlog.introduction")}</h2></summary>{text}{original(source.body)}</details> : <>{text}{original(source.body)}</>;
  const portraitInfo=hasPortrait && <>
    <Link prefetch={false} href={profile} className={s.person}>
      {person && <ProfileCardPhoto src={person.image??""} name={author} focalPoint={person.focalPoint} className={s.personPhoto} sizes="114px"/>}
      <div>
        <span className={s.action}>{t("profile.viewProfile")} <ArrowUpRight size={15} aria-hidden/></span>
        <h2 dir="auto">{author}</h2>
        {person && <p>{person.roles.map(role=>taxonomyLabel(role,t,person.form)).join(" · ")}</p>}
        {person?.location && <p className={s.muted} dir="auto">{person.location}</p>}
      </div>
    </Link>
    {editorial && <>
      <section className={s.portraitGallery}>
        <h3>{t("home.framesMore")}</h3>
        <FocusMedia key={item.id} title={t("Focus.portraitPhotos")+" · "+author} image={image} photos={photos}/>
      </section>
      <p className={s.works}>{t("Focus.collection")} · <bdi>{editorial.book}</bdi><br/>
        {t("Focus.kind.script")} · <bdi>{editorial.screenplay}</bdi></p>
    </>}
  </>;
  // Older combined submissions can have an introduction but no per-kind text.
  const pitchKind=kinds.includes("script") && !item.sections?.script?.trim() ? "script" : item.kind;
  const storyKind=editorial ? "self" : item.kind;
  const hasFunding=kinds.includes("funding");
  const needKind=hasFunding ? "funding" : item.kind;
  const sections:ArticleSection[]=[];
  if(kinds.length>1) for(const id of new Set([item.kind,...kinds])) {
    const paragraph=id!=="funding" && item.sections?.[id]?.trim();
    const script=id==="script" && download;
    const money=id==="funding" && finance;
    const face=id==="self" && portraitInfo;
    const showRequest=id===needKind && request;
    if(!paragraph && !script && !money && !face && !showRequest && id!==pitchKind && !(id===storyKind && story)) continue;
    sections.push({id,label:t("Focus.kind."+id),content:<>
      {face}
      {showRequest && editorial && <h2 className={s.callTitle}>{t("Focus.horrorFilm")}</h2>}
      {showRequest}
      {id===pitchKind && pitch}
      {paragraph && <section className={s.chapter}><h2>{t("Focus.kind."+id)}</h2><p dir="auto">{paragraph}</p></section>}
      {id===storyKind && bio}
      {script}
      {money}
    </>});
  }
  const tabbed=sections.length>1;
  const details=supporting && <>
    {needs.length>0 && <section className={s.block}>
      <h2>{t(needs.length>1?"FocusStory.roles":"FocusDesk.need")}</h2>
      <dl className={s.needs}>{needs.map(({need,pay})=><div key={need}>
        <dt>{taxonomyLabel(ROLE_BY_ID[need]?.label??need,t)}</dt>
        <dd>{t("Focus.pay."+pay)}</dd>
      </div>)}</dl>
    </section>}
    {(!tabbed || !hasFunding) && finance}
    {statements.map(field=><section key={field} className={s.block}>
      <h2>{t("FocusShow."+field)}</h2>
      <p dir="auto" className={s.statement}>{item[field]}</p>
      {original(source[field])}
    </section>)}
    {facts.length>0 && <dl className={s.metadata}>{facts.map(([key,value])=><div key={key}><dt>{key}</dt><dd dir="auto">{value}</dd></div>)}</dl>}
  </>;
  return <DirectoryPage area="spotlight">
    <article className={"site-container "+s.detail}>
      <div className={s.top}>
        <ContextBackLink href="/spotlight" className={s.action}><ArrowLeft size={18} aria-hidden/>{t("Focus.title")}</ContextBackLink>
        <FocusActions id={item.id} title={title}/>
      </div>
      <div className={s.article}>
        <div className={s.feature} data-cover={hasCover} data-portrait={portrait}>
          <div className={s.heading}>
            <div className={s.identity}>
              {!tabbed && !hasFunding && <p className={s.kicker}>{kinds.map(kind=>t("Focus.kind."+kind)).join(" ·\u00a0")}</p>}
              <h1 dir="auto">{hasFunding && !closed && <span className={s.fundingTitle}>{t("Focus.seekingFunding")}</span>}<bdi>{title}</bdi></h1>
              <p className={s.byline}>
                {byline && <>{t("Focus.author")} <Link prefetch={false} href={profile}><bdi>{byline}</bdi></Link> · </>}
                <time dateTime={item.publishedAt}>{date.format(new Date(item.publishedAt))}</time>
              </p>
            </div>
            {!tabbed && <div className={s.follow}>
              {request}
              {pitch}
              {shortStory && bio}
              {download}
              <div className={s.flex}>{contact}{crewLink}</div>
            </div>}
          </div>
          {hasMedia && <div className={s.visual}>
            <FocusMedia key={item.id} {...{title,image,photos,clip,vimeo,videoFirst}}/>
          </div>}
        </div>
        {translated && <p className={s.muted}>{t("contentTranslation.machineLabel")}</p>}
        {tabbed && <div id="introduction">
          <ArticleTabs key={item.id} sections={sections} label={t("FocusBlog.chapters")}/>
          <div className={s.topicActions}>{crewLink}{contact}</div>
        </div>}
        {!tabbed && compact && <nav className={s.jumps} aria-label={t("FocusBlog.chapters")}>
          <a href="#introduction">{t("FocusBlog.introduction")}</a>
          <a href="#blog">{t("FocusBlog.heading")}</a>
        </nav>}
        {(narrative || supporting) && <div id={tabbed ? undefined : "introduction"} className={s.reading} data-columns={!tabbed && columns}>
          {narrative && <div>
            {!tabbed && !shortStory && bio}
            {!tabbed && chapters.map(kind=>{
              const heading=<h2>{t("Focus.kind."+kind)}</h2>;
              const paragraph=<p dir="auto">{item.sections?.[kind]}</p>;
              return chapters.length>=2 || (item.sections?.[kind]?.length ?? 0)>560
                ? <details className={s.chapter} key={kind}><summary>{heading}</summary>{paragraph}</details>
                : <section className={s.chapter} key={kind}>{heading}{paragraph}</section>;
            })}
            {questions.length>1
              ? <details className={s.interview}><summary><h2>{t("FocusStory.questions")}</h2></summary>{interview}</details>
              : questions.length>0 && <section className={s.interview}><h2>{t("FocusStory.questions")}</h2>{interview}</section>}
            {(item.facts?.length ?? 0)>2
              ? <details className={s.chapter}><summary><h2>{t("FocusFacts.more")}</h2></summary><StoryFacts facts={item.facts}/></details>
              : <StoryFacts facts={item.facts}/>}
          </div>}
          {tabbed ? <div className={s.extras}>{details}</div> : columns ? <aside>{details}</aside> : details}
        </div>}
        {!!item.references?.length && <StoryLinks refs={item.references} id={item.id}/>}
        <SpotlightBlog key={item.id} spotlightId={item.id}/>
        <div className={s.report}><Link className={s.action} href="/melden">{t("PublicReport.footerLink")}</Link></div>
      </div>
    </article>
  </DirectoryPage>;
}
