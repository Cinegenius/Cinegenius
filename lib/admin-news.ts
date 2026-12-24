import { parseNewsEditions } from '@/lib/news-editions';
import 'server-only';
import { db } from '@/lib/db';
import { canManageOrganization } from '@/lib/organization-access';
import { validateOrganizationMediaReference, validateNewsGallery } from '@/lib/organization-media';
import { browseOrganizationEntries, parseEntryFilters, type EntrySummary } from '@/lib/organization-entry-browser';
import { scanOrganizationRows } from '@/lib/organization-entry-browser-server';
import { isOrganizationFormat, isOrganizationTopic, organizationSlug, safeExternalUrl } from '@/lib/organization-taxonomy';
import { cityWriteFields } from '@/lib/places/catalog';

// The existing operator-controlled publisher binding in scripts/editorial/publisher.py.
// Names, slugs, request parameters and machine publication grants do not confer this identity.
export const ADMIN_NEWS_PUBLISHER_ID = '1ee54b7e-58d8-4b7a-bc8d-598059034fdf';
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const INDEX_COLUMNS = 'id,organization_id,slug,title,topic,entry_type,moderation_status,image_url,place_country_code,external_url,created_at,updated_at';
const RESULT_COLUMNS = 'id,slug,moderation_status,updated_at';
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export class AdminNewsError extends Error {
  constructor(public readonly code: string, public readonly status: number) { super(code); }
}

/** Callers must requireAdmin (including password unlock) before using this lookup. */
export async function getAdminNewsPublisher() {
  const { data, error } = await db.from('organizations').select('*').eq('id', ADMIN_NEWS_PUBLISHER_ID).maybeSingle();
  if (error || !data || data.id !== ADMIN_NEWS_PUBLISHER_ID) throw new AdminNewsError('publisher', 503);
  return data;
}

export async function readAdminNews(params: URLSearchParams, actor: string) {
  const publisher = await getAdminNewsPublisher();
  const organization = { id: publisher.id, name: publisher.name, slug: publisher.slug, moderation_status: publisher.moderation_status };
  if (params.has('id')) {
    const id = params.get('id') ?? '';
    if (!UUID.test(id)) throw new AdminNewsError('not_found', 404);
    const { data, error } = await db.from('organization_entries').select('*')
      .eq('id', id).eq('organization_id', publisher.id).eq('entry_type', 'news').maybeSingle();
    if (error) throw new AdminNewsError('load', 503);
    if (!data) throw new AdminNewsError('not_found', 404);
    return { entry: { ...data, organization }, canUploadMedia: await canUploadNewsMedia(actor, data.author_user_id) };
  }
  if (params.get('summary') === '1') return { workspace: { organizations: [publisher], entries: [] } };
  const entries = await scanOrganizationRows<EntrySummary>(after => {
    let query = db.from('organization_entries').select(INDEX_COLUMNS)
      .eq('organization_id', publisher.id).eq('entry_type', 'news').order('id').limit(500);
    if (after) query = query.gt('id', after);
    return query.then(result => ({ data: result.data as unknown as EntrySummary[] | null, error: result.error }));
  });
  return browseOrganizationEntries(entries, [organization], parseEntryFilters(params));
}

function documentBody(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AdminNewsError('required', 400);
  return value as Record<string, unknown>;
}

function newsFields(body: Record<string, unknown>) {
  const title = clean(body.title, 180);
  if (body.entryType !== 'news' || title.length < 2 || !isOrganizationFormat(body.format) || !isOrganizationTopic(body.topic)) {
    throw new AdminNewsError('required', 400);
  }
  const versions = body.languageEditions === undefined ? undefined : parseNewsEditions(body.languageEditions);
  if (versions === null) throw new AdminNewsError('required', 400);
  const externalUrl = safeExternalUrl(body.externalUrl);
  if (body.externalUrl && !externalUrl) throw new AdminNewsError('url', 400);
  return {
    ...(versions !== undefined && { language_editions: versions }),
    entry_type: 'news', title, summary: clean(body.summary, 500), description: clean(body.description, 12000),
    topic: body.topic, format: body.format, venue: '', starts_at: null, ends_at: null,
    registration_url: null, external_url: externalUrl,
  };
}

async function uniqueNewsSlug(title: string) {
  const base = organizationSlug(title) || 'beitrag';
  for (let index = 0; index < 100; index++) {
    const slug = index ? `${base}-${index + 1}` : base;
    const { data, error } = await db.from('organization_entries').select('id')
      .eq('organization_id', ADMIN_NEWS_PUBLISHER_ID).eq('slug', slug).maybeSingle();
    if (error) throw new AdminNewsError('save', 503);
    if (!data) return slug;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

async function canUploadNewsMedia(actor: string, originalAuthor: string) {
  return originalAuthor === actor || await canManageOrganization(ADMIN_NEWS_PUBLISHER_ID, actor);
}

async function newsMedia(body: Record<string, unknown>, actor: string, id: string, existing?: { author_user_id: string; image_gallery: unknown }) {
  const image = await validateOrganizationMediaReference(body.imageUrl, actor, 'organization_entry', id);
  if (image.error) throw new AdminNewsError('media', 400);
  // Include retained gallery references in the cover+gallery limit and permission checks.
  const gallery = await validateNewsGallery(body.imageGallery === undefined ? existing?.image_gallery : body.imageGallery, actor, id, image.url ?? null);
  if (gallery.error) throw new AdminNewsError('media', 400);
  const urls = [...new Set([image.url, ...(gallery.gallery ?? []).map(item => item.url)].filter((url): url is string => !!url))];
  if (existing && urls.length && !await canUploadNewsMedia(actor, existing.author_user_id)) {
    // Existing SQL only binds new uploads for the original author or org editors.
    // Do not silently store an unbound cover or work around the gallery guard.
    const { data, error } = await db.from('media_assets').select('reference_url,source_type,source_id').in('reference_url', urls);
    if (error || !data || data.length !== urls.length || data.some(asset => asset.source_type !== 'organization_entry' || asset.source_id !== id)) {
      throw new AdminNewsError('media', 400);
    }
  }
  return { image_url: image.url, ...(body.imageGallery !== undefined ? { image_gallery: gallery.gallery } : {}) };
}

export async function createAdminNews(actor: string, value: unknown) {
  const publisher = await getAdminNewsPublisher();
  const body = documentBody(value);
  if (body.organizationId !== publisher.id) throw new AdminNewsError('forbidden', 403);
  const fields = newsFields(body);
  const id = crypto.randomUUID(), now = new Date().toISOString();
  const media = await newsMedia(body, actor, id);
  const { data, error } = await db.from('organization_entries').insert({
    ...fields, ...media, ...cityWriteFields(clean(body.city, 320), body.selected_place_city_id),
    id, organization_id: publisher.id, author_user_id: actor, last_actor_user_id: actor,
    slug: await uniqueNewsSlug(fields.title), moderation_status: body.submit === true ? 'submitted' : 'draft',
    submitted_at: body.submit === true ? now : null, updated_at: now,
  }).select(RESULT_COLUMNS).single();
  if (error || !data) throw new AdminNewsError('save', 503);
  return { entry: data };
}

export async function updateAdminNews(actor: string, value: unknown) {
  const publisher = await getAdminNewsPublisher();
  const body = documentBody(value);
  if (body.organizationId !== undefined && body.organizationId !== publisher.id) throw new AdminNewsError('forbidden', 403);
  if (typeof body.id !== 'string' || !UUID.test(body.id)) throw new AdminNewsError('not_found', 404);
  const { data: existing, error: readError } = await db.from('organization_entries')
    .select('author_user_id,moderation_status,updated_at,city,place_country_code,place_city_id,image_gallery')
    .eq('id', body.id).eq('organization_id', publisher.id).eq('entry_type', 'news').maybeSingle();
  if (readError) throw new AdminNewsError('load', 503);
  if (!existing) throw new AdminNewsError('not_found', 404);
  if (typeof body.expectedUpdatedAt !== 'string' || body.expectedUpdatedAt !== existing.updated_at) throw new AdminNewsError('conflict', 409);
  const fields = newsFields(body);
  const media = await newsMedia(body, actor, body.id, { author_user_id: existing.author_user_id, image_gallery: existing.image_gallery });
  // Match the normal editor: saving does not lift a moderation hold; explicit
  // resubmission and edits to published news require the ordinary moderation path.
  const nextStatus = body.submit === true || ['approved', 'ended'].includes(existing.moderation_status) ? 'submitted' : existing.moderation_status;
  const keepCountryOnly = !!existing.place_country_code && !existing.city && !existing.place_city_id
    && !clean(body.city, 320) && !body.selected_place_city_id;
  const now = new Date().toISOString();
  const { data, error } = await db.from('organization_entries').update({
    ...fields, ...media, ...(keepCountryOnly ? {} : cityWriteFields(clean(body.city, 320), body.selected_place_city_id)),
    moderation_status: nextStatus, last_actor_user_id: actor, updated_at: now,
    ...(nextStatus === 'submitted' ? { submitted_at: now, moderation_reason: '' } : {}),
  }).eq('id', body.id).eq('organization_id', publisher.id).eq('entry_type', 'news').eq('updated_at', existing.updated_at)
    .select(RESULT_COLUMNS).maybeSingle();
  if (error) throw new AdminNewsError('save', 503);
  if (!data) throw new AdminNewsError('conflict', 409);
  return { entry: data };
}
