/** Town/region labels, never postal addresses. Catalogue-validated names can
 * contain digits; manual small-town names do not require catalogue coverage. */
export function isPersonalPlaceLabel(value: string, catalogued = false): boolean {
  const text = value.trim();
  if (!text || text.length > 200 || /[\r\n\t]/.test(text)) return false;
  if (catalogued) return true;
  if (text.length > 100 || !/^[\p{L}\p{M}\p{N}\p{Pd}\s.'‘’ʻʼ()/]+$/u.test(text)) return false;
  return !/\p{N}/u.test(text) && !/(?:stra(?:ß|ss)e|str\.|street|avenue|road|boulevard|lane|drive|rue|rua|calle|avenida|carretera|travessa|logradouro|شارع|улица|проспект|вулиця|вул\.|ulica|utca|út|丁目|番地|번지)(?:\s|$)/iu.test(text);
}

/** Personal profiles never serialize legacy address fields or stored precise
 * coordinates. Map routes explicitly add the separate city-centre projection. */
export function projectPersonalLocation(row: Record<string, unknown>): Record<string, unknown> {
  const result = { ...row };
  for (const key of ['address', 'street', 'street_address', 'house_number', 'postal_code', 'postcode', 'zip_code', 'place_original']) {
    if (key in result) result[key] = null;
  }
  result.lat = null; result.lng = null;
  const city = typeof row.place_city_name === 'string' ? row.place_city_name.trim() : '';
  const region = typeof row.place_region_name === 'string' ? row.place_region_name.trim() : '';
  const country = typeof row.place_country_code === 'string' && /^[A-Z]{2}$/.test(row.place_country_code) ? row.place_country_code : '';
  if ('place_country_code' in result) result.place_country_code = country || null;
  const catalogued = row.place_status === 'verified' && !!row.place_city_id && !!country;
  const safeCity = isPersonalPlaceLabel(city, catalogued);
  const safeRegion = isPersonalPlaceLabel(region, catalogued) ? region : '';
  if (city && !safeCity) {
    result.place_city_name = null; result.place_city_id = null; result.place_status = 'empty';
  }
  if (region && !safeRegion) { result.place_region_name = null; result.place_region_id = null; }
  for (const key of ['location', 'city', 'location_city', 'location_region', 'location_country']) {
    if (!(key in row)) continue;
    if (key === 'location' && safeCity) { result[key] = [city, safeRegion, country].filter(Boolean).join(', '); continue; }
    if (key === 'city' && safeCity) { result[key] = city; continue; }
    const raw = typeof row[key] === 'string' ? row[key].trim() : '';
    const parts = raw.split(',').map(part => part.trim()).filter(Boolean);
    result[key] = parts.length > 0 && parts.length <= 3 && parts.every(part => isPersonalPlaceLabel(part)) ? raw : null;
  }
  return result;
}
