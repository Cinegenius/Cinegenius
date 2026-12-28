import { matchesBrowsePlace, type BrowseRadius } from "./browse-radius";
import { matchesCrewLanguage, normalizeCrewLanguages } from "./crew-languages";
import { filterCrewOccupations } from "./crew-occupations";
import { departments } from "./departments";
import { placeSearchMatches } from "./places/core";
import { occupationById, occupationCatalogue } from "./primary-occupation";
import { CREW_PROVIDER_FILTER, filterProviderProfiles, LOCATION_PROVIDER_FILTER, MARKETPLACE_PROVIDER_FILTER } from "./profile-provider-filters";

type CrewRow = Parameters<typeof filterProviderProfiles>[0][number] & {
  occupationIds?: string[];
  careerDepartments?: string[];
  careerStage?: string;
  location: string;
  languages?: string[];
  available: boolean;
  isVendor?: boolean;
  hair_color?: string;
  eye_color?: string;
  body_type?: string;
  travel?: string;
  playing_age_min?: number | null;
  playing_age_max?: number | null;
};

type Filters = {
  departments: readonly string[];
  roles: ReadonlySet<string>;
  provider: string | null;
  place: { country: string; region: string; city: string };
  radius: BrowseRadius | null;
  cityText: string;
  language: string;
  profileType: string;
  hair: string;
  eyes: string;
  body: string;
  travel: string;
  ageMin: string;
  ageMax: string;
  available: boolean;
  vendor: boolean;
};

function options(values: (string | null | undefined)[], selected: string) {
  return [...new Set([...values, selected].filter((value): value is string => !!value))];
}

/** The entire viewer-visible directory after text search, before sorting, map clipping or pagination.
 * An option must match every other active filter. Its own field stays open to alternatives. */
export function crewDirectoryFacets<T extends CrewRow>(rows: readonly T[], filters: Filters) {
  const constraints = new Map<keyof Filters, Set<T>>();
  function constrain(field: keyof Filters, predicate: (row: T) => boolean) {
    constraints.set(field, new Set(rows.filter(predicate)));
  }

  if (filters.provider) constraints.set("departments", new Set(filterProviderProfiles(rows, filters.provider)));
  else if (filters.departments.length) constraints.set("departments", new Set(filterCrewOccupations(rows, filters.departments)));
  if (filters.roles.size) constraints.set("roles", new Set(filterCrewOccupations(rows, null, [...filters.roles])));
  if (filters.available) constrain("available", row => row.available);
  if (filters.vendor) constrain("vendor", row => row.isVendor === true);
  if (filters.radius || filters.place.city || filters.place.region || filters.place.country || filters.cityText) {
    constrain("place", row => matchesBrowsePlace(row, filters.place, filters.radius) &&
      (!!filters.radius || !filters.cityText || placeSearchMatches(row, filters.cityText) || row.location.toLowerCase().includes(filters.cityText.toLowerCase())));
  }
  if (filters.language) constrain("language", row => matchesCrewLanguage(row.languages, filters.language));
  if (filters.profileType) constrain("profileType", row => row.profile_type === filters.profileType || !!row.profile_types?.includes(filters.profileType));
  if (filters.hair) constrain("hair", row => row.hair_color === filters.hair);
  if (filters.eyes) constrain("eyes", row => row.eye_color === filters.eyes);
  if (filters.body) constrain("body", row => row.body_type === filters.body);
  if (filters.travel) constrain("travel", row => row.travel === filters.travel);
  if (filters.ageMin) constrain("ageMin", row => row.playing_age_max == null || row.playing_age_max >= Number(filters.ageMin));
  if (filters.ageMax) constrain("ageMax", row => row.playing_age_min == null || row.playing_age_min <= Number(filters.ageMax));

  // Evaluate expensive checks (especially radius, public secondary places and languages) only once per row.
  function matchingExcept(...fields: (keyof Filters)[]) {
    const required = Array.from(constraints, ([key, matches]) => fields.includes(key) ? null : matches);
    return rows.filter(row => required.every(matches => !matches || matches.has(row)));
  }
  const matching = matchingExcept();
  const without = (field: keyof Filters) => constraints.has(field) ? matchingExcept(field) : matching;
  const departmentRows = without("departments");
  const roleIds = new Set(without("roles").flatMap(row => (row.occupationIds ?? []).map(id => occupationById(id)?.roleId)));
  // Switching provider clears both department and role in the form.
  const providerRows = filters.roles.size ? matchingExcept("departments", "roles") : departmentRows;
  const hasProvider = (value: string) => filters.provider === value || filterProviderProfiles(providerRows, value).length > 0;
  return {
    matching,
    places: without("place"),
    departments: departments.filter(dept => filters.departments.includes(dept.id) || filterCrewOccupations(departmentRows, dept.id).length > 0),
    occupations: occupationCatalogue.filter(role => filters.roles.has(role.roleId) ||
      (roleIds.has(role.roleId) && (!filters.departments.length || filters.departments.includes(role.departmentId)))),
    crew: hasProvider(CREW_PROVIDER_FILTER),
    locations: hasProvider(LOCATION_PROVIDER_FILTER),
    marketplace: hasProvider(MARKETPLACE_PROVIDER_FILTER),
    languages: options(without("language").flatMap(row => normalizeCrewLanguages(row.languages)), filters.language),
    profileTypes: options(without("profileType").flatMap(row => [row.profile_type, ...(row.profile_types ?? [])]), filters.profileType),
    hair: options(without("hair").map(row => row.hair_color), filters.hair),
    eyes: options(without("eyes").map(row => row.eye_color), filters.eyes),
    body: options(without("body").map(row => row.body_type), filters.body),
    travel: options(without("travel").map(row => row.travel), filters.travel),
    age: !!(filters.ageMin || filters.ageMax) || matching.some(row => row.playing_age_min != null || row.playing_age_max != null),
    available: filters.available || matching.some(row => row.available),
    vendor: filters.vendor || matching.some(row => row.isVendor),
  };
}
