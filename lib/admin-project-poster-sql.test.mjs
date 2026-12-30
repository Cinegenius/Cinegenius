import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// No application database, storage service, or credentials. Exercise the actual
// publication function, binding trigger, rights predicate and guest reader.
const sql = name => readFileSync(new URL('../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8');
const migration = sql('20261230221500_admin_project_poster');
const routine = (file, name) => {
  const text = sql(file);
  const start = text.search(new RegExp('create (or replace )?function public[.]' + name + '[(]', 'i'));
  const end = text.indexOf('$$;', start);
  assert.ok(start >= 0 && end > start, name);
  return text.slice(start, end + 3);
};
const db = new PGlite();
const first = async (query, params = []) => (await db.query(query, params)).rows[0];
const url = '/api/media/admin/' + 'a'.repeat(32) + '.webp';
const another = url.replace('a'.repeat(32), 'b'.repeat(32));
const grant = { version: 1, basis: 'permission', holder: 'Test studio', source: 'Test agreement', confirmed_at: '2026-01-01', urls: [url] };
const definition = () => first("SELECT oid,proowner,proacl::text,prosecdef,proconfig,prosrc FROM pg_proc WHERE proname='publish_project_draft'");
let original;
before(async () => {
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await db.exec(sql('projects') + sql('project_drafts'));
  await db.exec(`
    ALTER TABLE projects ADD COLUMN place_country_code text, ADD COLUMN place_region_id text, ADD COLUMN place_city_id text,
      ADD COLUMN place_city_name text, ADD COLUMN place_region_name text, ADD COLUMN place_status text, ADD COLUMN place_original text,
      ADD COLUMN series_parent_id uuid, ADD COLUMN episode_number int, ADD COLUMN season_number int, ADD COLUMN episode_title text;
    ALTER TABLE project_drafts ADD COLUMN review_status text DEFAULT 'draft', ADD COLUMN review_media_rights jsonb;
    CREATE TABLE admin_audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_user_id text, action text, entity_type text, entity_id text, outcome text);
    CREATE TABLE user_settings(user_id text PRIMARY KEY, ghost_mode boolean);
    CREATE TABLE blocks(blocker_id text,blocked_id text);
    CREATE FUNCTION media_company_editor(text,text) RETURNS boolean LANGUAGE sql AS 'SELECT false';
    CREATE FUNCTION media_organization_editor(text,text) RETURNS boolean LANGUAGE sql AS 'SELECT false';
  `);
  const media = sql('20261027180000_protected_media');
  await db.exec(media.slice(media.indexOf('create table if not exists public.media_assets'), media.indexOf('-- Only image-bearing fields')));
  await db.exec('ALTER TABLE media_assets ADD COLUMN legacy_reference text;');
  const bind = '20261103170000_organizations_and_news';
  await db.exec(routine(bind, 'source_image_urls') + routine(bind, 'bind_media_source'));
  for (const table of ['projects', 'project_drafts']) {
    await db.exec('CREATE TRIGGER bind_private_media AFTER INSERT OR UPDATE ON ' + table + ' FOR EACH ROW EXECUTE FUNCTION bind_media_source()');
  }
  await db.exec(routine('20261129215009_admin_project_management', 'project_media_has_rights'));
  await db.exec(routine('20261118205822_member_profile_visibility', 'readable_media_asset'));
  await db.exec(routine('20261210124040_project_episode_number', 'project_episode_number'));
  await db.exec(routine('20261219143000_project_planning_phases', 'publish_project_draft'));
  await db.exec(sql('20261129230116_project_series_entries').split('\n')
    .filter(line => /^(REVOKE|GRANT).*public\.publish_project_draft\(/.test(line)).join('\n'));
  original = await definition();
  await db.exec('BEGIN;' + migration + 'ROLLBACK;');
  assert.deepEqual(await definition(), original);
  await db.exec(migration);
});
after(async () => db.close());
beforeEach(async () => db.exec('BEGIN'));
afterEach(async () => db.exec('ROLLBACK'));

const asset = () => first('SELECT owner_user_id, source_type, source_id FROM media_assets WHERE reference_url=$1', [url]);
const readable = viewer => first("SELECT * FROM readable_media_asset($1,$2)", [url.slice('/api/media/'.length), viewer]);
const receipt = (id, actor = 'admin') => first("INSERT INTO admin_audit_log(actor_user_id, action, entity_type, entity_id, outcome) VALUES ($1,'projects.update','project',$2,'started') RETURNING id", [actor, id]).then(row => row.id);
async function revision(creator = 'member', poster = url, old = null) {
  const project = await first(`INSERT INTO projects(title,type,created_by,poster_url,metadata,place_country_code)
    VALUES ('Test film','Kurzfilm',$1,$2,'{"project_details":{"status":"dreh"}}','AT') RETURNING *`, [creator, old]);
  for (const ref of [url, another]) {
    await first("INSERT INTO media_assets(storage_path,reference_url,owner_user_id,mime_type) VALUES($1,$2,'admin','image/webp')", [ref.slice('/api/media/'.length), ref]);
  }
  const draft = await first(`INSERT INTO project_drafts (user_id,source_project_id,draft_data)
    VALUES ('admin',$1,$2) RETURNING *`, [project.id, {updated_at: project.updated_at, poster_url: poster}]);
  return { project, draft, audit: await receipt(project.id), poster };
}
const publish = ({ draft, audit, poster, actor = 'admin', rights = grant, time = draft.updated_at }) => first(
  'SELECT publish_project_draft($1,$2,$3,$4,$5,$6) AS id',
  [actor, draft.id, time, {title: 'Revised film', type: 'Kurzfilm', poster_url: poster, place_country_code: 'AT'}, {media_rights: rights}, audit]
);
async function rejected(data, code) {
  const before = await asset();
  await db.exec('SAVEPOINT denied');
  try { await assert.rejects(() => publish(data), error => error.code === code); }
  finally { await db.exec('ROLLBACK TO denied; RELEASE denied'); }
  assert.deepEqual(await asset(), before);
  assert.equal((await first('SELECT published_project_id FROM project_drafts WHERE id=$1', [data.draft.id])).published_project_id, null);
  assert.equal((await first('SELECT poster_url FROM projects WHERE id=$1', [data.project.id])).poster_url, data.project.poster_url);
}

test('service-only invoker RPC keeps its identity, owner, permissions and all existing publication branches', async () => {
  const current = await definition();
  assert.equal(current.prosecdef, false);
  assert.deepEqual({...current, prosrc: original.prosrc}, original);
  assert.match(current.prosrc, /poster_draft_mismatch/);
  for (const role of ['anon', 'authenticated', 'service_role']) {
    assert.equal((await first("SELECT has_function_privilege($1,$2::oid,'EXECUTE') AS ok", [role, current.oid])).ok, role === 'service_role');
  }
});
for (const creator of ['member', 'admin']) test('only the reviewed poster becomes guest-readable, creator = ' + creator, async () => {
  const data = await revision(creator);
  assert.equal(await readable(null), undefined);
  assert.ok(await readable('admin'));
  assert.equal((await asset()).source_id, data.draft.id);
  assert.equal((await publish(data)).id, data.project.id);
  assert.deepEqual(await asset(), { owner_user_id: 'admin', source_type: 'project', source_id: data.project.id });
  assert.ok(await readable(null));
  assert.equal((await first('SELECT source_type FROM media_assets WHERE reference_url=$1', [another])).source_type, null);
  const p = await first('SELECT * FROM projects WHERE id=$1', [data.project.id]);
  assert.equal(p.created_by, creator);
  assert.equal(p.place_country_code, 'AT');
  assert.equal(p.metadata.project_details.status, 'dreh');
  assert.deepEqual(p.metadata.media_rights, {...grant, version: 2, confirmed_by: 'admin', approved_for: creator, project_id: p.id, admin_audit_id: data.audit});
  assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1', [data.audit])).outcome, 'succeeded');
  await db.query("UPDATE projects SET metadata=metadata-'media_rights' WHERE id=$1", [p.id]);
  assert.equal(await readable(null), undefined);
});

test('actor, audit receipt, locked project and draft revision must agree', async () => {
  const data = await revision();
  await rejected({...data, actor: 'not-editor'}, 'PT404');
  await rejected({...data, audit: await receipt(data.project.id, 'wrong-admin')}, 'PT403');
  await rejected({...data, audit: await receipt(data.draft.id)}, 'PT403');
  await rejected({...data, time: null}, 'PT409');
  await db.exec("UPDATE projects SET updated_at=updated_at + interval '1 second'");
  await rejected(data, 'PT409');
});
test('no grant, incomplete grant and a grant for another image all fail atomically', async () => {
  const data = await revision();
  for (const rights of [null, {...grant, source: ''}, {...grant, urls: [another]}]) await rejected({...data, rights}, 'PT400');
});
test('neither a different file nor a different origin can be claimed, even by the original project creator', async () => {
  const data = await revision('admin');
  await rejected({...data, poster: another, rights: {...grant, urls: [another]}}, 'PT409');
  for (const change of ["source_id='other-draft'", "owner_user_id='other-user'", "source_type=NULL,source_id=NULL", "source_type='project'", "legacy_reference='old'"]) {
    await db.exec('SAVEPOINT altered');
    await db.query('UPDATE media_assets SET ' + change + ' WHERE reference_url=$1', [url]);
    await rejected(data, 'PT409');
    await db.exec('ROLLBACK TO altered; RELEASE altered');
  }
});
test('retaining an existing remote poster does not require a fresh upload or replace the original grant', async () => {
  const old = 'https://example.org/already-approved.jpg';
  const data = await revision('member', old, old);
  await db.query("UPDATE projects SET metadata=metadata||jsonb_build_object('media_rights',$1::jsonb) WHERE id=$2", [{...grant, urls:[old]}, data.project.id]);
  await publish({...data, rights: null});
  const p = await first('SELECT * FROM projects WHERE id=$1', [data.project.id]);
  assert.equal(p.poster_url, old);
  assert.deepEqual(p.metadata.media_rights, {...grant, urls:[old]});
  assert.equal((await asset()).source_type, null);
});
