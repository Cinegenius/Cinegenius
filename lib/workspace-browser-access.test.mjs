import test from 'node:test';
import assert from 'node:assert/strict';
import {canUseWorkspaceBrowser} from './workspace-browser-access.ts';
import {parseTeamDocumentJSON} from './work-team-document-json.ts';

const users = ['user_MarkusFixture', 'user_MoloFixture', 'user_MathiasFixture'];
test('the three explicitly configured accounts qualify, other admins or members do not', () => {
  for (const id of users) assert.equal(canUseWorkspaceBrowser(id, users.join(',')), true);
  for (const id of [null, undefined, '', 'user_OtherAdmin', 'user_OtherMember', 'user_MarkusFixtureSuffix']) {
    assert.equal(canUseWorkspaceBrowser(id, users.join(',')), false);
  }
});
test('missing, ambiguous or expanded pilot configuration fails closed', () => {
  for (const config of [undefined, '', users.slice(0, 2).join(','), [...users, 'user_Extra'].join(','),
    [users[0], users[0], users[2]].join(','), users.join(',') + ',', users.join(',').replace('user_MoloFixture', '*')]) {
    assert.equal(canUseWorkspaceBrowser(users[0], config), false);
  }
  assert.equal(canUseWorkspaceBrowser(users[0], ' ' + users.join(' , ') + ' '), true);
});
test('portable parser accepts actual browser Uint8Array views without Buffer', () => {
  const encoded = new TextEncoder().encode('xx{"title":"Raum 🎬","objects":[]}xx');
  assert.deepEqual(parseTeamDocumentJSON(encoded.subarray(2, encoded.length - 2)), {title: 'Raum 🎬', objects: []});
});
test('browser bytes retain duplicate-key, UTF-8, surrogate and depth protections', () => {
  for (const source of ['{"a":1,"\\u0061":2}', '{"a":{"x":1,"x":2}}', '["\\ud800"]', '[1e999]', '[true,]',
    '['.repeat(34) + '0' + ']'.repeat(34)]) assert.throws(() => parseTeamDocumentJSON(new TextEncoder().encode(source)));
  assert.throws(() => parseTeamDocumentJSON(new Uint8Array([0xff])));
});
