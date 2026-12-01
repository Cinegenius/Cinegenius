import { LOCATION_CATEGORIES } from "./location-categories";
/** Translate known category labels without changing stored member values. */
const CATEGORY_KEYS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(LOCATION_CATEGORIES.map(category => [category.value, category.messageKey])),
  Filmstudio: "locFilmStudio",
};

export function locationCategoryLabel(value: string, translate: (key: string) => string): string {
  return Object.hasOwn(CATEGORY_KEYS, value) ? translate(CATEGORY_KEYS[value]) : value;
}
