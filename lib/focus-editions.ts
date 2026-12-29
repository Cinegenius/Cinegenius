import type {FocusPublic,FocusQuestion} from "./focus";
import {isAppLocale,type AppLocale} from "./i18n/locales";
import {gritos} from "./focus-editions/11-gritos";

// Public reading copies are separate from member content and UI dictionaries.
// Resolve access first. A later publication needs its own set of translations.
type ReadingCopy = Partial<Pick<FocusPublic,"intro"|"body"|"expertise"|"availableFor">> & {
  answers?: Partial<Record<FocusQuestion,string>>;
};
type Publication = {
  id: string;
  publishedAt: string;
  original: AppLocale;
  read: (locale: AppLocale)=>ReadingCopy | undefined;
};
const publications: readonly Publication[] = [gritos];

export function focusEdition(source: FocusPublic, locale: string): FocusPublic & {originalLocale?: AppLocale} {
  if(!isAppLocale(locale)) return source;
  const publication=publications.find(entry=>entry.id===source.id &&
    Date.parse(entry.publishedAt)===Date.parse(source.publishedAt));
  if(!publication || locale===publication.original) return source;
  const copy=publication.read(locale);
  if(!copy) return source;
  const result={...source,originalLocale:publication.original};
  for(const field of ["intro","body","expertise","availableFor"] as const) {
    if(source[field] && copy[field]) result[field]=copy[field];
  }
  if(source.answers && copy.answers) {
    result.answers={...source.answers};
    for(const key of Object.keys(copy.answers) as FocusQuestion[]) {
      if(source.answers[key] && copy.answers[key]) result.answers[key]=copy.answers[key];
    }
  }
  return result;
}
