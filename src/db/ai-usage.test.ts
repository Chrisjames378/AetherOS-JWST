import test from 'node:test';
import assert from 'node:assert/strict';
import { reserveDailyAiRequest } from './ai-usage.ts';

test('shared daily quota uses one atomic upsert and the UTC date', async () => {
  let capturedSql = '';
  let capturedParams: unknown[] = [];
  const allowed = await reserveDailyAiRequest('navigator', 120, async (sql, params) => {
    capturedSql = sql;
    capturedParams = params;
    return { rows: [{ request_count: 12, usage_date: '2026-11-29' }] };
  });
  assert.equal(allowed, true);
  assert.match(capturedSql, /ON CONFLICT \(scope, usage_date\)/);
  assert.match(capturedSql, /WHERE ai_usage_daily\.request_count < \$2/);
  assert.match(capturedSql, /AT TIME ZONE 'UTC'/);
  assert.deepEqual(capturedParams, ['navigator', 120]);
});

test('shared daily quota denies when the atomic upsert returns no row', async () => {
  const allowed = await reserveDailyAiRequest('voice', 2, async () => ({ rows: [] }));
  assert.equal(allowed, false);
});

test('shared daily quota validates scope and limit', async () => {
  await assert.rejects(() => reserveDailyAiRequest('../bad', 2, async () => ({ rows: [] })), /Invalid AI budget scope/);
  await assert.rejects(() => reserveDailyAiRequest('voice', 0, async () => ({ rows: [] })), /Invalid AI daily request limit/);
});
