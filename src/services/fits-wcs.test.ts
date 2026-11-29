import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsTanPixelToWorld } from './fits-wcs.ts';

test('returns the reference sky coordinate at the reference pixel', () => {
  const result = fitsTanPixelToWorld(50, 50, {
    CTYPE1: 'RA---TAN',
    CTYPE2: 'DEC--TAN',
    CRPIX1: 50,
    CRPIX2: 50,
    CRVAL1: 123.4,
    CRVAL2: -22.5,
    CD1_1: -0.0001,
    CD1_2: 0,
    CD2_1: 0,
    CD2_2: 0.0001,
  });
  assert.ok(result);
  assert.ok(Math.abs(result.raDeg - 123.4) < 1e-10);
  assert.ok(Math.abs(result.decDeg + 22.5) < 1e-10);
  assert.equal(result.projection, 'TAN');
});

test('handles RA wrap-around and PC/CDELT linear transforms', () => {
  const result = fitsTanPixelToWorld(2, 1, {
    CTYPE1: 'RA---TAN',
    CTYPE2: 'DEC--TAN',
    CRPIX1: 1,
    CRPIX2: 1,
    CRVAL1: 359.999,
    CRVAL2: 0,
    CDELT1: 0.01,
    CDELT2: 0.01,
    PC1_1: 1,
    PC1_2: 0,
    PC2_1: 0,
    PC2_2: 1,
  });
  assert.ok(result);
  assert.ok(result.raDeg >= 0 && result.raDeg < 360);
  assert.ok(result.raDeg < 0.02);
  assert.ok(Math.abs(result.decDeg) < 1e-8);
});

test('does not guess unsupported, incomplete or singular WCS metadata', () => {
  assert.equal(fitsTanPixelToWorld(1, 1, {}), null);
  assert.equal(fitsTanPixelToWorld(1, 1, {
    CTYPE1: 'GLON-TAN', CTYPE2: 'GLAT-TAN',
    CRPIX1: 1, CRPIX2: 1, CRVAL1: 0, CRVAL2: 0,
  }), null);
  assert.equal(fitsTanPixelToWorld(1, 1, {
    CTYPE1: 'RA---TAN', CTYPE2: 'DEC--TAN',
    CRPIX1: 1, CRPIX2: 1, CRVAL1: 0, CRVAL2: 0,
    CD1_1: 1, CD1_2: 2, CD2_1: 2, CD2_2: 4,
  }), null);
});
