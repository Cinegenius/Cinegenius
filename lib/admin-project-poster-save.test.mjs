import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as drafts from './project-drafts.ts';
import * as records from './project-record.ts';
import * as phases from './project-phase-labels.ts';
import * as media from './protected-media.ts';

const editor = 'admin_fixture';
const poster = '/api/media/' + editor + '/' + 'a'.repeat(32) + '.webp';
const legacy = 'https://example.invalid/old.jpg';
const code = ts.transpileModule(readFileSync(new URL('./project-drafts-server.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture(source = {}, prior = null) {
  const project = { id: 'project', created_by: 'member', title: 'Film', type: 'Kurzfilm', poster_url: null, images: [], ...source };
  const writes = [];
  const db = { from(table) {
    assert.ok(['projects', 'project_drafts'].includes(table));
    const filters = {};
    const query = {
      select() { return this; },
      eq(key, value) { filters[key] = value; return this; },
      is(key, value) { return this.eq(key, value); },
      async maybeSingle() {
        if (table === 'projects') {
          assert.deepEqual(filters, { id: project.id });
          return { data: structuredClone(project) };
        }
        assert.deepEqual(filters, { user_id: editor, source_project_id: project.id, published_project_id: null });
        return { data: prior && { id: 'draft', updated_at: 'revision', draft_data: structuredClone(prior) } };
      },
      insert(row) { assert.equal(prior, null); return this.update(row); },
      update(row) { assert.equal(table, 'project_drafts'); writes.push(row); return this; },
      async single() {
        if (prior) assert.deepEqual(filters, { id: 'draft', user_id: editor, updated_at: 'revision', published_project_id: null });
        return { data: writes.at(-1) };
      },
    };
    return query;
  } };
  const imports = {
    './project-phase-labels': phases, './protected-media': media,
    '@/lib/auth': { isAdminSession: async () => true }, '@/lib/db': { db },
    'next-intl/server': { getTranslations: async () => key => key },
    '@/lib/project-drafts': drafts, '@/lib/project-record': records, '@/lib/project-duplicates-server': {},
  };
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(Object.hasOwn(imports, name), name);
    return imports[name];
  }, mod, mod.exports);
  return { writes, save: draftData => mod.exports.saveProjectDraft(editor, { sourceProjectId: project.id, draftData }) };
}

test('an admin may save a project without a poster', async () => {
  const { draft } = await fixture().save({ runtime_minutes: 93 });
  assert.equal(draft.draft_data.poster_url, null);
  assert.equal(draft.draft_data.runtime_minutes, 93);
});

test('the new upload is saved only in the editing admin’s draft of the original project', async () => {
  const { draft } = await fixture().save({ poster_url: poster });
  assert.equal(draft.user_id, editor);
  assert.equal(draft.source_project_id, 'project');
  assert.equal(draft.draft_data.created_by, 'member');
  assert.equal(draft.draft_data.poster_url, poster);
});

test('replacing a draft upload clears both previous and resubmitted rights confirmation', async () => {
  const mediaRights = { confirmed: true, basis: 'own', holder: 'Previous holder' };
  const f = fixture({}, { title: 'Film', poster_url: poster.replace('aaaa', 'bbbb'), mediaRights });
  const { draft } = await f.save({ poster_url: poster, mediaRights });
  assert.equal(draft.draft_data.poster_url, poster);
  assert.equal(Object.hasOwn(draft.draft_data, 'mediaRights'), false);
});

for (const [name, url] of [['another owner', poster.replace(editor, 'member')], ['external link', legacy], ['preview URL', poster + '?size=thumbnail']]) {
  test('rejects ' + name + ' before saving a poster', async () => {
    const f = fixture();
    assert.equal((await f.save({ poster_url: url })).status, 400);
    assert.deepEqual(f.writes, []);
  });
}

for (const [name, source] of [['hidden old poster', { poster_url: legacy }], ['previous gallery', { images: [legacy] }]]) {
  test('does not overwrite ' + name + ' even when the saved draft looks empty', async () => {
    const f = fixture(source, { title: 'Film', poster_url: null, images: [] });
    assert.equal((await f.save({ poster_url: poster })).status, 409);
    assert.deepEqual(f.writes, []);
  });
}

test('metadata edits preserve unchanged legacy media and their stored grant', async () => {
  const grant = { version: 1, confirmed_by: 'member', urls: [legacy] };
  const f = fixture({ poster_url: legacy, images: [legacy], metadata: { media_rights: grant } });
  const { draft } = await f.save({ poster_url: legacy, runtime_minutes: 95 });
  assert.equal(draft.draft_data.runtime_minutes, 95);
  assert.equal(draft.draft_data.poster_url, legacy);
  assert.deepEqual(draft.draft_data.images, [legacy]);
  assert.deepEqual(draft.draft_data.metadata.media_rights, grant);
});
