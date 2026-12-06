import type { BrowsePlace } from "./browse-geography";

export const HOME_CREW_ROTATION_MS = 15 * 60 * 1000;

type Candidate = { user_id: string; place_country_code?: string | null };

/** Unknown/hidden countries are fallback candidates, never evidence of being abroad. */
export function homeCrewCountryGroup(profile: Candidate, preferred: BrowsePlace | null): 0 | 1 | 2 {
  if (!preferred?.country || profile.place_country_code === preferred.country) return 0;
  return profile.place_country_code ? 1 : 2;
}

function rotationScore(id: string, epoch: number): number {
  let value = 2166136261;
  for (const character of `${epoch}:${id}`) {
    value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  }
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}

/** Alternate the whole preferred country with other countries, then fill shortages.
 * Registration dates never influence homepage exposure.
 * Permissions/people eligibility must be checked before cards are serialized.
 * No timer changes a rail already open in the browser.
 */
export function orderHomeCrew<T extends Candidate>(profiles: readonly T[], now: number, preferred: BrowsePlace | null = null): T[] {
  const epoch = Math.floor(now / HOME_CREW_ROTATION_MS);
  const unique = new Map<string, T>();
  for (const profile of profiles) if (profile.user_id && !unique.has(profile.user_id)) unique.set(profile.user_id, profile);
  const ranked = [...unique.values()].map(profile => ({ profile, score: rotationScore(profile.user_id, epoch) }));
  ranked.sort((a, b) => a.score - b.score
    || (a.profile.user_id < b.profile.user_id ? -1 : a.profile.user_id > b.profile.user_id ? 1 : 0));
  const groups: [T[], T[], T[]] = [[], [], []];
  for (const { profile } of ranked) groups[homeCrewCountryGroup(profile, preferred)].push(profile);
  const mixed: T[] = [];
  for (let i = 0; i < Math.max(groups[0].length, groups[1].length); i++) {
    if (groups[0][i]) mixed.push(groups[0][i]);
    if (groups[1][i]) mixed.push(groups[1][i]);
  }
  return mixed.concat(groups[2]);
}
