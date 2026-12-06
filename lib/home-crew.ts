import "server-only";
import { db } from "@/lib/db";
import { collectFacetRows } from "@/lib/browse-facets";
import { homeCrewCountryGroup, orderHomeCrew } from "@/lib/home-crew-selection";
import { profileAccessFor } from "@/lib/profile-privacy-server";
import { projectProfilePrivacy } from "@/lib/profile-privacy";
import { isPeopleDirectoryProfile } from "@/lib/profile-provider-filters";
import type { OccupationProfile } from "@/lib/crew-occupations";
import type { BrowsePlace } from "@/lib/browse-geography";

export type HomeCrewProfile = {
  user_id: string;
  slug: string | null;
  display_name: string | null;
  tagline: string | null;
  avatar_url: string | null;
  location: string | null;
  verified: boolean | null;
  role: string | null;
  positions: string[] | null;
  crew?: OccupationProfile["crew"];
  profile_type: string | null;
  profile_types: string[] | null;
};
const CARD_FIELDS = "user_id,slug,display_name,tagline,avatar_url,location,verified,role,positions,crew,profile_type,profile_types";
const COUNTRY_CARD_FIELDS = "user_id,slug,display_name,tagline,avatar_url,location,verified,role,positions,crew,profile_type,profile_types,place_country_code";
const INDEX_FIELDS = "user_id,place_country_code,display_name,role,positions,profile_type,profile_types";
const CARD_BATCH = 32;
const CARD_LIMIT = 10;
type RankedCard = HomeCrewProfile & { place_country_code?: string | null };
type IndexRow = Pick<HomeCrewProfile, "user_id"> & Partial<Pick<RankedCard, "place_country_code" | "display_name" | "role" | "positions" | "profile_type" | "profile_types">>;

export async function homeCrewProfiles(now: number, preferred: BrowsePlace | null = null): Promise<{ data: HomeCrewProfile[]; error: null }> {
  const signal = AbortSignal.timeout(8000);
  // Read a thin index across the pool. A newest-300 cap would
  // permanently exclude older members even when the visible selection rotates.
  const pool = await collectFacetRows<IndexRow>((from, to) => {
    const table = db.from("profiles");
    const query = preferred
      ? table.select(INDEX_FIELDS)
      : table.select("user_id");
    return query.not("display_name", "is", null).neq("display_name", "")
      .order("user_id").range(from, to).abortSignal(signal);
  }, 500);
  const visiblePool: typeof pool = [];
  if (preferred) {
    // Hidden locations may not influence rank. Project permissions before sorting
    // this thin index, then recheck the selected cards immediately before output.
    for (let from = 0; from < pool.length; from += 200) {
      const batch = pool.slice(from, from + 200);
      const ids = batch.map(row => row.user_id);
      const [access, preferences] = await Promise.all([
        profileAccessFor(ids, null, { signal, throwOnError: true }),
        db.from("user_settings").select("user_id,show_in_home_crew").in("user_id", ids).abortSignal(signal),
      ]);
      if (preferences.error) throw new Error("Homepage crew preferences unavailable", { cause: preferences.error });
      const excluded = new Set((preferences.data ?? []).filter(row => row.show_in_home_crew !== true).map(row => row.user_id));
      for (const row of batch) {
        const permission = access.get(row.user_id);
        if (!permission?.profile || excluded.has(row.user_id)) continue;
        const projected = projectProfilePrivacy(row, permission);
        // Exclude opted-out/non-person pools before chasing country quotas. No
        // photos or full card content are fetched for these index candidates.
        if (projected.display_name?.trim() && isPeopleDirectoryProfile(projected)) visiblePool.push(projected);
      }
    }
  }
  const candidates = orderHomeCrew(preferred ? visiblePool : pool, now, preferred);
  const selected: RankedCard[] = [];
  const remaining = [0, 0, 0], accepted = [0, 0, 0];
  for (const row of candidates) remaining[homeCrewCountryGroup(row, preferred)]++;
  const enough = () => {
    if (selected.length < CARD_LIMIT) return false;
    if (!preferred?.country) return true;
    // Continue past opt-outs until both halves are actually eligible. Once one
    // country set is exhausted, the other set fills its missing positions.
    const home = Math.min(CARD_LIMIT, accepted[0] + remaining[0]);
    const away = Math.min(CARD_LIMIT, accepted[1] + remaining[1]);
    return accepted[0] >= Math.min(CARD_LIMIT - Math.min(CARD_LIMIT / 2, away), home)
      && accepted[1] >= Math.min(CARD_LIMIT - Math.min(CARD_LIMIT / 2, home), away);
  };
  for (let from = 0; from < candidates.length && !enough(); from += CARD_BATCH) {
    const batch = candidates.slice(from, from + CARD_BATCH);
    for (const row of batch) remaining[homeCrewCountryGroup(row, preferred)]--;
    const ids = batch.filter(row => accepted[homeCrewCountryGroup(row, preferred)] < CARD_LIMIT).map(row => row.user_id);
    if (!ids.length) continue;
    const table = db.from("profiles");
    const query = preferred ? table.select(COUNTRY_CARD_FIELDS) : table.select(CARD_FIELDS);
    const result = await query.in("user_id", ids)
      .not("display_name", "is", null).neq("display_name", "").abortSignal(signal);
    if (result.error) throw new Error("Homepage people unavailable", { cause: result.error });
    const rows = (result.data ?? []) as RankedCard[];
    const [privacy, preferences] = await Promise.all([
      profileAccessFor(rows.map(row => row.user_id), null, { signal, throwOnError: true }),
      db.from("user_settings").select("user_id,show_in_home_crew").in("user_id", ids).abortSignal(signal),
    ]);
    if (preferences.error) throw new Error("Homepage crew preferences unavailable", { cause: preferences.error });
    // No settings row is the existing default. Unknown saved values fail closed.
    const excluded = new Set((preferences.data ?? []).filter(row => row.show_in_home_crew !== true).map(row => row.user_id));
    const byId = new Map(rows.map(row => [row.user_id, row]));
    for (const id of ids) {
      const row = byId.get(id), access = privacy.get(id);
      if (!row || !row.display_name?.trim() || !access?.profile || excluded.has(id)) continue;
      const projected = projectProfilePrivacy(row, access);
      if (!isPeopleDirectoryProfile(projected)) continue;
      const group = homeCrewCountryGroup(projected, preferred);
      if (accepted[group] >= CARD_LIMIT) continue;
      selected.push(projected);
      accepted[group]++;
    }
  }
  // Reapply the alternating order after fresh privacy/eligibility checks so a
  // removed card never makes two domestic cards take the international slots.
  const data = orderHomeCrew(selected, now, preferred).slice(0, CARD_LIMIT).map(row => {
    const card = { ...row };
    delete card.place_country_code;
    return card;
  });
  return { data, error: null };
}
