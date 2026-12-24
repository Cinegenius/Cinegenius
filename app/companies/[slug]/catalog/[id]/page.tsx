import {ArrowLeft, ArrowUpRight, Check, MessageSquare} from 'lucide-react';
import styles from '@/components/OfferDetail.module.css';
import ProfileLinks from '@/components/ProfileLinks';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {getLocale,getTranslations} from 'next-intl/server';
import {db} from '@/lib/db';
import ListingPhotoGallery from '@/components/ListingPhotoGallery';
import {catalogPriceMetadata} from '@/lib/company-catalog';
import {listingPriceLabel} from '@/lib/listing-price';
export const dynamic='force-dynamic';
export default async function CatalogItem({params}:{params:Promise<{slug:string;id:string}>}){
 const {slug,id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
 const [companyResult,t,market,locale,ui]=await Promise.all([db.from('companies').select('id,name,slug,city').eq('slug',slug).eq('published',true).maybeSingle(),getTranslations('CompanyCatalog'),getTranslations('MarketplaceOffer'),getLocale(),getTranslations()]);
 if(companyResult.error)throw new Error('catalog_unavailable');if(!companyResult.data)notFound();const company=companyResult.data;
 const itemResult=await db.from('company_equipment').select('id,name,category,description,profile_links,images,currency,price_day,price_week,price_on_request,catalog_mode,catalog_sale_price,catalog_rent_unit,quantity,brand,model,condition,available,pickup_available,shipping_available,delivery_available').eq('company_id',company.id).eq('id',id).eq('published',true).maybeSingle();
 if(itemResult.error)throw new Error('catalog_unavailable');if(!itemResult.data)notFound();const item=itemResult.data;
 const companyHref = `/companies/${encodeURIComponent(slug)}`;
 const model = [item.brand, item.model].filter(Boolean).join(' · ');
 const delivery = (['pickup', 'shipping', 'delivery'] as const).filter(key => item[`${key}_available`]);
 const hasStatus = typeof item.available === 'boolean';
 const hasCondition = item.condition && ['neu', 'sehr_gut', 'gut', 'gebraucht', 'wartung'].includes(item.condition);
 return (
  <main data-frame-item="catalog" className={`site-container mobile-bottom-nav-clear space-y-6 pb-12 pt-24 ${styles.catalog}`}>
   <Link href={`${companyHref}#catalog`} data-catalog-return className="inline-flex min-h-11 items-center text-gold">
    <ArrowLeft className="hidden shrink-0 rtl:rotate-180" size={16} aria-hidden />
    <span aria-hidden>←</span>
    <span>{company.name} · {t('title')}</span>
   </Link>
   <div data-catalog-layout className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
    <ListingPhotoGallery images={Array.isArray(item.images) ? item.images : []} title={item.name} />
    <section data-catalog-info className="min-w-0 space-y-5 rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
     <div data-catalog-title className="space-y-5">
      <p className="text-sm font-semibold text-gold">{market(item.catalog_mode)}</p>
      <h1 className="break-words font-display text-3xl text-text-primary">{item.name}</h1>
      {model && <p className="text-sm text-text-muted">{model}</p>}
     </div>
     <div data-catalog-terms className="space-y-5">
      <p data-offer-price className="text-xl font-semibold">{listingPriceLabel(item.price_day ?? 0, catalogPriceMetadata(item), '', locale, market)}</p>
      <p data-catalog-quantity className="text-sm text-text-secondary">{market('fields.quantity')}: <strong>{item.quantity ?? 1}</strong></p>
      <p data-offer-hint className="text-sm text-text-muted">{market('quantityHint')}</p>
      {(hasStatus || hasCondition) && <div data-catalog-status className="flex flex-wrap gap-2 text-sm">
       {hasStatus && <span data-available={item.available} className={item.available ? 'text-emerald-400' : 'text-text-muted'}>
        {ui(item.available ? 'common.available' : 'common.unavailable')}
       </span>}
       {hasCondition && <span className="text-text-secondary">{hasStatus && '· '}{ui('props.conditionLabel')}: {t(`conditions.${item.condition}`)}</span>}
      </div>}
      <Link href={companyHref} data-catalog-supplier className="block min-h-11 rounded-xl border border-border p-4">
       <span className="block font-semibold">{company.name}<span aria-hidden> ↗</span></span>
       {company.city && <span className="text-sm text-text-muted">{company.city}</span>}
       <ArrowUpRight className="hidden" size={17} aria-hidden />
      </Link>
      <Link href={`${companyHref}/message?equipment_id=${encodeURIComponent(id)}`} data-catalog-inquire className="flex min-h-11 items-center justify-center rounded-xl bg-gold px-5 py-3 text-center font-semibold text-bg-primary">
       <MessageSquare className="hidden shrink-0" size={16} aria-hidden />{t('inquire')}
      </Link>
      <p data-offer-hint className="text-sm text-text-muted">{t('inquiryHelp')}</p>
      {delivery.length > 0 && <div data-catalog-delivery className="flex flex-wrap gap-2 text-sm text-text-secondary">
       {delivery.map(key => <span className="rounded-lg border border-border px-3 py-2" key={key}>
        <Check className="hidden shrink-0" size={15} aria-hidden />{market(key)}
       </span>)}
      </div>}
      <ProfileLinks value={item.profile_links} />
     </div>
    </section>
   </div>
   {item.description && <section data-catalog-description className="rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
    <h2 className="hidden">{ui('Ui.text_23a2f2f64fae98')}</h2>
    <p className="max-w-4xl whitespace-pre-wrap break-words text-base leading-7 text-text-secondary">{item.description}</p>
   </section>}
  </main>
 );
}
