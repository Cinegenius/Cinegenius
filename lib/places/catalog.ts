import { SUPPORTED_LOCALES } from "../i18n/locales";
import rawData from './catalog.json' with { type: 'json' };
import { aliasOverrides, cityName, countryCode, countryName, placeKey, type Place } from './core';
import { isPersonalPlaceLabel } from './personal-location';
type LocalNames=Record<string,string>;
type CityEntry={id:string;selectionOnly?:boolean;name:string;country:string;region:string;district:string;aliases:string[];names:LocalNames};
type RegionEntry={id:string;code:string;name:string;country:string;aliases:string[];names:LocalNames};
const data=rawData as {countries:string[];regions:RegionEntry[];districts:{id:string;name:string;names:LocalNames}[];cities:CityEntry[]};
export const placeCatalog=data;
const cityById=new Map(data.cities.map(city=>[city.id,city]));
const regionById=new Map(data.regions.map(region=>[region.id,region]));
const districtById=new Map(data.districts.map(district=>[district.id,district]));
// Use the familiar local city names for the three German city-state labels.
// Region identities and the source catalogue remain unchanged.
const regionDisplayCityIds: Record<string,string> = {
 'DE:geonames:2950157':'geonames:2950159',
 'DE:geonames:2911297':'geonames:2911298',
 'DE:geonames:2944387':'geonames:2944388',
};
export function regionDisplayName(regionId:string,locale:string) {
 const region=regionById.get(regionId),city=cityById.get(regionDisplayCityIds[regionId]);
 return city ? city.names[locale] ?? cityName(city.id,city.name,locale) : region?.names[locale] ?? region?.name ?? '';
}
export function regionAliases(region:RegionEntry) {
 const city=cityById.get(regionDisplayCityIds[region.id]);
 return [...new Set([region.name,...region.aliases,...Object.values(region.names),...(city?[city.name,...Object.values(city.names),...SUPPORTED_LOCALES.map(locale=>cityName(city.id,city.name,locale))]:[])])];
}
export function cityDistrictName(city:CityEntry,locale:string) {
 const district=districtById.get(city.district);return district?.names[locale]??district?.name??'';
}
export function localizedPlaceFields(fields:Record<string,unknown>,locale:string): Record<string,unknown> {
 const city=cityById.get(String(fields.place_city_id??'')),region=regionById.get(String(fields.place_region_id??''));
 return {...fields,place_search_terms:[...new Set([city?.name??"",...Object.values(city?.names??{}),...(aliasOverrides[city?.id??""]??[]),...(region?regionAliases(region):[]),...(SUPPORTED_LOCALES.map(language=>fields.place_country_code?countryName(String(fields.place_country_code),language):""))])],place_region_aliases:region?regionAliases(region):[],place_city_name:city ? city.names[locale] ?? cityName(city.id,String(fields.place_city_name??city.name),locale) : fields.place_city_name,place_region_name:region?regionDisplayName(region.id,locale):fields.place_region_name};
}
export function aliases(city:typeof data.cities[number]) {return [...new Set([city.name,...city.aliases,...Object.values(city.names),...SUPPORTED_LOCALES.map(locale=>cityName(city.id,city.name,locale)),...(aliasOverrides[city.id]??[])])];}
type CityRecord=typeof data.cities[number];
const exactIndex=new Map<string,CityRecord[]>();
for(const city of data.cities)for(const alias of new Set(aliases(city).map(placeKey))){const key=city.country+":"+alias;const existing=exactIndex.get(key);if(existing)existing.push(city);else exactIndex.set(key,[city]);}
/** Candidates only: a label match is not a verified or persisted place identity. */
export function placeCandidatesForLabel(label: string, country = "") {
 const key=placeKey(label);
 return key?(country?[country]:data.countries).flatMap(code=>exactIndex.get(code+":"+key)??[]):[];
}
// This is a subset, not a complete gazetteer. A single catalogue match is not
// evidence that smaller namesakes do not exist. Only these reviewed variants
// may be normalized without an explicit selection of a catalogue ID.
const reviewedAliases = new Map<string,string>(Object.entries(aliasOverrides).flatMap(([id, values]) =>
 values.map(value => [`DE:${placeKey(value)}`, id] as const)));
export function resolvePlace(raw: string, selectedCityId?: unknown): Place {
 if (typeof selectedCityId === 'string' && selectedCityId) {
  const selected = placeFieldsForId(selectedCityId, raw);
  if (selected) return {countryCode:selected.place_country_code,regionId:selected.place_region_id,cityId:selected.place_city_id,city:selected.place_city_name,region:selected.place_region_name,status:'verified'};
 }
 const parts=raw.split(',').map(s=>s.trim()).filter(Boolean), country=countryCode(parts.at(-1)??'');
 const empty:Place={countryCode:country,regionId:null,cityId:null,city:parts[0]??'',region:'',status:raw.trim()?'pending':'empty'};
 // Never infer a country from a city name, including well-known names.
 if(!country){
  const key=placeKey(raw),region=data.regions.find(r=>regionAliases(r).some(alias=>placeKey(alias)===key));
  const hasCity=data.countries.some(code=>exactIndex.get(code+":"+key)?.length);
  return region&&!hasCity?{...empty,city:'',region:raw}:empty;
 }
 const rest=parts.slice(0,-1); if(!rest.length)return {...empty,city:'',status:'verified'};
 const city=rest[0],regionText=rest.slice(1).join(', ');
 const regions=data.regions.filter(r=>r.country===country);
 const region=regions.filter(r=>[r.id,...regionAliases(r)].some(n=>placeKey(n)===placeKey(regionText)));
 const regionAsCity=regions.find(r=>regionAliases(r).some(n=>placeKey(n)===placeKey(city)));
 if(regionAsCity&&!regionText&&!(exactIndex.get(country+":"+placeKey(city))?.length))return {...empty,city:'',region:regionAsCity.name,regionId:regionAsCity.id};
 if(regionText&&region.length!==1)return {...empty,region:regionText};
 const candidates=(exactIndex.get(country+":"+placeKey(city))??[]).filter(c=>!regionText||c.region===region[0].id);
 if(candidates.length!==1 || reviewedAliases.get(country+':'+placeKey(city))!==candidates[0].id)return {...empty,region:regionText,regionId:region[0]?.id??null};
 const found=candidates[0],parent=regions.find(r=>r.id===found.region);
 return {countryCode:country,regionId:parent?.id??null,cityId:found.id,city:found.name,region:parent?.name??'',status:'verified'};
}
export function placeWriteFields(raw: string, selectedCityId?: unknown) {
 const p=resolvePlace(raw, selectedCityId);return {place_country_code:p.countryCode||null,place_region_id:p.regionId,place_city_id:p.cityId,place_city_name:p.city,place_region_name:p.region,place_status:p.status,place_original:raw};
}

/** Personal profiles store a town, optional region and country only. Never keep
 * the submitted address in the legacy location or place_original fields. */
export function profilePlaceWriteFields(raw: string, selectedCityId?: unknown, current?: Record<string, unknown> | null) {
 if (selectedCityId === undefined && current?.place_status === 'verified') {
  const canonical = [current.place_city_name, current.place_region_name, current.place_country_code].filter(Boolean).join(', ');
  const reviewed = placeFieldsForId(String(current.place_city_id ?? ''), canonical);
  const sameCity = reviewed && (String(current.location ?? '').trim() === raw.trim()
   || placeFieldsForId(reviewed.place_city_id, raw)
   || placeFieldsForId(reviewed.place_city_id, [raw, reviewed.place_country_code].join(', ')));
  if (reviewed && sameCity) return { ...reviewed, location: canonical, place_original: canonical };
 }
 const fields = placeWriteFields(raw.trim(), selectedCityId);
 const parts = raw.split(',').map(part => part.trim()).filter(Boolean);
 // Known places with numbers (for example 6th of October) must still work.
 const catalogued = fields.place_status === 'verified' || placeCandidatesForLabel(fields.place_city_name, fields.place_country_code ?? '')
  .some(city => placeFieldsForId(city.id, raw));
 if (!catalogued && (parts.length > 3 || !parts.every(part => isPersonalPlaceLabel(part))
  || !isPersonalPlaceLabel(fields.place_city_name) || (fields.place_region_name && !isPersonalPlaceLabel(fields.place_region_name)))) return null;
 const location = [fields.place_city_name, fields.place_region_name, fields.place_country_code].filter(Boolean).join(', ');
 return { ...fields, location, place_original: location };
}
/** Public projection: never exposes the private migration journal. */
export function placeReadFields(raw: string, stored?: object, locale="de") {
 const record=stored as Record<string,unknown>|undefined;
 if(record && ["verified","pending","empty"].includes(String(record.place_status))) return localizedPlaceFields(Object.fromEntries(["place_country_code","place_region_id","place_city_id","place_city_name","place_region_name","place_status"].map(key=>[key,record[key]])),locale);
 const fields=placeWriteFields(raw); return localizedPlaceFields({place_country_code:fields.place_country_code,place_region_id:fields.place_region_id,place_city_id:fields.place_city_id,place_city_name:fields.place_city_name,place_region_name:fields.place_region_name,place_status:fields.place_status},locale);
}
export function cityWriteFields(raw: string, selectedCityId?: unknown) {
 const fields=placeWriteFields(raw, selectedCityId);return {...fields,city:fields.place_city_name};
}
export function placeSearchFilter(query:string) {
 const key=placeKey(query);if(key.length<2)return '';
 const ids=[...new Set(data.countries.flatMap(code=>(exactIndex.get(code+':'+key)??[]).map(city=>city.id)))].slice(0,50);
 const country=countryCode(query);
 return [ids.length?`place_city_id.in.(${ids.join(',')})`:'',country?`place_country_code.eq.${country}`:''].filter(Boolean).join(',');
}
/** Explicit reviewer selection disambiguates homonyms without accepting a forged path. */
export function placeFieldsForId(cityId:string,raw:string) {
 const city=cityById.get(cityId);
 if(!city)return null;
 const parts=raw.split(',').map(part=>part.trim());
 if(parts.length<2||!parts[0]||!parts.at(-1))return null;
 if(parts.some(part=>part&&!placeKey(part)))return null;
 const region=regionById.get(city.region);
 const regionKeys=new Set(region?[region.id,...regionAliases(region)].map(placeKey):[]);
 const matchesCity=(value:string)=>{
  const key=placeKey(value);
  return (exactIndex.get(city.country+':'+key)??[]).some(candidate=>candidate.id===city.id)
   ||Object.values(city.names).some(name=>placeKey(name)===key);
 };
 let matched=false;
 // Commas can belong to a catalogued name. Test field boundaries against this
 // explicit city's aliases, parent region and country, never against guessed IDs.
 for(let countryStart=parts.length-1;countryStart>0;countryStart--){
  if(countryCode(parts.slice(countryStart).join(', '))!==city.country)continue;
  const path=parts.slice(0,countryStart);
  if(matchesCity(path.join(', '))){matched=true;break;}
  for(let regionStart=1;regionStart<path.length;regionStart++){
   const regionText=path.slice(regionStart).filter(Boolean).join(', ');
   if(regionText&&!regionKeys.has(placeKey(regionText)))continue;
   if(matchesCity(path.slice(0,regionStart).join(', '))){matched=true;break;}
  }
  if(matched)break;
 }
 if(!matched)return null;
 return {place_country_code:city.country,place_region_id:region?.id??null,place_city_id:city.id,place_city_name:city.name,place_region_name:region?.name??'',place_status:'verified',place_original:raw};
}
