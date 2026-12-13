import type {Metadata} from 'next';
/** Only pass content already selected by the public moderation readers. */
export function publicPageMetadata(path: string, title: string, description?: string | null): Metadata {
 const clean = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
 const name = clean(title);
 const summary = description ? clean(description).slice(0, 180) : undefined;
 const url = new URL(path, 'https://www.cinegenius.co').toString();
 return {title: name, description: summary, alternates: {canonical: url},
  openGraph: {title: name, description: summary, url}, twitter: {card: 'summary', title: name, description: summary}};
}
