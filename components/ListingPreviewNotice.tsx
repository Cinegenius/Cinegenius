import {getTranslations} from 'next-intl/server';

/** A protected rendering of selected public fields; never a publication action. */
export default async function ListingPreviewNotice({id,isFundus=false}:{id:string;isFundus?:boolean}){
 const t=await getTranslations('MarketplaceOffer');
 return <div className="site-container pt-20 flex flex-wrap items-center gap-3 text-sm text-text-secondary" role="status">
  <span>{t('preview')}</span>
  <a className="min-h-11 inline-flex items-center text-gold underline" href={isFundus ? `/dashboard/fundus?item=${encodeURIComponent(id)}` : `/dashboard?tab=listings&editListing=${encodeURIComponent(id)}`}>{t('edit')}</a>
 </div>;
}
