import { browseCountryChoice } from "./browse-country";
import { isOrganizationTopic, type OrganizationTopic } from "./organization-taxonomy";
import { UNASSIGNED_COUNTRY } from "./places/core";

export type OrganizationDirectoryFilters = { country: string; city: string; q: string; page: number; automatic?: boolean; topic?: OrganizationTopic | ""; topics?: OrganizationTopic[]; sort?: "name" | "newest" };

// Keep the existing single-topic field for old links and native pickers.
export function organizationTopics(filters: OrganizationDirectoryFilters): OrganizationTopic[] {
  if (!filters.topic) return [];
  return filters.topics?.[0] === filters.topic ? filters.topics : [filters.topic];
}

export function organizationDirectoryHref(filters: OrganizationDirectoryFilters) {
  const query = new URLSearchParams();
  // An absent country retains the current request's regional priority. An
  // explicit All countries choice must stay global on every following page.
  if (filters.country || !filters.automatic) query.set("country", filters.country || "all");
  if (filters.city) query.set("city", filters.city);
  if (filters.q) query.set("q", filters.q);
  for (const topic of organizationTopics(filters)) query.append("topic", topic);
  if (filters.sort) query.set("sort", filters.sort);
  if (filters.page > 1) query.set("page", String(filters.page));
  return `/organizations${query.size ? `?${query}` : ""}`;
}

/** An unverified city label is qualified by its actual saved country, not geocoded. */
export function organizationCityFilter(value: string): { id: string } | { text: string; country: string } | null {
  if (!value) return null;
  if (value.startsWith("id:") && value.length > 3) return { id: value.slice(3) };
  const match = /^text:([^:]+):(.+)$/.exec(value);
  if (!match || !browseCountryChoice(match[1])) throw new Error("organization_city_invalid");
  return { text: match[2], country: browseCountryChoice(match[1]) || UNASSIGNED_COUNTRY };
}

/** Public URL input is normalized once, before querying or rendering a choice. */
export function parseOrganizationDirectoryFilters(params: Record<string, string | string[] | undefined>): OrganizationDirectoryFilters {
  const value = (key: string, max: number) => typeof params[key] === "string" ? params[key].replace(/[\u0000-\u001f]/g, "").trim().slice(0, max) : "";
  const country = browseCountryChoice(params.country) ?? "";
  const rawCity = value("city", 220);
  let city = "";
  try { if (organizationCityFilter(rawCity)) city = rawCity; } catch { /* Invalid legacy URL: retain the other filters. */ }
  const page = Math.min(10000, Math.max(1, Math.floor(Number(value("page", 10)) || 1)));
  const topics = [...new Set((Array.isArray(params.topic) ? params.topic : [params.topic]).filter(isOrganizationTopic))];
  return { country, city, q: value("q", 120), page, topic: topics[0] ?? "", ...(topics.length > 1 ? {topics} : {}), sort: params.sort === "newest" ? "newest" : "name", automatic: false };
}
