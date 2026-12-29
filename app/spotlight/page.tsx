import {focusEdition} from "@/lib/focus-editions";
import FocusRetry from "@/components/focus/FocusRetry";
import {getLocale,getTranslations} from "next-intl/server";
import DirectoryPage from "@/components/DirectoryPage";
import PageHeader from "@/components/PageHeader";
import FocusBrowse from "@/components/focus/FocusBrowse";
import s from "@/components/focus/Focus.module.css";
import {publicPageMetadata} from "@/lib/public-page-metadata";
import {listPublicFocus} from "@/lib/focus-server";
import {focusCard} from "@/lib/focus-browse";
import {ROLE_BY_ID} from "@/lib/filmRoles";
import {taxonomyLabel} from "@/lib/departments";

export const dynamic="force-dynamic";

export async function generateMetadata() {
  const meta=await getTranslations("Focus");
  return publicPageMetadata("/spotlight",meta("title"),meta("tagline"));
}
export default async function Spotlight() {
  const [t,items,locale]=await Promise.all([getTranslations(),listPublicFocus().catch(()=>null),getLocale()]);
  const title=t("Focus.title");
  return <DirectoryPage area="spotlight">
    <div className={s.surface}>
      <PageHeader badge={t("nav.discover")} withBackdrop={false} title={title}
        description={t("Focus.tagline")} cta={{href:"/spotlight/einreichen",label:t("Focus.submit")}}
        ctaSecondary={{href:"/spotlight/meine-beitraege",label:t("Focus.mine")}}/>
      <div className="site-container">
        {items ? <FocusBrowse items={items.map(item=>focusCard(focusEdition(item,locale),need=>taxonomyLabel(ROLE_BY_ID[need]?.label??need,t)))}/>
          : <div className={s.empty} role="alert"><p>{t("FocusDesk.error")}</p><FocusRetry/></div>}
      </div>
    </div>
  </DirectoryPage>;
}
