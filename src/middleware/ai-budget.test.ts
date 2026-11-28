import test from 'node:test';
import assert from 'node:assert/strict';
import { createDailyBudgetLimiter } from './ai-budget.ts';

function responseRecorder() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown;
  const response = {
    setHeader(name: string, value: string) { headers[name] = value; return this; },
    status(value: number) { statusCode = value; return this; },
    json(value: unknown) { body = value; return this; },
  };
  return { response, headers, get statusCode() { return statusCode; }, get body() { return body; } };
}

test('daily AI budget allows requests up to the configured cap then blocks', async () => {
  let now = Date.parse('2026-11-29T10:00:00Z');
  const budget = createDailyBudgetLimiter(2, () => now);
  let nextCalls = 0;
  const next = () => { nextCalls += 1; };
  const first = responseRecorder(); await budget.middleware({} as never, first.response as never, next as never);
  const second = responseRecorder(); await budget.middleware({} as never, second.response as never, next as never);
  const third = responseRecorder(); await budget.middleware({} as never, third.response as never, next as never);
  assert.equal(nextCalls, 2);
  assert.equal(third.statusCode, 429);
  assert.equal(budget.snapshot().count, 2);
});

test('daily AI budget resets at UTC midnight', async () => {
  let now = Date.parse('2026-11-29T23:59:59Z');
  const budget = createDailyBudgetLimiter(1, () => now);
  const next = () => undefined;
  const first = responseRecorder(); budget.middleware({} as never, first.response as never, next as never);
  now = Date.parse('2026-11-30T00:00:01Z');
  const second = responseRecorder(); budget.middleware({} as never, second.response as never, next as never);
  assert.equal(second.statusCode, 200);
  assert.equal(budget.snapshot().count, 1);
  assert.equal(budget.snapshot().day, '2026-11-30');
});

test('shared AI budget reserves against the configured global scope', async () => {
  let observedScope = '';
  let observedLimit = 0;
  const budget = createDailyBudgetLimiter(3, Date.now, async (scope, limit) => {
    observedScope = scope;
    observedLimit = limit;
    return false;
  }, 'navigator');
  const result = responseRecorder();
  await budget.middleware({} as never, result.response as never, (() => undefined) as never);
  assert.equal(observedScope, 'navigator');
  assert.equal(observedLimit, 3);
  assert.equal(result.statusCode, 429);
});

test('shared AI budget fails closed when PostgreSQL quota storage is unavailable', async () => {
  const budget = createDailyBudgetLimiter(3, Date.now, async () => {
    throw new Error('database credentials or internal connection details');
  }, 'voice');
  const result = responseRecorder();
  await budget.middleware({} as never, result.response as never, (() => undefined) as never);
  assert.equal(result.statusCode, 503);
  assert.match(String((result.body as { error: string }).error), /paused to protect/);
});
