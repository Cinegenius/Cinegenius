import {approvedOrganizations, approvedEntries} from '@/lib/organization-data';
import {browseApps} from '@/lib/app-catalog-server';
import {parseSchool} from '@/lib/schools';
import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const BASE = "https://www.cinegenius.co";

const typeToPath: Record<string, string> = {
  location: "locations",
  creator: "creators",
  job: "jobs",
  prop: "props",
  vehicle: "vehicles",
  animal: "tiere",
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {


  const staticPages: MetadataRoute.Sitemap = [
    ...["schools", "organizations", "apps", "news"].map(path => ({url: `${BASE}/${path}`})),
    { url: BASE,                                   changeFrequency: "daily",   priority: 1.0 },
    { url: `${BASE}/locations`,                    changeFrequency: "daily",   priority: 0.9 },
    { url: `${BASE}/creators`,                     changeFrequency: "daily",   priority: 0.9 },
    { url: `${BASE}/jobs`,                         changeFrequency: "daily",   priority: 0.9 },
    { url: `${BASE}/props`,                        changeFrequency: "weekly",  priority: 0.8 },
    { url: `${BASE}/vehicles`,                     changeFrequency: "weekly",  priority: 0.8 },
    { url: `${BASE}/tiere`,                        changeFrequency: "weekly",  priority: 0.8 },
    { url: `${BASE}/companies`,                    changeFrequency: "weekly",  priority: 0.8 },
    { url: `${BASE}/projects`,                     changeFrequency: "daily",   priority: 0.8 },
    { url: `${BASE}/projects/film`,                changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/foto`,                changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/musikvideo`,          changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/dokumentation`,       changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/social-media`,        changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/event`,               changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/corporate`,           changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/projects/werbung`,             changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/bts`,                          changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/photo`,                        changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/social-media`,                 changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE}/pricing`,                      changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/about`,                        changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/trust`,                        changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/help`,                         changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/agb`,                          changeFrequency: "yearly",  priority: 0.3 },
    { url: `${BASE}/datenschutz`,                  changeFrequency: "yearly",  priority: 0.3 },
    { url: `${BASE}/impressum`,                    changeFrequency: "yearly",  priority: 0.3 },
    { url: `${BASE}/ki-transparenz`,               changeFrequency: "monthly", priority: 0.3 },
    { url: `${BASE}/bildrechte`,                   changeFrequency: "monthly", priority: 0.3 },
  ];

  const discovered: MetadataRoute.Sitemap = [];
  for (const org of await approvedOrganizations()) {
    const school = parseSchool(org.school_details);
    if (org.school_details && !school) continue;
    const area = school ? 'schools' : 'organizations';
    discovered.push({url: `${BASE}/${area}/${encodeURIComponent(org.slug)}`, lastModified: org.updated_at ?? undefined});
  }
  for (let page = 0; page <= 1000; page++) {
    const {rows, total} = await browseApps({page});
    for (const app of rows) discovered.push({url: `${BASE}/apps/${app.id}`, lastModified: app.updated_at});
    if (!rows.length || (page + 1) * 24 >= total) break;
  }
  for (let page = 1; page <= 10000; page++) {
    const result = await approvedEntries({page, original: true});
    for (const entry of result.entries) {
      const org = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
      if (org) discovered.push({url: `${BASE}/news/${encodeURIComponent(org.slug)}/${encodeURIComponent(entry.slug)}`});
    }
    if (!result.hasMore) break;
  }
  let dynamicListings: MetadataRoute.Sitemap = [];

  try {
    const [
      { data: listings },
      { data: companies },
      { data: projects },
    ] = await Promise.all([
      db.from("privacy_visible_listings")
        .select("id, type, created_at")
        .eq("published", true),

      db.from("companies")
        .select("slug, updated_at")
        .eq("published", true),

      db.from("projects")
        // `projects` contains public records only. Private working copies live
        // in `project_drafts` and are never included in the sitemap.
        .select("id, updated_at"),
    ]);

    dynamicListings = (listings ?? [])
      .filter((l: { id: string; type: string; created_at: string }) => typeToPath[l.type])
      .map((l: { id: string; type: string; created_at: string }) => ({
        url: `${BASE}/${typeToPath[l.type]}/${l.id}`,
        lastModified: l.created_at ?? undefined,
        changeFrequency: (l.type === "job" ? "daily" : "weekly") as "daily" | "weekly",
        priority: l.type === "job" ? 0.7 : 0.8,
      }));

    // Profile pages inherit noindex; unclaimed person pages require sign-in.
    // Neither belongs in the public search sitemap.
    const companyPages: MetadataRoute.Sitemap = (companies ?? []).map(
      (c: { slug: string; updated_at: string }) => ({
        url: `${BASE}/companies/${c.slug}`,
        lastModified: c.updated_at ?? undefined,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })
    );

    const projectPages: MetadataRoute.Sitemap = (projects ?? []).map(
      (p: { id: string; updated_at: string }) => ({
        url: `${BASE}/projects/${p.id}`,
        lastModified: p.updated_at ?? undefined,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })
    );

    return [
      ...staticPages,
      ...discovered,
      ...dynamicListings,
      ...companyPages,
      ...projectPages,
    ];
  } catch {
    // DB not available at build time — return static pages only
  }

  return [...staticPages,
      ...discovered, ...dynamicListings];
}
