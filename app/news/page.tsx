import Link from 'next/link';
import {PenLine} from 'lucide-react';
import {publicPageMetadata} from '@/lib/public-page-metadata';
import PageHeader from "@/components/PageHeader";
import DirectoryPage from "@/components/DirectoryPage";
import { newsFacetMatchesCountry } from '@/lib/news-region';
import { newsRegion } from '@/lib/news-region-server';
import { homeNewsTopic } from '@/lib/news-topic-server';
import { approvedEntries,newsFacetRows } from "@/lib/organization-data";
import { isOrganizationEntryType, isOrganizationTopic, JOURNAL_TOPICS } from "@/lib/organization-taxonomy";
import { getLocale,getNow,getTranslations } from "next-intl/server";
import NativeNews, { NativeNewsOrganizationRail, type NativeNewsEntry } from "@/components/app/NativeNews";
import { publicMapPoint } from "@/lib/places/public-map-point";
import { organizationsCountryHref } from "@/lib/browse-country";
import NativeNewsOrganizations from "@/components/app/NativeNewsOrganizations";
import { Suspense } from "react";
import {journalClass, NewsMasthead, NewsTopicLinks} from "@/components/organizations/NewsEditorial";
import NewsDirectoryContent from "@/components/organizations/NewsDirectoryContent";
import NewsBookmarks from "@/components/organizations/NewsBookmarks";
import styles from "./NewsPage.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(){const t=await getTranslations('Organizations');return publicPageMetadata('/news',`${t('newsTitleLead')} ${t('newsTitleHighlight')}`,t('newsDescription'));}

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ type?: string; topic?: string; q?: string; page?: string; country?: string; geo?: string }> }) {
  const editorial = await getTranslations("HomeNews");

  const t = await getTranslations("Organizations");
  const discoveryT = await getTranslations("OrganizationDiscovery");
  const nav = await getTranslations("nav");
  const locale = await getLocale();
  const now = await getNow();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
  const params = await searchParams;
  const region = await newsRegion(params.country || (params.geo === 'off' ? 'all' : undefined));
  const requestedTopics = typeof params.topic === "string" ? params.topic.split(",") : [];
  const combined = requestedTopics.length > 1 && requestedTopics.every(isOrganizationTopic)
    ? [...new Set(requestedTopics)] : [];
  // A temporary combination must not overwrite the member's preferred start topic.
  const topic = await homeNewsTopic(region.cookieName, combined.length ? "all" : params.topic);
  const selectedTopics = combined.length ? combined : isOrganizationTopic(topic.selection) ? [topic.selection] : [];
  const filters = { country: region.selection, type: isOrganizationEntryType(params.type) ? params.type : undefined,
    topic: selectedTopics.join(",") || undefined, q: params.q?.trim().slice(0, 120) || "" };
  const [{ entries: filtered, hasMore, page, count }, facets] = await Promise.all([
    approvedEntries({ ...filters, country: region.country, page: Number(params.page) || 1 }), newsFacetRows(filters.q),
  ]);
  const href = (change: { type?: string; topic?: string; page?: number; country?: string; geo?: string } = {}) => {
    const values = { ...filters, ...change };
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) if (value) query.set(key, String(value));
    query.set('topic', values.topic || 'all');
    return `/news?${query}`;
  };


  const availableTopics = new Set(facets.filter(row => newsFacetMatchesCountry(row, region.country)
    && (!filters.type || filters.type === row.type)).map(row => row.topic));
  const sections = JOURNAL_TOPICS.filter(value => availableTopics.has(value) || selectedTopics.includes(value))
    .map(value => ({ value, label: t(`topic.${value}`), href: href({ topic: value, page: 1 }), active: selectedTopics.includes(value) }));

  const topicLinks = sections.map(section => {
    const next = section.active ? selectedTopics.filter(id => id !== section.value) : [...selectedTopics, section.value];
    return { ...section, href: href({ topic: next.join(",") || "all", page: 1 }) };
  });

  const nativeEntries: NativeNewsEntry[] = filtered.map(entry => {
    // Selected by approvedEntries already. Only this entry's own public place;
    // an organization's source country/seat is never a news/event location.
    const own = entry as typeof entry & { format?: string; place_city_name?: string | null };
    const organization = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
    const point = own.format === "online" ? { lat: null, lng: null } : publicMapPoint(own);
    return {
      id: entry.id, href: `/news/${organization.slug}/${entry.slug}`, title: entry.title, summary: entry.summary,
      image: entry.image_url, typeLabel: t(`entryType.${entry.entry_type}`), topicLabel: entry.topic ? t(`topic.${entry.topic}`) : "",
      organization: organization.name, city: own.place_city_name || entry.city || "",
      startsAt: entry.entry_type !== "news" ? entry.starts_at : null,
      dateLabel: entry.entry_type !== "news" && entry.starts_at ? dates.format(new Date(entry.starts_at)) : "",
      ended: entry.moderation_status === "ended" || !!(entry.ends_at && new Date(entry.ends_at).getTime() < now.getTime()),
      lat: point.lat, lng: point.lng,
    };
  });

  return <DirectoryPage area="news"><main className={`min-h-screen ${styles.paper} ${journalClass}`} data-film-journal="directory">
    <div className={styles.nativeHeader}><PageHeader withBackdrop={false} simpleTitle={nav("news")} badge={t("eyebrow")} title={t("newsTitleLead")} titleHighlight={t("newsTitleHighlight")} description={t("newsDescription")} /></div>
    <NativeNews key={region.cookieName}
      journalHeader={<NewsMasthead journal={{name:editorial('nameplate'), label:editorial('journal'), date:'', scope:region.cookieName}}
        level="h1" title={discoveryT('title')} eyebrow={discoveryT('eyebrow')} deck={editorial('deck')}/>}
      journalActions={<><NewsBookmarks scope={region.cookieName}/><Link href="/organization-dashboard" className={styles.publish}>{editorial('publishNews')}</Link></>}
      websiteHeader={<div className={`site-container ${styles.heading}`}><NewsMasthead journal={{name:editorial('nameplate'), label:editorial('journal'), date:new Intl.DateTimeFormat(locale, {weekday:'long', day:'numeric', month:'short', year:'numeric', timeZone:'Europe/Berlin'}).format(now), scope:region.cookieName}} level="h1" title={discoveryT('title')} eyebrow={discoveryT('eyebrow')} deck={editorial('deck')} subtitle={editorial('filmWorld')} titleAction={<Link href="/organization-dashboard" className={styles.publish} title={editorial('publishNews')}><PenLine size={17} aria-hidden="true"/><span>{editorial('publishNews')}</span></Link>}/><NewsTopicLinks label={t('topics')} topics={[{value:'all',label:editorial('now'),href:href({topic:'all',page:1}),active:!filters.topic}, ...topicLinks]}/></div>}
      organizationRail={<Suspense fallback={<NativeNewsOrganizationRail organizations={[]} href={organizationsCountryHref(region.country)} />}><NativeNewsOrganizations country={region.country} /></Suspense>}
      controls={{ filters, facets, count, region, topicCookieName: topic.cookieName }} entries={nativeEntries} page={page}
      previousHref={page > 1 ? href({ page: page - 1 }) : null} nextHref={hasMore ? href({ page: page + 1 }) : null}>
    <NewsDirectoryContent sections={sections} scope={region.cookieName} entries={filtered} now={now} previousHref={page > 1 ? href({page:page - 1}) : null} nextHref={hasMore ? href({page:page + 1}) : null}/>
    </NativeNews>
  </main></DirectoryPage>;
}
