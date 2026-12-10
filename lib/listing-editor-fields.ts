import {OFFER_MODERATION_COLUMNS} from './offer-moderation';
/** Private editor projection, only after fresh canonical listing edit authority. */
export const LISTING_EDITOR_COLUMNS='place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id,user_id,responsible_person,type,category,title,description,price,city,image_url,company_id,published,metadata,blocked_dates,floor_plan_url,extra_images,created_at,'+OFFER_MODERATION_COLUMNS;

export type ListingEditorRow=Record<string,unknown>&{id:string;user_id:string|null;company_id:string|null;responsible_person:unknown};
const editorFields=new Set(LISTING_EDITOR_COLUMNS.split(','));
/** Narrow the actual selected record; never serialize an error or an expanded projection. */
export function isListingEditorRow(value:unknown,id:string):value is ListingEditorRow{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const row=value as Record<string,unknown>,keys=Object.keys(row);
  return keys.length===editorFields.size&&keys.every(key=>editorFields.has(key))&&
    typeof row.id==='string'&&row.id.toLowerCase()===id.toLowerCase()&&
    (row.user_id===null||typeof row.user_id==='string')&&(row.company_id===null||typeof row.company_id==='string');
}
