import 'server-only';
import {NextResponse} from 'next/server';
import {requireAdmin} from '@/lib/auth';
import {getAdminNewsPublisher} from '@/lib/admin-news';
import {canManageOrganization} from '@/lib/organization-access';
import {db} from '@/lib/db';
import {validFormDraftKey} from '@/lib/form-draft';

/** A private recovery copy has the same current publisher boundary as the editor. */
export async function canUsePublisherDraft(userId: string, key: string) {
  if (!validFormDraftKey(key)) return false;
  const [kind, context, publisherId, entryId] = key.split(':');
  if (kind !== 'organization-entry' || !['admin', 'company'].includes(context)) return false;
  if (context === 'admin') {
    const session = await requireAdmin();
    if (session instanceof NextResponse || session.userId !== userId) return false;
    const publisher = await getAdminNewsPublisher();
    if (!publisher || publisher.id !== publisherId) return false;
  } else if (!await canManageOrganization(publisherId, userId)) return false;
  if (entryId === 'new') return true;
  const {data, error} = await db.from('organization_entries').select('organization_id,entry_type').eq('id', entryId).maybeSingle();
  if (error) throw new Error('draft_access_unavailable');
  return data?.organization_id === publisherId && data.entry_type === 'news';
}
