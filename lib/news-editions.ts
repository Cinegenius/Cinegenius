import { isAppLocale, type AppLocale } from "./i18n/locales";

export type NewsEdition = { title: string; summary: string; description: string };
export type NewsEditions = { original?: AppLocale; variants?: Partial<Record<AppLocale, NewsEdition>> };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.length <= max && !value.includes("\u0000");
}

/** An absent property preserves the stored versions. An explicit {} clears them.
 * Never turn a malformed edit into a deletion or truncate a submitted article. */
export function parseNewsEditions(value: unknown): NewsEditions | null {
  if (!record(value) || Object.keys(value).some(key => key !== "original" && key !== "variants")) return null;
  const result: NewsEditions = {};
  if ("original" in value) {
    if (!isAppLocale(value.original)) return null;
    result.original = value.original;
  }
  if ("variants" in value) {
    if (!record(value.variants)) return null;
    for (const [locale, variant] of Object.entries(value.variants)) {
      if (!isAppLocale(locale) || locale === result.original || !record(variant) ||
        Object.keys(variant).length !== 3 || !validText(variant.title, 2, 180) ||
        !validText(variant.summary, 1, 500) || !validText(variant.description, 1, 12000)) return null;
      result.variants ??= {};
      result.variants[locale] = {
        title: variant.title.trim(), summary: variant.summary.trim(), description: variant.description.trim(),
      };
    }
  }
  return result;
}

export function newsEditionLanguages(locale: string): AppLocale[] {
  if (!isAppLocale(locale)) return [];
  return locale === "nl-BE" ? [locale, "nl"] : [locale];
}

function editionFor(value: unknown, locale: string) {
  const editions = parseNewsEditions(value);
  for (const code of newsEditionLanguages(locale)) {
    if (editions?.original === code) break;
    const copy = editions?.variants?.[code];
    if (copy) return {code, copy};
  }
  return {code: editions?.original, copy: undefined};
}

export function newsEditionLocale(value: unknown, locale: string) {
  return editionFor(value, locale).code;
}

/** Resolve one complete, reviewed article on the server and drop other copies. */
export function localizedNewsEntry<T extends {title: string; entry_type?: string; language_editions?: unknown}>(entry: T, locale: string): T {
  const {language_editions, ...original} = entry;
  const copy = entry.entry_type === "news" ? editionFor(language_editions, locale).copy : undefined;
  return {...original, ...copy} as T;
}
