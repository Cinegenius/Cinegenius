import { NextResponse } from 'next/server';
import { clerkClient } from '@clerk/nextjs/server';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { rateLimit } from '@/lib/rateLimit';
import { adminTeamPeople, type TeamGrant, type TeamIdentity, type TeamMembership, type TeamScope } from '@/lib/admin-team';

const headers = { 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store' };
export async function GET() {
  const actor = await requireAdmin();
  if (actor instanceof NextResponse) { actor.headers.set('Cache-Control', headers['Cache-Control']); return actor; }
  const t = await getTranslations('ManagedServices');
  if (!(await rateLimit(`admin-team:${actor.userId}`, 30, 60)).allowed) return NextResponse.json({ error: t('rateLimit') }, { status: 429, headers });
  try {
    // Stable ordering and explicit paging: do not silently truncate the rights overview.
    async function rows<T>(table: string, columns: string, order: string[]): Promise<T[]> {
      const all: T[] = [];
      for (let offset = 0; offset < 100000; offset += 500) {
        let query = db.from(table).select(columns);
        for (const column of order) query = query.order(column);
        const { data, error } = await query.range(offset, offset + 499);
        if (error) throw new Error('Team inventory unavailable');
        all.push(...(data ?? []) as unknown as T[]);
        if ((data?.length ?? 0) < 500) return all;
      }
      throw new Error('Team inventory exceeds limit');
    }
    const [grants, members, scopes, profiles] = await Promise.all([
      rows<TeamGrant>('service_review_grants', 'user_id,country,kind,can_decide,active', ['user_id', 'country', 'kind']),
      rows<TeamMembership>('service_members', 'user_id,scope_id,active', ['user_id', 'scope_id']),
      rows<TeamScope>('service_scopes', 'id,country,service', ['id']),
      rows<{ user_id: string; display_name: string }>('service_profiles', 'user_id,display_name', ['user_id']),
    ]);
    const mainAdmins = [...new Set((process.env.ADMIN_USER_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean))];
    const people = adminTeamPeople(mainAdmins, grants, members, scopes, profiles.map(p => ({ userId: p.user_id, name: p.display_name, email: null })));
    const identities: TeamIdentity[] = []; let identitiesUnavailable = false;
    // A staff member need not have filled in a separate internal team profile.
    for (let offset = 0; offset < people.length; offset += 100) {
      const ids = people.slice(offset, offset + 100).map(p => p.userId);
      const { data, error } = await db.from('profiles').select('user_id,display_name').in('user_id', ids);
      if (error) { identitiesUnavailable = true; continue; }
      for (const profile of data ?? []) if (profile.display_name) identities.push({ userId: profile.user_id, name: profile.display_name, email: null });
    }
    try {
      const client = await clerkClient();
      for (let offset = 0; offset < people.length; offset += 100) {
        const ids = people.slice(offset, offset + 100).map(p => p.userId);
        const { data } = await client.users.getUserList({ userId: ids, limit: 100 });
        for (const user of data) identities.push({ userId: user.id, name: [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || identities.find(p => p.userId === user.id)?.name || profiles.find(p => p.user_id === user.id)?.display_name || '',
          email: user.emailAddresses.find(e => e.id === user.primaryEmailAddressId && e.verification?.status === 'verified')?.emailAddress ?? null, unavailable: user.banned || user.locked });
        for (const id of ids.filter(id => !data.some(u => u.id === id))) identities.push({ userId: id, name: identities.find(p => p.userId === id)?.name || profiles.find(p => p.user_id === id)?.display_name || '', email: null, unavailable: true });
      }
    } catch { identitiesUnavailable = true; }
    return NextResponse.json({ people: adminTeamPeople(mainAdmins, grants, members, scopes, [...people, ...identities]), scopes, identitiesUnavailable }, { headers });
  } catch { return NextResponse.json({ error: t('unavailable') }, { status: 503, headers }); }
}
