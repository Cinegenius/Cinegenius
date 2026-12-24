import { newsEditionLanguages } from "@/lib/news-editions";

const fields = {
  title: ["title"],
  card: ["title", "summary"],
  article: ["title", "summary", "description"],
} as const;
type Scope = keyof typeof fields;

/** Only allowlisted edition codes enter PostgREST paths. Indexes and cards
 * never fetch article bodies or the entire multilingual document. */
export function newsEditionColumns(locale: string, scope: Scope) {
  const languages = newsEditionLanguages(locale);
  // A story originally in Belgian Dutch already has an exact match, even if
  // a Netherlands Dutch variant also exists.
  const original = languages.length > 1 ? ",edition_original:language_editions->>original" : "";
  return original + languages.flatMap((language, index) =>
    fields[scope].map(field => `,${index ? "base" : "edition"}_${field}:language_editions->variants->${language}->>${field}`)
  ).join("");
}

/** Match the original and the edition the reader can actually see. An nl
 * fallback must not match where an exact nl-BE text takes precedence. */
export function newsSearchFilter(search: string, locale: string, scope: "title" | "article") {
  // Quote the full pattern because .or() accepts PostgREST filter syntax.
  const literal = JSON.stringify(`%${search.replace(/[\\%_*]/g, "\\$&")}%`);
  const like = (field: string) => `${field}.ilike.${literal}`;
  const variant = (code: string) => fields[scope].map(field => like(`language_editions->variants->${code}->>${field}`));
  const [exact, fallback] = newsEditionLanguages(locale);
  const conditions = fields[scope].map(like);
  if (exact) conditions.push(...variant(exact));
  if (fallback) {
    const matches = variant(fallback);
    const any = matches.length === 1 ? matches[0] : `or(${matches.join(",")})`;
    conditions.push(`and(language_editions->>original.isdistinct.${exact},language_editions->variants->${exact}->>title.is.null,${any})`);
  }
  return conditions.join(",");
}

export function newsTitleFilter(search: string, locale: string) {
  return newsSearchFilter(search.slice(0, 120), locale, "title");
}

type SelectedFields = {edition_original?: string | null} & Partial<Record<`${"edition" | "base"}_${typeof fields.article[number]}`, string | null>>;

/** Pick one coherent edition, never mix a translated headline and an original
 * body. Strip every projection alias before passing the record to the client. */
export function publicNewsCopy<T extends object>(row: T, locale: string): T {
  const {
    edition_original, edition_title, edition_summary, edition_description,
    base_title, base_summary, base_description, ...original
  } = row as T & SelectedFields;
  if (!("entry_type" in original) || original.entry_type !== "news" || edition_original === locale || !(edition_title || base_title)) return original as T;
  return {
    ...original,
    title: edition_title || base_title,
    ...("summary" in original ? { summary: (edition_title ? edition_summary : base_summary) ?? "" } : {}),
    ...("description" in original ? { description: (edition_title ? edition_description : base_description) ?? "" } : {}),
  } as T;
}
