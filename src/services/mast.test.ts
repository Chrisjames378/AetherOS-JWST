import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPublicJwstObservations, MastSearchError } from './mast.ts';

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('resolves a target and returns only JWST observation metadata', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async (_input, init) => {
    calls += 1;
    const body = new URLSearchParams(String(init?.body));
    const request = JSON.parse(body.get('request') || '{}');
    if (request.service === 'Mast.Name.Lookup') {
      assert.equal(request.params.input, 'M31');
      return jsonResponse({ resolvedCoordinate: [{ ra: 10.6847, decl: 41.269, canonicalName: 'MESSIER 031' }] });
    }
    assert.equal(request.service, 'Mast.Caom.Filtered.Position');
    assert.match(request.params.position, /^10\.6847, 41\.269, 0\.02$/);
    assert.equal(request.params.filters[0].values[0], 'JWST');
    return jsonResponse({ data: [{
      obsid: 12345,
      obs_id: 'jw01234-o001_t001_nircam_clear-f090w',
      target_name: 'M31',
      instrument_name: 'NIRCAM',
      filters: 'F090W',
      dataproduct_type: 'image',
      proposal_id: 1234,
      proposal_pi: 'Example PI',
      calib_level: 3,
      dataRights: 'PUBLIC',
      secret_field: 'must not be returned',
    }] });
  };

  const result = await searchPublicJwstObservations(' M31 ', fetcher);
  assert.equal(calls, 2);
  assert.equal(result.canonicalName, 'MESSIER 031');
  assert.equal(result.count, 1);
  assert.equal(result.observations[0].obs_id, 'jw01234-o001_t001_nircam_clear-f090w');
  assert.equal('secret_field' in result.observations[0], false);
  assert.equal(result.source, 'MAST / Space Telescope Science Institute');
});

test('rejects empty, oversized, and malformed target names', async () => {
  await assert.rejects(() => searchPublicJwstObservations(' '), MastSearchError);
  await assert.rejects(() => searchPublicJwstObservations('x'.repeat(101)), MastSearchError);
  await assert.rejects(() => searchPublicJwstObservations('<script>'), MastSearchError);
});

test('returns 404 when MAST cannot resolve the target', async () => {
  const fetcher: typeof fetch = async () => jsonResponse({ resolvedCoordinate: [] });
  await assert.rejects(
    () => searchPublicJwstObservations('not-a-real-target', fetcher),
    (error: unknown) => error instanceof MastSearchError && error.statusCode === 404
  );
});

test('does not expose an upstream MAST error body', async () => {
  const fetcher: typeof fetch = async () => jsonResponse({ error: 'internal upstream details' }, 503);
  await assert.rejects(
    () => searchPublicJwstObservations('M31', fetcher),
    (error: unknown) => error instanceof MastSearchError && error.statusCode === 502
  );
});
