/** Finish setup only after the choice is confirmed, before creating a public profile.
 * Only brand-new accounts initialize their location audiences here.
 */
export async function saveHomeCrewPreference(accountId: string, visible: boolean, initial?: { location: boolean; map: boolean }) {
  const response = await fetch("/api/user-settings", {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId, show_in_home_crew: visible, ...(initial && {
      initialPrivacy: true, location_visibility: initial.location ? "public" : "hidden",
      map_visibility: initial.location && initial.map ? "public" : "hidden",
    }) }),
    signal: AbortSignal.timeout(8000),
  });
  const body = await response.json();
  if (!response.ok || body.success !== true || body.settings?.show_in_home_crew !== visible ||
      (initial && (body.settings.location_visibility !== (initial.location ? "public" : "hidden") ||
        body.settings.map_visibility !== (initial.location && initial.map ? "public" : "hidden")))) {
    throw new Error("Homepage preference not confirmed");
  }
}
