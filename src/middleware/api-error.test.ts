import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response, NextFunction } from 'express';
import { apiErrorHandler } from './api-error.ts';

function invoke(error: unknown, headersSent = false) {
  let statusCode = 200;
  let body: unknown;
  let forwarded: unknown;
  const res = {
    headersSent,
    status(code: number) { statusCode = code; return this; },
    json(value: unknown) { body = value; return this; },
  } as unknown as Response;
  const next = ((value?: unknown) => { forwarded = value; }) as NextFunction;
  apiErrorHandler(error, {} as Request, res, next);
  return { statusCode, body, forwarded };
}

test('returns a generic 500 for unexpected errors', () => {
  const result = invoke(new Error('database password leaked'));
  assert.equal(result.statusCode, 500);
  assert.deepEqual(result.body, { error: 'Internal server error' });
  assert.equal(JSON.stringify(result.body).includes('password'), false);
});

test('preserves malformed JSON client error status', () => {
  const result = invoke({ status: 400, message: 'Unexpected token' });
  assert.equal(result.statusCode, 400);
  assert.deepEqual(result.body, { error: 'Invalid request' });
});

test('returns a clear 413 message for oversized request bodies', () => {
  const result = invoke({ status: 413 });
  assert.equal(result.statusCode, 413);
  assert.deepEqual(result.body, { error: 'Request body too large' });
});

test('forwards errors after response headers have been sent', () => {
  const error = new Error('stream failed');
  const result = invoke(error, true);
  assert.equal(result.forwarded, error);
});

test('exposes explicitly safe MAST errors and preserves upstream status', () => {
  const result = invoke({ statusCode: 504, expose: true, message: 'The MAST archive request timed out. Please try again.' });
  assert.equal(result.statusCode, 504);
  assert.deepEqual(result.body, { error: 'The MAST archive request timed out. Please try again.' });
});

test('does not expose arbitrary upstream 5xx error messages', () => {
  const result = invoke({ statusCode: 502, message: 'upstream secret token' });
  assert.equal(result.statusCode, 500);
  assert.deepEqual(result.body, { error: 'Internal server error' });
});
