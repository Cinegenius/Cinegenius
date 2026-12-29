import {validateProfileLinks} from './profile-links';
import type { MarketplaceOffer } from "./marketplace-offer";
import { isStoredCurrency, listingCurrency, formatOfferAmount } from './currency';
export type ListingPriceMetadata = { marketplace?: MarketplaceOffer; price_negotiable?: boolean; price_on_request?: boolean; rental_type?: string; price_currency?: string };
export function listingPriceMetadata(value: unknown): ListingPriceMetadata {
  const data=value && typeof value==='object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
  const market=data.marketplace && typeof data.marketplace==='object'&&!Array.isArray(data.marketplace)?data.marketplace as Record<string,unknown>:null;
  const valid=market && ['rent','sale','both','service'].includes(String(market.mode)) && ['hour','day','week','month','project'].includes(String(market.unit)) && ['single','set','package'].includes(String(market.bundle)) && ['rent','sale'].every(kind=>['fixed','negotiable','request'].includes(String(market[`${kind}_mode`]))&&(market[`${kind}_price`]===null||(typeof market[`${kind}_price`]==='number'&&Number.isFinite(market[`${kind}_price`])))) && Array.isArray(market.fulfilment) && market.fulfilment.every(value=>['pickup','shipping','delivery'].includes(String(value))) && market.specs && typeof market.specs==='object'&&!Array.isArray(market.specs);
  return {...(valid ? {marketplace:market as MarketplaceOffer}:{}),...(isStoredCurrency(data.price_currency)?{price_currency:data.price_currency}:{}),price_negotiable:data.price_negotiable===true,price_on_request:data.price_negotiable!==true && data.price_on_request===true,...(typeof data.rental_type==='string'?{rental_type:data.rental_type}:{})};
}
export function listingPriceLabel(price:number|null|undefined, metadata:unknown=null, unit='/Tag',locale='de-DE',translate?:(key:string)=>string):string {
  const flags=listingPriceMetadata(metadata);
  const currency=listingCurrency(flags);
  const market=flags.marketplace;
  const words=(key:string)=>translate?.(key)??({request:'Preis auf Anfrage',rent:'Miete',sale:'Kauf',hour:'Std.',day:'Tag',week:'Woche',month:'Monat',project:'Projekt',negotiableShort:'VB',perItemShort:'pro Stück',wholeOfferShort:'gesamt'} as Record<string,string>)[key]??key;
  if(market){
    const format=(kind:'rent'|'sale')=>{const mode=market[`${kind}_mode`],value=market[`${kind}_price`];const amount=typeof value==='number'&&value>0?`${formatOfferAmount(value,currency,locale)}${kind==='rent'?`/${words(market.unit)}`:''}`:'';return mode==='request'?words('request'):mode==='negotiable'?amount?`${amount} ${words('negotiableShort')}`:words('negotiableShort'):amount||words('request');};
    const label=market.mode==='both'?`${words('rent')}: ${format('rent')} · ${words('sale')}: ${format('sale')}`:format(market.mode==='sale'?'sale':'rent');
    const basis=market.mode!=='service'&&(market.price_basis==='per_item'?'perItemShort':market.price_basis==='whole_offer'?'wholeOfferShort':null);
    return basis?`${label} · ${words(basis)}`:label;
  }
  const amount=typeof price==='number'&&Number.isFinite(price)&&price>0 ? `${formatOfferAmount(price,currency,locale)}${flags.rental_type==='kauf'?'':unit==='/Tag'&&translate?`/${words('day')}`:unit}` : '';
  if(flags.price_negotiable)return amount ? `${amount} ${words('negotiableShort')}` : words('negotiableShort');
  if(flags.price_on_request||!amount)return words('request');
  return amount;
}
export function listingPriceMetadataError(value:unknown,translate?:(key:string)=>string):string|null {
  if(!value||typeof value!=='object'||Array.isArray(value))return translate?translate('System.priceMetadataInvalid'):'Die Preisangaben sind ungültig.';
  const record=value as Record<string,unknown>;
  if (record.profile_links !== undefined && !validateProfileLinks(record.profile_links).valid) return translate ? translate("ProfileLinks.invalid") : "Invalid links";
  if ('price_currency' in record && !isStoredCurrency(record.price_currency)) return translate?translate('Regional.invalidCurrency'):'Die Preisangaben sind ungültig.';
  for(const key of ['price_negotiable','price_on_request'])if(key in record&&typeof record[key]!=='boolean')return translate?translate('System.priceModeInvalid'):'Bitte wähle eine gültige Preisart aus.';
  if(record.price_negotiable===true&&record.price_on_request===true)return translate?translate('System.priceModeConflict'):'Bitte wähle entweder Verhandlungsbasis oder Preis auf Anfrage.';
  return null;
}

/** Search-engine prices describe the actual unit and never invent a zero-euro offer. */
export function listingStructuredOffers(price:number|null|undefined,metadata:unknown):Record<string,unknown>[]|undefined {
  const flags=listingPriceMetadata(metadata),market=flags.marketplace;
  const offer=(amount:number,kind:'rent'|'sale'|'service',unit='day')=>({
    '@type':'Offer',price:amount,priceCurrency:listingCurrency(flags),
    businessFunction:kind==='service'?'http://purl.org/goodrelations/v1#ProvideService':kind==='sale'?'http://purl.org/goodrelations/v1#Sell':'http://purl.org/goodrelations/v1#LeaseOut',
    priceSpecification:{'@type':'UnitPriceSpecification',price:amount,priceCurrency:listingCurrency(flags),...(kind!=='sale'?{unitCode:({hour:'HUR',day:'DAY',week:'WEE',month:'MON',project:'C62'} as Record<string,string>)[unit],...(unit==='project'?{unitText:'project'}:{})}:{})},
  });
  if(market?.mode==='service'){const amount=market.rent_price;return market.rent_mode==='fixed'&&typeof amount==='number'&&amount>0?[offer(amount,'service',market.unit)]:undefined;}
  if(market){const offers=(['rent','sale'] as const).filter(kind=>market.mode===kind||market.mode==='both').flatMap(kind=>{const amount=market[`${kind}_price`];return market[`${kind}_mode`]==='fixed'&&typeof amount==='number'&&amount>0?[offer(amount,kind,market.unit)]:[];});return offers.length?offers:undefined;}
  return typeof price==='number'&&Number.isFinite(price)&&price>0&&!flags.price_negotiable&&!flags.price_on_request?[offer(price,flags.rental_type==='kauf'?'sale':'rent')]:undefined;
}

/** A day rate is not a purchase price. Give each transaction its own entity. */
export function listingStructuredData(
  price: number | null | undefined,
  metadata: ListingPriceMetadata,
  details: { name: string; description: string; image?: string; category?: string },
) {
  const context = { "@context": "https://schema.org" };
  const offers = listingStructuredOffers(price, metadata);
  if (!offers) {
    if (metadata.marketplace?.mode === "service") return { ...context, "@type": "Service", ...details };
    const { name, description, image } = details;
    return { ...context, "@type": "ItemPage", name, description, image };
  }
  const entries = offers.map(offer => ({
    "@type": offer.businessFunction === "http://purl.org/goodrelations/v1#Sell" ? "Product" : "Service",
    ...details,
    offers: [offer],
  }));
  return entries.length === 1 ? { ...context, ...entries[0] } : { ...context, "@graph": entries };
}
