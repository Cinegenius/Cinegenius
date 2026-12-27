import { discoveryLocations } from "../profile-locations";
import { SUPPORTED_LOCALES } from "../i18n/locales";
import { COUNTRY_CODES } from './countries';
export type Place = { countryCode: string; regionId: string | null; cityId: string | null; city: string; region: string; status: 'verified' | 'pending' | 'empty' };
export const PLACE_COLUMNS = 'place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status';
export function placeKey(value: string) { return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]/gu,''); }
const countryLabelers = new Map<string, Intl.DisplayNames>(SUPPORTED_LOCALES.map(locale => [locale, new Intl.DisplayNames([locale], {type:'region'})]));
export function countryName(code: string, locale = 'de') {
 // Older public records may have no country or a free-text legacy label.
 // Intl.DisplayNames throws for those values; rendering must retain the row.
 if (!code || !/^(?:[a-z]{2}|[0-9]{3})$/i.test(code)) return code;
 return (countryLabelers.get(locale) ?? new Intl.DisplayNames([locale], {type:'region'})).of(code) ?? code;
}
// Vowel marks distinguish countries such as Togo and Tonga in Hindi.
// Keep full labels first and allow loose spelling only for unique aliases.
const exactCountries = new Map<string, string>();
const countryAliases = new Map<string, string>();
function countryKey(value: string) { return value.trim().normalize('NFC').toLowerCase(); }
for (const code of COUNTRY_CODES) {
 for (const name of [code, ...SUPPORTED_LOCALES.map(locale => countryName(code, locale))]) {
  exactCountries.set(countryKey(name), code);
  const key = placeKey(name);
  const previous = countryAliases.get(key);
  countryAliases.set(key, previous === undefined || previous === code ? code : '');
 }
}
export function countryCode(value: string) {
 return exactCountries.get(countryKey(value)) ?? countryAliases.get(placeKey(value)) ?? '';
}
const names: Record<string,Record<string,string>> = {
 'geonames:2886242': {de:'Köln',en:'Cologne',es:'Colonia',it:'Colonia',cs:'Kolín nad Rýnem',hu:'Köln',nl:'Keulen','nl-BE':'Keulen',sv:'Köln',fr:'Cologne',pl:'Kolonia','pt-PT':'Colónia','zh-Hans':'科隆',ja:'ケルン',ko:'쾰른',ru:'Кёльн',uk:'Кельн',hi:'कोलोन','pt-BR':'Colônia',ta:'கொலோன்',te:'కొలోన్',tr:'Köln'},
 'geonames:2925533': {de:'Frankfurt am Main',en:'Frankfurt am Main',es:'Fráncfort del Meno',it:'Francoforte sul Meno',cs:'Frankfurt nad Mohanem',hu:'Frankfurt am Main',nl:'Frankfurt am Main','nl-BE':'Frankfurt am Main',sv:'Frankfurt am Main',fr:'Francfort-sur-le-Main',pl:'Frankfurt nad Menem','pt-PT':'Frankfurt am Main','zh-Hans':'美因河畔法兰克福',ja:'フランクフルト・アム・マイン',ko:'프랑크푸르트암마인',ru:'Франкфурт-на-Майне',uk:'Франкфурт-на-Майні',hi:'फ़्रैंकफ़र्ट आम माइन','pt-BR':'Frankfurt am Main',ta:'ஃபிராங்க்ஃபர்ட் ஆம் மைன்',te:'ఫ్రాంక్‌ఫర్ట్ ఆమ్ మైన్',tr:'Frankfurt am Main'},
 'geonames:2867714': {de:'München',en:'Munich',es:'Múnich',it:'Monaco di Baviera',cs:'Mnichov',hu:'München',nl:'München','nl-BE':'München',sv:'München',fr:'Munich',pl:'Monachium','pt-PT':'Munique','zh-Hans':'慕尼黑',ja:'ミュンヘン',ko:'뮌헨',ru:'Мюнхен',uk:'Мюнхен',hi:'म्यूनिख','pt-BR':'Munique',ta:'மியூனிக்',te:'మ్యూనిక్',tr:'Münih'},
 'geonames:2761369': {de:'Wien',en:'Vienna',es:'Viena',it:'Vienna',cs:'Vídeň',hu:'Bécs',nl:'Wenen','nl-BE':'Wenen',sv:'Wien',fr:'Vienne',pl:'Wiedeń','pt-PT':'Viena','zh-Hans':'维也纳',ja:'ウィーン',ko:'빈',ru:'Вена',uk:'Відень',hi:'वियना','pt-BR':'Viena',ta:'வியன்னா',te:'వియన్నా',tr:'Viyana'},
 'geonames:3067696': {de:'Prag',en:'Prague',es:'Praga',it:'Praga',cs:'Praha',hu:'Prága',nl:'Praag','nl-BE':'Praag',sv:'Prag',fr:'Prague',pl:'Praga','pt-PT':'Praga','zh-Hans':'布拉格',ja:'プラハ',ko:'프라하',ru:'Прага',uk:'Прага',hi:'प्राग','pt-BR':'Praga',ta:'பிராக்',te:'ప్రాగ్',tr:'Prag'},
 'geonames:2657896': {de:'Zürich',en:'Zurich',es:'Zúrich',it:'Zurigo',cs:'Curych',hu:'Zürich',nl:'Zürich','nl-BE':'Zürich',sv:'Zürich',fr:'Zurich',pl:'Zurych','pt-PT':'Zurique','zh-Hans':'苏黎世',ja:'チューリッヒ',ko:'취리히',ru:'Цюрих',uk:'Цюрих',hi:'ज़्यूरिख','pt-BR':'Zurique',ta:'சூரிச்',te:'జ్యూరిచ్',tr:'Zürih'},
 'geonames:2950159': {hi:'बर्लिन','pt-BR':'Berlim',ta:'பெர்லின்',te:'బెర్లిన్',tr:'Berlin'},
 'geonames:2911298': {hi:'हैम्बर्ग','pt-BR':'Hamburgo',ta:'ஹாம்பர்க்',te:'హాంబర్గ్',tr:'Hamburg'},
 'geonames:2944388': {hi:'ब्रेमेन','pt-BR':'Bremen',ta:'பிரேமன்',te:'బ్రెమెన్',tr:'Bremen'},
};

/** Reviewed variant labels shared unchanged by the catalogue and search. */
export const aliasOverrides: Record<string,string[]> = {'geonames:2925533':['Frankfurt a.M.','Frankfurt a. M.','Frankfurt/Main','Frankfurt am Main'],'geonames:2886242':['Köln','Cologne','Koeln']};
const citySearchAliasGroups = Object.entries(names).map(([id, labels]) =>
 [...new Set([...Object.values(labels), ...(aliasOverrides[id] ?? [])])]);
/** Search only: exact known aliases expand without assigning an identity or country. */
export function placeCitySearchAliases(query: string): string[] {
 const key = placeKey(query);
 if (!key) return [];
 const group = citySearchAliasGroups.find(labels => labels.some(label => placeKey(label) === key));
 return group ? [...group] : [];
}

export function cityName(id: string | null, fallback: string, locale = 'de') { return (id && (names[id]?.[locale] ?? names[id]?.[locale.split('-')[0]])) || fallback; }
export function placeFromRecord(input: object): Place {
 const row=input as Record<string,unknown>;
 return {countryCode:String(row.place_country_code??''),regionId:row.place_region_id as string|null??null,cityId:row.place_city_id as string|null??null,city:String(row.place_city_name??''),region:String(row.place_region_name??''),status:(row.place_status as Place['status'])??'pending'};
}
export function placeInputValue(row: object, legacy: string) {
 const p=placeFromRecord(row); return p.countryCode ? [p.city,p.region,p.countryCode].join(', ') : legacy;
}
export function placeDisplay(row: object, fallback: string, locale: string) {
 const p=placeFromRecord(row);return p.status==='verified' ? [cityName(p.cityId,p.city,locale),countryName(p.countryCode,locale)].filter(Boolean).join(', ') : fallback;
}
export function placeOptions(rows: object[], kind:'city'|'country'|'region', locale:string, country='') {
 const options=new Map<string,string>();for(const row of rows.flatMap(discoveryLocations)){const p=placeFromRecord(row);if(country&&p.countryCode!==country)continue;
 if(kind==='country'&&p.countryCode)options.set(p.countryCode,countryName(p.countryCode,locale));
 if(kind==='region'&&p.regionId)options.set(p.regionId,p.region);
 if(kind==='city'&&p.status==='verified'&&p.cityId)options.set(p.cityId,[cityName(p.cityId,p.city,locale),p.region,countryName(p.countryCode,locale)].filter(Boolean).join(', '));}
 return [...options].map(([value,label])=>({value,label})).sort((a,b)=>new Intl.Collator(locale,{sensitivity:'base'}).compare(a.label,b.label));
}
export const UNASSIGNED_COUNTRY = 'unassigned';
const LEGACY_CITY_PREFIX = 'legacy:';
export function legacyCityFilter(value: string) { return value.startsWith(LEGACY_CITY_PREFIX) ? value.slice(LEGACY_CITY_PREFIX.length) : null; }
/** Discovery-only text choices do not promote member text to a verified identity. */
export function browsePlaceOptions(rows: object[], kind:'city'|'country'|'region', locale:string, country='', unassignedLabel='') {
 rows=rows.flatMap(discoveryLocations);
 const eligible=country ? rows.filter(row=>matchesPlace(row,'country',country)) : rows;
 const options=new Map(placeOptions(eligible,kind,locale).map(option=>[option.value,option.label]));
 for(const row of eligible){const p=placeFromRecord(row);
  if(kind==='country'&&!p.countryCode)options.set(UNASSIGNED_COUNTRY,unassignedLabel);
  if(kind==='city'&&!p.cityId&&p.city.trim()&&hasPlaceCity(p.city))options.set(LEGACY_CITY_PREFIX+p.city,p.city);
 }
 return [...options].map(([value,label])=>({value,label})).sort((a,b)=>new Intl.Collator(locale,{sensitivity:'base'}).compare(a.label,b.label));
}
export function matchesPlace(row: object, kind:'city'|'country'|'region', id:string){
 const p=placeFromRecord(row);
 if(kind==='country'&&id===UNASSIGNED_COUNTRY)return !p.countryCode;
 const legacy=kind==='city'?legacyCityFilter(id):null;
 if(legacy!==null){if(!legacy||legacy.length>320)return false;const record=row as Record<string,unknown>,names=[legacy,...placeCitySearchAliases(legacy)].map(name=>name.toLowerCase());return [p.city,record.city,record.location].some(name=>typeof name==='string'&&names.includes(name.toLowerCase()));}
 return !id||(kind==='city'?p.cityId:kind==='country'?p.countryCode:p.regionId)===id;
}
/** PostgREST expressions for the discovery-only choices; canonical IDs still use eq. */
export function legacyPlaceQuery(kind:'city'|'country'|'region', value:string, legacyColumn:'city'|'location'='city') {
 if(kind==='country'&&value===UNASSIGNED_COUNTRY)return 'place_country_code.is.null,place_country_code.eq.""';
 const legacy=kind==='city'?legacyCityFilter(value):null;
 if(legacy===null)return null;
 if(!legacy||legacy.length>320)return 'id.is.null';
 // Quoted literals plus escaped ILIKE metacharacters keep member text literal.
 const labels=[...new Set([legacy,...placeCitySearchAliases(legacy)])];
 return labels.flatMap(label=>['place_city_name',legacyColumn].map(column=>`${column}.${label.includes('*')?'eq':'ilike'}.${JSON.stringify(label.includes('*')?label:label.replace(/[\\%_]/g,'\\$&'))}`)).join(',');
}

export function hasPlaceCity(value: string) { const first=value.split(",")[0].trim();return !!first && !(value.split(",").length===1 && countryCode(first)); }
/** Upgrade old saved filters only when the visible records give one unique identity. */
export function canonicalFilterValue(value:string,rows:object[],kind:'city'|'country'|'region') {
 if(!value)return value;
 if(kind==='city'&&legacyCityFilter(value)!==null)return value;
 if(kind==='country')return countryCode(value)||value;
 if(kind==='city'&&value.startsWith('geonames:'))return value;
 const candidates=new Set<string>();
 for(const row of rows.flatMap(discoveryLocations)){const p=placeFromRecord(row),record=row as Record<string,unknown>;const id=kind==='city'?p.cityId:p.regionId;
 const labels=kind==='city'?[p.city,...Object.values(p.cityId?names[p.cityId]??{}:{})]:[p.region,...(Array.isArray(record.place_region_aliases)?record.place_region_aliases.filter((value):value is string=>typeof value==='string'):[])];
 if(id&&labels.some(label=>placeKey(label)===placeKey(value)))candidates.add(id);}
 return candidates.size===1?[...candidates][0]:value;
}
export function placeSearchMatches(input:object,query:string): boolean {
 const extra = discoveryLocations(input).slice(1);
 if (extra.some(place => placeSearchMatches(place, query))) return true;
 const row=input as Record<string,unknown>,p=placeFromRecord(input),key=placeKey(query);
 if(!key)return true;
 const terms=[p.city,p.region,p.countryCode,...(Array.isArray(row.place_search_terms)?row.place_search_terms.filter((value):value is string=>typeof value==='string'):[]),...Object.values(p.cityId?names[p.cityId]??{}:{})];
 if (terms.some(term=>placeKey(term).includes(key))) return true;
 if (p.cityId) return false;
 const aliases = new Set(placeCitySearchAliases(query).map(label => label.toLowerCase()));
 // SQL ILIKE exact alternatives use the original stored labels: do not fold
 // accents, trim or parse them, or expand region/country search terms as cities.
 const labels = [p.city, row.city, row.location].filter((value): value is string => typeof value === 'string');
 return labels.some(label => aliases.has(label.toLowerCase()));
}
