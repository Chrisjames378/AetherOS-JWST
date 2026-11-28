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

test('daily AI budget allows requests up to the configured cap then blocks', () => {
  let now = Date.parse('2026-11-29T10:00:00Z');
  const budget = createDailyBudgetLimiter(2, () => now);
  let nextCalls = 0;
  const next = () => { nextCalls += 1; };
  const first = responseRecorder(); budget.middleware({} as never, first.response as never, next as never);
  const second = responseRecorder(); budget.middleware({} as never, second.response as never, next as never);
  const third = responseRecorder(); budget.middleware({} as never, third.response as never, next as never);
  assert.equal(nextCalls, 2);
  assert.equal(third.statusCode, 429);
  assert.equal(budget.snapshot().count, 2);
});

test('daily AI budget resets at UTC midnight', () => {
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