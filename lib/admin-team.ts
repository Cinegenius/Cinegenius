export type TeamGrant = { user_id: string; country: string; kind: string; can_decide: boolean; active: boolean };
export type TeamScope = { id: string; country: string; service: string };
export type TeamMembership = { user_id: string; scope_id: string; active: boolean };
export type TeamIdentity = { userId: string; name: string; email: string | null; unavailable?: boolean };
export type AdminTeamPerson = TeamIdentity & { mainAdmin: boolean; grants: TeamGrant[]; services: TeamScope[] };
export type AdminTeamData = { people: AdminTeamPerson[]; scopes: TeamScope[]; identitiesUnavailable: boolean };

/** Authority comes exclusively from configured IDs and active grants, never a display role. */
export function adminTeamPeople(mainAdmins: string[], grants: TeamGrant[], memberships: TeamMembership[], scopes: TeamScope[], identities: TeamIdentity[]): AdminTeamPerson[] {
  const activeGrants = grants.filter(row => row.active);
  const activeMembers = memberships.filter(row => row.active);
  const ids = new Set([...mainAdmins, ...activeGrants.map(row => row.user_id), ...activeMembers.map(row => row.user_id)]);
  const names = new Map(identities.map(row => [row.userId, row]));
  return [...ids].map(userId => ({ ...(names.get(userId) ?? { userId, name: '', email: null }), mainAdmin: mainAdmins.includes(userId),
    grants: activeGrants.filter(row => row.user_id === userId),
    services: scopes.filter(scope => activeMembers.some(row => row.user_id === userId && row.scope_id === scope.id)),
  })).sort((a, b) => Number(b.mainAdmin) - Number(a.mainAdmin) || (a.name || a.email || a.userId).localeCompare(b.name || b.email || b.userId));
}
