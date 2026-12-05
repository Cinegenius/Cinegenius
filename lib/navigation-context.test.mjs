import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeViewRecord, viewRecord, sameViewValue, VIEW_STATE_KEY, isProfileHistoryPath } from './navigation-context.ts';

test('history round trip retains bounded controls and Next router state across multiple details', () => {
  const router = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: ['original-tree'] };
  const first = mergeViewRecord(router, '/creators', 'member-a', {
    fields: { query: 'Licht', selectedRoles: new Set(['licht:gaffer']), pagination: { filterKey: 'light', visibleCount: 48 } }, y: 1860,
  });
  const browserEntry = structuredClone(first);
  const detail = mergeViewRecord(router, '/profile/test', 'member-a', { from: '/creators', y: 0 });
  assert.equal(viewRecord(detail, '/profile/test', 'member-a').from, '/creators');
  assert.equal(viewRecord(browserEntry, '/creators', 'member-a').y, 1860);
  assert.deepEqual(viewRecord(browserEntry, '/creators', 'member-a').fields.selectedRoles, new Set(['licht:gaffer']));
  const returned = mergeViewRecord(browserEntry, '/creators', 'member-a', { y: 2100 });
  assert.equal(viewRecord(returned, '/creators', 'member-a').fields.pagination.visibleCount, 48);
  assert.deepEqual(returned.__PRIVATE_NEXTJS_INTERNALS_TREE, router.__PRIVATE_NEXTJS_INTERNALS_TREE);
  assert.equal(returned.__NA, true);
});

test('history controls cannot leak into another account, route, or anonymous view', () => {
  const saved = mergeViewRecord({ __NA: true }, '/admin', 'admin-a', { fields: { search: 'private-filter', page: 4 }, y: 900 });
  for (const [path, owner] of [['/admin','admin-b'], ['/admin','guest'], ['/companies','admin-a']]) {
    assert.deepEqual(viewRecord(saved, path, owner).fields, {});
    assert.equal(viewRecord(saved, path, owner).y, undefined);
  }
  const other = mergeViewRecord(saved, '/admin', 'admin-b', { fields: { page: 1 } });
  assert.doesNotMatch(JSON.stringify(other[VIEW_STATE_KEY]), /private-filter/);
});

test('equivalent controls do not require repeated history writes, including structured-cloned sets',()=>{
  assert.equal(sameViewValue(new Set(['a','b']),structuredClone(new Set(['a','b']))),true);
  assert.equal(sameViewValue({page:2,filterKey:'camera'},{page:2,filterKey:'camera'}),true);
  assert.equal(sameViewValue(new Set(['a']),new Set(['b'])),false);
  assert.equal(sameViewValue({page:2},{page:3}),false);
});

test('delayed auth initialization preserves public guest filters but never adopts private or member views',()=>{
  const guest = mergeViewRecord({},'/companies','guest',{fields:{search:'Cinegenius'},y:180});
  assert.equal(viewRecord(guest,'/companies','member-a').fields.search,'Cinegenius');
  const pending = mergeViewRecord({},'/creators','pending',{fields:{query:'Licht'}});
  assert.equal(viewRecord(pending,'/creators','guest').fields.query,'Licht');
  const privateView = mergeViewRecord({},'/admin','guest',{fields:{search:'private'}});
  assert.deepEqual(viewRecord(privateView,'/admin','member-a').fields,{});
  const oldMember = mergeViewRecord({},'/companies','member-a',{fields:{search:'old-account'}});
  assert.deepEqual(viewRecord(oldMember,'/companies','member-b').fields,{});
  assert.deepEqual(viewRecord(oldMember,'/companies','guest').fields,{});
});

test('all primary lists use shared view state; refreshed crew data cannot reset visible results', () => {
  for (const path of ['app/creators/CreatorsContent.tsx','app/companies/CompaniesContent.tsx','app/locations/LocationsLanding.tsx','app/props/PropsContent.tsx','app/jobs/JobsContent.tsx','app/projects/ProjectsContent.tsx','components/CommunityBoard.tsx','app/admin/page.tsx']) {
    const source = readFileSync(path,'utf8');
    assert.match(source, /useViewState/);
  }
  const crew = readFileSync('app/creators/CreatorsContent.tsx','utf8');
  assert.doesNotMatch(crew, /CreatorsInner key=/);
  assert.doesNotMatch(crew, /setVisibleCount\(PAGE_SIZE\)/);
  assert.match(crew, /pagination.filterKey === resultKey/);
});

test('deferred message scrolls are conversation guarded and only scroll the message viewport', () => {
  const source = readFileSync('components/messaging/MessagesContent.tsx','utf8');
  assert.doesNotMatch(source, /scrollIntoView/);
  assert.match(source, /activeIdRef.current !== convId \|\| \(!options.scroll && !atBottomRef.current\)/);
  assert.match(source, /setNewMessagesAvailable\(true\)/);
  assert.match(source, /sequence !== conversationRequestSequence.current/);
});

test('app back history allows only a single local public person/company profile',()=>{
 for(const path of ['/profile/person-qa','/companies/company-qa','/profile/andr%C3%A9'])assert.equal(isProfileHistoryPath(path),true,path);
 for(const path of ['/profile','/companies','/profile/a/edit','/companies/a?edit=1','//evil.test/profile/a','https://evil.test/profile/a','/profile/%2F%2Fevil.test','/profile/..','/profile/%252F','/profile/%E0%A4%A',null,42])assert.equal(isProfileHistoryPath(path),false,String(path));
});
