import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response, NextFunction } from 'express';
import { navigatorRateLimit, publicArchiveRateLimit, validateAiRequest } from './ai-protection.ts';

function invoke(
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  body: unknown,
  ip = '198.51.100.10'
) {
  let statusCode = 200;
  let responseBody: unknown;
  let nextCalled = false;
  const headers: Record<string, string> = {};
  const res = {
    setHeader(name: string, value: string) { headers[name] = value; return this; },
    status(code: number) { statusCode = code; return this; },
    json(value: unknown) { responseBody = value; return this; },
  } as unknown as Response;
  const req = {
    body,
    ip,
    socket: { remoteAddress: ip },
  } as Request;

  middleware(req, res, () => { nextCalled = true; });
  return { statusCode, responseBody, nextCalled, headers };
}

test('accepts a bounded AI request', () => {
  const result = invoke(validateAiRequest, {
    prompt: 'Summarise this observation',
    conversationHistory: [{ role: 'user', parts: [{ text: 'Hello' }] }],
    appContext: { currentView: 'observatory' },
  });
  assert.equal(result.nextCalled, true);
  assert.equal(result.statusCode, 200);
});

test('rejects prompts over 8,000 characters', () => {
  const result = invoke(validateAiRequest, { prompt: 'x'.repeat(8001) });
  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 400);
});

test('rejects conversation histories over 10 messages', () => {
  const result = invoke(validateAiRequest, {
    conversationHistory: Array.from({ length: 11 }, () => ({ role: 'user', parts: [] })),
  });
  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 400);
});

test('rejects oversized application context', () => {
  const result = invoke(validateAiRequest, { appContext: 'x'.repeat(12001) });
  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 400);
});

test('limits navigator requests to 20 per IP per minute', () => {
  const ip = '198.51.100.21';
  for (let i = 0; i < 20; i += 1) {
    const result = invoke(navigatorRateLimit, {}, ip);
    assert.equal(result.nextCalled, true);
  }
  const limited = invoke(navigatorRateLimit, {}, ip);
  assert.equal(limited.nextCalled, false);
  assert.equal(limited.statusCode, 429);
  assert.ok(Number(limited.headers['Retry-After']) >= 1);
});

test('limits public archive requests to 30 per IP per minute', () => {
  const ip = '198.51.100.31';
  for (let i = 0; i < 30; i += 1) {
    const result = invoke(publicArchiveRateLimit, {}, ip);
    assert.equal(result.nextCalled, true);
  }
  const limited = invoke(publicArchiveRateLimit, {}, ip);
  assert.equal(limited.nextCalled, false);
  assert.equal(limited.statusCode, 429);
  assert.ok(Number(limited.headers['Retry-After']) >= 1);
});
