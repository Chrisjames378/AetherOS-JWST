import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequireAuth } from './auth.ts';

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

test('Firebase auth middleware rejects a missing bearer token', async () => {
  let verified = false;
  const middleware = createRequireAuth(async () => { verified = true; throw new Error('should not run'); });
  const result = responseRecorder();
  await middleware({ headers: {} } as never, result.response as never, (() => undefined) as never);
  assert.equal(result.statusCode, 401);
  assert.equal(verified, false);
});

test('Firebase auth middleware rejects an invalid token without leaking verifier details', async () => {
  const middleware = createRequireAuth(async () => { throw new Error('private verifier detail'); });
  const result = responseRecorder();
  await middleware({ headers: { authorization: 'Bearer bad-token' } } as never, result.response as never, (() => undefined) as never);
  assert.equal(result.statusCode, 401);
  assert.deepEqual(result.body, { error: 'Unauthorized: Invalid token' });
});

test('Firebase auth middleware attaches the verified identity before continuing', async () => {
  const identity = { uid: 'user-a', email: 'a@example.test' };
  const middleware = createRequireAuth(async (token) => {
    assert.equal(token, 'valid-token');
    return identity as never;
  });
  const request = { headers: { authorization: 'Bearer valid-token' } } as { headers: Record<string, string>; user?: { uid: string } };
  let nextCalls = 0;
  await middleware(request as never, responseRecorder().response as never, (() => { nextCalls += 1; }) as never);
  assert.equal(request.user?.uid, 'user-a');
  assert.equal(nextCalls, 1);
});
