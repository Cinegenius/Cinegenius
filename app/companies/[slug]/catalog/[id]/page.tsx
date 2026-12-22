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
 return <main className="site-container mobile-bottom-nav-clear space-y-6 pb-12 pt-24">
  <Link href={`/companies/${encodeURIComponent(slug)}#catalog`} className="inline-flex min-h-11 items-center text-gold">← {company.name} · {t('title')}</Link>
  <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
   <ListingPhotoGallery images={Array.isArray(item.images)?item.images:[]} title={item.name}/>
   <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
    <p className="text-sm font-semibold text-gold">{market(item.catalog_mode)}</p><h1 className="break-words font-display text-3xl text-text-primary">{item.name}</h1>
    <p className="text-sm text-text-muted">{[item.brand,item.model].filter(Boolean).join(' · ')}</p>
    <p className="text-xl font-semibold">{listingPriceLabel(item.price_day??0,catalogPriceMetadata(item),'',locale,market)}</p>
    <p className="text-sm text-text-secondary">{market('fields.quantity')}: {item.quantity??1}</p>
    <p className="text-sm text-text-muted">{market('quantityHint')}</p>
    <div className="flex flex-wrap gap-2 text-sm">{typeof item.available==='boolean'&&<span className={item.available?'text-emerald-400':'text-text-muted'}>{ui(item.available?'common.available':'common.unavailable')}</span>}{item.condition&&['neu','sehr_gut','gut','gebraucht','wartung'].includes(item.condition)&&<span className="text-text-secondary">· {ui('props.conditionLabel')}: {t(`conditions.${item.condition}`)}</span>}</div>
    <Link href={`/companies/${encodeURIComponent(slug)}`} className="block min-h-11 rounded-xl border border-border p-4"><span className="block font-semibold">{company.name} ↗</span><span className="text-sm text-text-muted">{company.city}</span></Link>
    <Link href={`/companies/${encodeURIComponent(slug)}/message?equipment_id=${encodeURIComponent(id)}`} className="flex min-h-11 items-center justify-center rounded-xl bg-gold px-5 py-3 text-center font-semibold text-bg-primary">{t('inquire')}</Link>
    <p className="text-sm text-text-muted">{t('inquiryHelp')}</p>
    <div className="flex flex-wrap gap-2 text-sm text-text-secondary">{(['pickup','shipping','delivery'] as const).filter(k=>item[`${k}_available`]).map(k=><span className="rounded-lg border border-border px-3 py-2" key={k}>{market(k)}</span>)}</div>
    <ProfileLinks value={item.profile_links}/>
   </section>
  </div>
  {item.description&&<section className="rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7"><p className="max-w-4xl whitespace-pre-wrap break-words text-base leading-7 text-text-secondary">{item.description}</p></section>}
 </main>;
}
