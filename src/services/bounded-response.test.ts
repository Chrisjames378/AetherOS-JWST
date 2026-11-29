import test from 'node:test';
import assert from 'node:assert/strict';
import { readResponseBytesBounded } from './bounded-response.ts';

test('reads a response within the byte limit', async () => {
  const response = new Response(new Uint8Array([1, 2, 3]));
  assert.deepEqual(Array.from(await readResponseBytesBounded(response, 3)), [1, 2, 3]);
});

test('rejects a declared oversized response before reading it', async () => {
  const response = new Response(new Uint8Array([1, 2]), { headers: { 'Content-Length': '20' } });
  await assert.rejects(() => readResponseBytesBounded(response, 4), /byte limit/);
});

test('cancels a streaming response as soon as it exceeds the byte limit', async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) { controller.enqueue(new Uint8Array(5)); },
    cancel() { cancelled = true; },
  });
  const response = new Response(stream);
  await assert.rejects(() => readResponseBytesBounded(response, 4), /byte limit/);
  assert.equal(cancelled, true);
});
