import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFitsBinarySpectrum, FITS_TABLE_DATA_LIMIT_BYTES } from './fits-bintable.ts';
import type { ParsedFitsHduHeader } from './fits-image.ts';

function makeHdu(overrides: Record<string, string | number> = {}): ParsedFitsHduHeader {
  return {
    headerBytes: 2880, values: {
      XTENSION: 'BINTABLE', BITPIX: 8, NAXIS: 2, NAXIS1: 28, NAXIS2: 2,
      PCOUNT: 0, GCOUNT: 1, TFIELDS: 4,
      TTYPE1: 'WAVELENGTH', TFORM1: '1D', TUNIT1: 'um',
      TTYPE2: 'FLUX', TFORM2: '1D', TUNIT2: 'Jy',
      TTYPE3: 'ERROR', TFORM3: '1D', TUNIT3: 'Jy',
      TTYPE4: 'DQ', TFORM4: '1J',
      ...overrides,
    }, dataBytes: 56, bitpix: 8, naxis: 2, width: 28, height: 2, extensionName: 'SCI',
  };
}
function fixture() {
  const bytes = new Uint8Array(56);
  const view = new DataView(bytes.buffer);
  const rows = [[1.25, 10.5, 0.5, 0], [1.5, 12.5, 0.75, 2]];
  rows.forEach((row, r) => {
    const base = r * 28;
    view.setFloat64(base, row[0], false);
    view.setFloat64(base + 8, row[1], false);
    view.setFloat64(base + 16, row[2], false);
    view.setInt32(base + 24, row[3], false);
  });
  return bytes;
}
test('parses JWST-style wavelength, flux, error and DQ table columns', () => {
  const result = parseFitsBinarySpectrum(fixture(), makeHdu());
  assert.equal(result.rowCount, 2);
  assert.equal(result.wavelengthUnit, 'um');
  assert.equal(result.fluxUnit, 'Jy');
  assert.deepEqual(result.points[0], { wavelength: 1.25, flux: 10.5, uncertainty: 0.5, dataQuality: 0 });
  assert.equal(result.points[1].dataQuality, 2);
  assert.deepEqual(result.qualitySummary, { flaggedRows: 1, unflaggedRows: 1, missingFlags: 0, flagCounts: { '0': 1, '2': 1 } });
});
test('summarizes DQ values without interpreting their scientific meaning', () => {
  const bytes = fixture();
  const view = new DataView(bytes.buffer);
  view.setInt32(52, 0, false);
  const result = parseFitsBinarySpectrum(bytes, makeHdu());
  assert.equal(result.qualitySummary.flaggedRows, 0);
  assert.equal(result.qualitySummary.unflaggedRows, 2);
  assert.deepEqual(result.qualitySummary.flagCounts, { '0': 2 });
});
test('reports missing DQ metadata without inventing quality flags', () => {
  const hdu = makeHdu({ TFIELDS: 3, NAXIS1: 24, TTYPE4: '' });
  const bytes = fixture().slice(0, 48);
  const result = parseFitsBinarySpectrum(bytes, hdu);
  assert.equal(result.qualitySummary.missingFlags, 2);
  assert.equal(result.qualitySummary.flaggedRows, 0);
});
test('rejects unsupported vector columns and missing required fields', () => {
  assert.throws(() => parseFitsBinarySpectrum(fixture(), makeHdu({ TFORM1: '2D' })), /scalar/);
  assert.throws(() => parseFitsBinarySpectrum(fixture(), makeHdu({ TTYPE1: 'FREQ' })), /requires WAVELENGTH and FLUX/);
});
test('rejects mismatched and oversized binary table payloads', () => {
  assert.throws(() => parseFitsBinarySpectrum(new Uint8Array(55), makeHdu()), /dimensions/);
  assert.equal(FITS_TABLE_DATA_LIMIT_BYTES, 8 * 1024 * 1024);
});
