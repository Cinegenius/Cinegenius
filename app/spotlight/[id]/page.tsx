import {cache} from "react";
import {notFound} from "next/navigation";
import {getLocale,getTranslations} from "next-intl/server";
import {ArrowLeft,ArrowUpRight} from "lucide-react";
import Link from "next/link";
import ContextBackLink from "@/components/ContextBackLink";
import DirectoryPage from "@/components/DirectoryPage";
import FocusActions from "@/components/focus/FocusActions";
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
  return publicPageMetadata("/spotlight/"+item.id,item.title,item.intro);
}

export default async function SpotlightArticle({params}:Props) {
  const [item,t,locale]=await Promise.all([read((await params).id),getTranslations(),getLocale()]);
  if(!item) notFound();
  const {title,intro,body,author,image,photos,clip,vimeo,phase,genre,year,minutes,city,country,language,credits,goal,raised,purpose,until}=item;
  const campaign=item.campaign&&focusCampaign(item.campaign);
  const paypal=item.paypal&&focusPayPal(item.paypal);
  const euro=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"});
  const profile=item.profileSlug?"/profile/"+encodeURIComponent(item.profileSlug):null;
  const facts=[
    [t("ProjectPhase.label"),phase&&t("Focus.phase."+phase)],
    [t("profile.labelGenre"),genre],
    [t("CompanyVideos.year"),year],
    [t("BookingRequest.duration"),minutes&&new Intl.NumberFormat(locale,{style:"unit",unit:"minute"}).format(minutes)],
    [t("creators.filterCity"),city],[t("creators.filterCountry"),country],
    [t("creators.filterLanguage"),language],[t("CompanyVideos.credits"),credits],
  ].filter(row=>row[1]);
  const closed=until && until<new Date().toISOString().slice(0,10);
  return <DirectoryPage area="spotlight">
    <article className={"site-container "+s.detail}>
      <div className={s.top}>
        <ContextBackLink href="/spotlight" className={s.action}><ArrowLeft size={18} aria-hidden/>{t("Focus.title")}</ContextBackLink>
        <FocusActions id={item.id} title={title}/>
      </div>
      <div className={s.article}>
        <div>
          <p className={s.kicker}>{t("Focus.kind."+item.kind)}</p>
          <h1 dir="auto">{title}</h1>
          <p className={s.byline}>{t("Focus.author")} {profile?<Link className={s.action} href={profile}>{author}</Link>:author} · <time dateTime={item.publishedAt}>{date.format(new Date(item.publishedAt))}</time></p>
          <p className={s.intro} dir="auto">{intro}</p>
          <FocusMedia key={item.id} {...{title,image,photos,clip,vimeo}}/>
          {body && <p className={s.story} dir="auto">{body}</p>}
        </div>
        <aside>
          {item.need && item.pay && <section className={s.block}>
            <h2>{t("FocusDesk.need")}</h2>
            <p>{taxonomyLabel(ROLE_BY_ID[item.need]?.label??item.need,t)} · {t("Focus.pay."+item.pay)}</p>
            {profile && <Link href={profile} className={s.button}>{t("Organizations.contact")} · {author}<ArrowUpRight size={16}/></Link>}
          </section>}
          {(goal||purpose||campaign||paypal||item.kind==="funding")&&<section className={s.block}>
            <h2>{t("Focus.funding")}</h2>
            {purpose&&<p dir="auto">{purpose}</p>}
            {goal && <div className={s.meter}>
              <strong>{raised!=null?euro.format(raised)+" / ":""}{euro.format(goal)}</strong>
              {raised!=null&&<progress value={raised} max={goal} aria-label={t("Focus.funding")}/>}
              <p className={s.info}>{t("Focus.estimate")}</p>
            </div>}
            {until && <p>{t("FocusDesk.until")} {date.format(new Date(until))}</p>}
            {!closed && campaign && <a className={s.action} href={campaign} target="_blank" rel="noopener noreferrer nofollow ugc">{t("Focus.campaign")} · {new URL(campaign).hostname}<ArrowUpRight size={18}/></a>}
            {!closed && paypal && <a className={s.action} href={paypal} target="_blank" rel="noopener noreferrer nofollow ugc">{t("Focus.paypal")} · {new URL(paypal).pathname.slice(1)}<ArrowUpRight size={18}/></a>}
            {!closed && (campaign||paypal)&&<p className={s.info}>{t("Focus.paypalNote")}</p>}
            {!goal&&!purpose&&!campaign&&!paypal&&profile&&<Link className={s.action} href={profile}>{t("Organizations.contact")} · {author}</Link>}
          </section>}
          {facts.length>0 && <dl className={s.block}>{facts.map(([key,value])=><div key={key}><dt>{key}</dt><dd dir="auto">{value}</dd></div>)}</dl>}
          {profile && !item.need && <Link className={s.action} href={profile}>{t("profile.viewProfile")}<ArrowUpRight size={16}/></Link>}
          <div><Link className={s.action} href="/melden">{t("PublicReport.footerLink")}</Link></div>
        </aside>
      </div>
    </article>
  </DirectoryPage>;
}
