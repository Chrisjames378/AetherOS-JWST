import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFitsHeader } from './fits.ts';

function makeHeader(entries: Array<[string, string]>): Uint8Array {
  const cards = entries.map(([key, value]) => (key.padEnd(8) + '= ' + value).padEnd(80, ' ').slice(0, 80));
  cards.push('END'.padEnd(80));
  const raw = new TextEncoder().encode(cards.join(''));
  const padded = new Uint8Array(Math.ceil(raw.length / 2880) * 2880);
  padded.set(raw);
  return padded;
}

test('parses bounded FITS scientific metadata and stops at END', () => {
  const header = makeHeader([
    ['SIMPLE', 'T'], ['BITPIX', '-32'], ['NAXIS', '2'], ['NAXIS1', '2048'],
    ['NAXIS2', '1024'], ['TELESCOP', "'JWST'"], ['INSTRUME', "'NIRCAM'"],
    ['FILTER', "'F200W'"], ['DATE-OBS', "'2024-01-15'"], ['CRVAL1', '10.6847'],
    ['CRVAL2', '41.2690'], ['SECRET', "'do not surface'"],
  ]);
  const result = parseFitsHeader(header);
  assert.equal(result.metadata.TELESCOP, 'JWST');
  assert.equal(result.metadata.NAXIS1, 2048);
  assert.equal(result.metadata.CRVAL2, 41.269);
  assert.equal('SECRET' in result.metadata, false);
  assert.equal(result.cards.length, 12);
});

test('rejects incomplete and oversized FITS headers', () => {
  assert.throws(() => parseFitsHeader(new Uint8Array(80)), /END card/);
  assert.throws(() => parseFitsHeader(new Uint8Array(65537)), /64 KiB/);
});

test('rejects a non-FITS header', () => {
  assert.throws(() => parseFitsHeader(makeHeader([['SIMPLE', 'F']])), /recognised FITS/);
});