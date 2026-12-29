import "server-only";
import {getCurrentUser} from "@/lib/auth";
import {db} from "@/lib/db";
import {profileOccupationPreview} from "@/lib/crew-occupations";
import {occupationFormFromCrew} from "@/lib/occupation-form";
import {profileAccessFor} from "@/lib/profile-privacy-server";
import {projectProfilePrivacy} from "@/lib/profile-privacy";
import {placeReadFields} from "@/lib/places/catalog";
import {placeDisplay} from "@/lib/places/core";

// Resolve the same publication as the profile link, including authors without a slug.
// Never serialize the raw profile, its contact fields or its location preferences.
export async function focusPortrait(id:string,locale:string) {
  const viewer=(await getCurrentUser())?.userId??null;
  const result=await db.rpc("focus_public_author",{p_id:id,p_viewer:viewer}).maybeSingle();
  const key=result.data && typeof result.data==="object" && "profile_key" in result.data ? result.data.profile_key : null;
  if(result.error || typeof key!=="string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(key)) return null;
  const lookup=(column:"slug"|"user_id")=>db.from("profiles")
    .select("user_id,avatar_url,focal_point,role,positions,crew,location,place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status")
    .eq(column,key).maybeSingle();
  const bySlug=await lookup("slug");
  if(bySlug.error) return null;
  const row=bySlug.data ?? (await lookup("user_id")).data;
  if(!row) return null;
  const access=(await profileAccessFor([row.user_id],viewer)).get(row.user_id);
  if(!access?.profile) return null;
  const profile=projectProfilePrivacy(row,access);
  const location=access.location && profile.location
    ? placeDisplay(placeReadFields(profile.location,profile,locale),profile.location,locale) : "";
  return {image:profile.avatar_url, focalPoint:profile.focal_point, location,
    roles:profileOccupationPreview(profile), form:occupationFormFromCrew(profile.crew)};
}
