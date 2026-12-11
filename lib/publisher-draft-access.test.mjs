import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextResponse} from 'next/server.js';
import * as drafts from './form-draft.ts';

const publisher = '11111111-1111-4111-8111-111111111111';
const entry = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';
const key = (context = 'admin', id = publisher, item = 'new') => `organization-entry:${context}:${id}:${item}`;
function fixture({admin = true, actor = 'me', member = true, row = {organization_id: publisher, entry_type: 'news'}, failure = false} = {}) {
  let reads = 0;
  const q = {select: () => q, eq: () => q, maybeSingle: async () => {reads++; return {data: row, error: failure ? new Error('offline') : null};}};
  const mocks = {
    'server-only': {}, 'next/server': {NextResponse}, '@/lib/form-draft': drafts,
    '@/lib/auth': {requireAdmin: async () => admin ? {userId: actor} : NextResponse.json({code: 'admin_password_required'}, {status: 403})},
    '@/lib/admin-news': {getAdminNewsPublisher: async () => ({id: publisher})},
    '@/lib/organization-access': {canManageOrganization: async (id, user) => member && id === publisher && user === 'me'},
    '@/lib/db': {db: {from: () => q}},
  };
  const source = ts.transpileModule(readFileSync(new URL('./publisher-draft-access.ts', import.meta.url), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const module = {exports: {}};
  new Function('require','module','exports',source)(name => {if (!(name in mocks)) throw new Error(name); return mocks[name];},module,module.exports);
  return {allowed: module.exports.canUsePublisherDraft, reads: () => reads};
}
test('scoped drafts accept exact publisher and entry IDs only, keeping legacy keys valid', () => {
  for (const context of ['admin','company']) for (const item of ['new',entry]) assert.equal(drafts.validFormDraftKey(key(context,publisher,item)),true);
  for (const invalid of [key('public'), key('admin','claim'), key('admin',publisher,'all'), key() + ':extra',key().toUpperCase()]) assert.equal(drafts.validFormDraftKey(invalid),false);
  assert.equal(drafts.validFormDraftKey('organization-entry:new'),true);
});
test('main admin can recover own publisher draft with current unlocked session', async () => {assert.equal(await fixture().allowed('me',key()),true);});
test('locked or no longer admin session cannot read cached admin text', async () => {const f=fixture({admin:false});assert.equal(await f.allowed('me',key()),false);assert.equal(f.reads(),0);});
test('account switch denies old account before entry lookup', async () => {const f=fixture({actor:'new-account'});assert.equal(await f.allowed('me',key('admin',publisher,entry)),false);assert.equal(f.reads(),0);});
test('an admin key cannot name another publisher', async () => {const f=fixture();assert.equal(await f.allowed('me',key('admin',other,entry)),false);assert.equal(f.reads(),0);});
test('company drafts recheck current organization editing rights', async () => {assert.equal(await fixture().allowed('me',key('company')),true);const f=fixture({member:false});assert.equal(await f.allowed('me',key('company',publisher,entry)),false);assert.equal(f.reads(),0);});
test('existing drafts must belong to the pinned publisher and be news', async () => {
  for (const context of ['admin','company']) {
    assert.equal(await fixture().allowed('me',key(context,publisher,entry)),true);
    for (const row of [null,{organization_id:other,entry_type:'news'},{organization_id:publisher,entry_type:'workshop'}]) assert.equal(await fixture({row}).allowed('me',key(context,publisher,entry)),false);
  }
});
test('failed permissions read never exposes the recovery copy', async () => {await assert.rejects(fixture({failure:true}).allowed('me',key('admin',publisher,entry)),/draft_access_unavailable/);});
