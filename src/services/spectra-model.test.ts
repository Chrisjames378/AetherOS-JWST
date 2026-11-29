import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterEnvelopeAt,
  illustrativeFluxAt,
  JWST_FILTERS,
  wavelengthToPlotFraction,
} from './spectra-model.ts';

test('maps the illustrative spectrum endpoints and known wavelengths', () => {
  assert.equal(wavelengthToPlotFraction(0.6), 0);
  assert.equal(wavelengthToPlotFraction(20), 1);
  assert.ok(Math.abs(wavelengthToPlotFraction(4.3) - (3.7 / 19.4)) < 1e-12);
});

test('defines selected NIRCam and MIRI filters with their nominal central wavelengths', () => {
  assert.equal(JWST_FILTERS.F444W.instrument, 'NIRCam');
  assert.equal(JWST_FILTERS.F444W.centerUm, 4.44);
  assert.equal(JWST_FILTERS.F1500W.instrument, 'MIRI');
  assert.equal(JWST_FILTERS.F1500W.centerUm, 15);
});

test('filter envelopes peak at their selected filter central wavelength', () => {
  for (const filter of Object.values(JWST_FILTERS)) {
    assert.equal(filterEnvelopeAt(filter.centerUm, filter.name), 1);
    assert.ok(filterEnvelopeAt(filter.centerUm + filter.widthUm, filter.name) < 1);
  }
});

test('illustrative flux remains bounded and models absorption features', () => {
  for (const wavelength of [0.6, 1.4, 2.2, 4.3, 10, 15, 20]) {
    const flux = illustrativeFluxAt(wavelength);
    assert.ok(flux >= 0.03 && flux <= 0.98);
  }
  assert.ok(illustrativeFluxAt(4.3, 2) < illustrativeFluxAt(3.5, 2));
  assert.throws(() => illustrativeFluxAt(25), /outside/);
  assert.throws(() => illustrativeFluxAt(4.3, 4), /between/);
});
