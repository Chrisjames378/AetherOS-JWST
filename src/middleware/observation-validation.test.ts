import test from 'node:test';
import assert from 'node:assert/strict';
import { parseObservationInput } from './observation-validation.ts';

test('normalizes valid observation fields and applies safe defaults', () => {
  const result = parseObservationInput({
    targetName: '  M31  ',
    notes: '  Inspect public NIRCam data.  ',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.value, {
    targetName: 'M31',
    targetId: 'jwst_target',
    category: 'astronomy',
    notes: 'Inspect public NIRCam data.',
  });
});

test('accepts bounded optional metadata and normalizes Unicode', () => {
  const result = parseObservationInput({
    targetName: 'NGC 7000',
    targetId: 'jwst-123',
    category: 'nebula',
    notes: 'Cafe\u0301 observation',
    wavelengthBand: 'NIRCam',
    snrRatio: '12.5',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.notes, 'Café observation');
    assert.equal(result.value.wavelengthBand, 'NIRCam');
  }
});

test('rejects missing, empty, non-string and oversized required values', () => {
  for (const input of [
    null,
    [],
    {},
    { targetName: 'M31', notes: ' ' },
    { targetName: 123, notes: 'note' },
    { targetName: 'x'.repeat(121), notes: 'note' },
    { targetName: 'M31', notes: 'x'.repeat(8001) },
  ]) {
    assert.equal(parseObservationInput(input).ok, false);
  }
});

test('rejects malformed optional metadata, control characters and unsupported fields', () => {
  assert.equal(parseObservationInput({ targetName: 'M31', notes: 'ok', userId: 999 }).ok, false);
  assert.equal(parseObservationInput({
    targetName: 'M31', notes: 'ok', targetId: { id: 'forged' },
  }).ok, false);
  assert.equal(parseObservationInput({
    targetName: 'M31', notes: 'bad\u0000note',
  }).ok, false);
  assert.equal(parseObservationInput({
    targetName: 'M31', notes: 'ok', wavelengthBand: 'x'.repeat(81),
  }).ok, false);
  assert.equal(parseObservationInput({
    targetName: 'M31', notes: 'ok', snrRatio: 'x'.repeat(41),
  }).ok, false);
});
