import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUserObservationsQuery } from './users.ts';

test('observation queries are scoped to the supplied Firebase-linked user row', () => {
  const userA = buildUserObservationsQuery(101).toSQL();
  const userB = buildUserObservationsQuery(202).toSQL();

  assert.match(userA.sql, /user_id/);
  assert.deepEqual(userA.params, [101]);
  assert.deepEqual(userB.params, [202]);
  assert.notDeepEqual(userA.params, userB.params);
  assert.match(userA.sql, /order by/i);
});
