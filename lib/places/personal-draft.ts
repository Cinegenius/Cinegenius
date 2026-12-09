import { readLocationSettings } from "../profile-locations";
import { profilePlaceWriteFields } from './catalog';
import { countryCode } from './core';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

/** Keep recovery for all other fields; never persist an address in the personal
 * town field. Listing/company drafts deliberately use their separate contract. */
export function sanitizePersonalDraft(value: unknown, quickStart = false): unknown {
  if (!object(value)) return value;
  const result = { ...value };
  const form = object(value.form) ? { ...value.form } : result;
  const target = quickStart ? result : form;
  const cityKey = quickStart ? 'personCity' : 'city';
  const countryKey = quickStart ? 'personCountry' : 'country';
  const idKey = quickStart ? 'personPlaceCityId' : 'selected_place_city_id';
  if (typeof target[cityKey] === 'string') {
    const raw = [target[cityKey], target[countryKey]].filter(Boolean).join(', ');
    if (!profilePlaceWriteFields(raw, target[idKey])) {
      target[cityKey] = ''; target[idKey] = '';
      target[countryKey] = typeof target[countryKey] === 'string' ? countryCode(target[countryKey]) : '';
    }
  }
  if (typeof target.location === 'string') {
    target.location = profilePlaceWriteFields(target.location, target[idKey])?.location ?? '';
  }
  const settingsKey = quickStart ? "personLocationSettings" : "locationSettings";
  if (object(target[settingsKey])) {
    const settings = readLocationSettings(target[settingsKey]);
    settings.primary.label = "";
    settings.additional = settings.additional.map(item => {
      const fields = profilePlaceWriteFields(item.location, item.selectedCityId || undefined);
      return { ...item, label: "", location: fields?.location ?? "", selectedCityId: fields?.place_city_id ?? "" };
    });
    target[settingsKey] = settings;
  }
  for (const key of ['address' ,'street','street_address','house_number','postal_code','postcode','zip_code']) delete target[key];
  if (!quickStart && object(value.form)) result.form = form;
  return result;
}
