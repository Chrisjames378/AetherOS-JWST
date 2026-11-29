import test from 'node:test';
import assert from 'node:assert/strict';
import { createFitsImagePreview, parseFitsHduHeader } from './fits-image.ts';

function makeHeader(cards: string[]) {
  const bytes = new Uint8Array(2880);
  cards.forEach((card, index) => bytes.set(new TextEncoder().encode(card.padEnd(80, ' ')), index * 80));
  return bytes;
}

test('parses a 2D SCI image HDU and computes its data size', () => {
  const header = makeHeader([
    'XTENSION= \'IMAGE   \'',
    'BITPIX  =                   16',
    'NAXIS   =                    2',
    'NAXIS1  =                    2',
    'NAXIS2  =                    2',
    'EXTNAME = \'SCI     \'',
    'BUNIT   = \'MJy/sr  \'',
    'END',
  ]);
  const parsed = parseFitsHduHeader(header);
  assert.equal(parsed.headerBytes, 2880);
  assert.equal(parsed.extensionName, 'SCI');
  assert.equal(parsed.width, 2);
  assert.equal(parsed.height, 2);
  assert.equal(parsed.dataBytes, 8);
});

test('decodes big-endian FITS pixels and applies BSCALE/BZERO', () => {
  const header = parseFitsHduHeader(makeHeader([
    'XTENSION= \'IMAGE   \'',
    'BITPIX  =                   16',
    'NAXIS   =                    2',
    'NAXIS1  =                    2',
    'NAXIS2  =                    2',
    'BSCALE  =                  2.0',
    'BZERO   =                 10.0',
    'BUNIT   = \'MJy/sr  \'',
    'CTYPE1  = \'RA---TAN\'',
    'CTYPE2  = \'DEC--TAN\'',
    'END',
  ]));
  const pixels = new Uint8Array([0, 0, 0, 1, 0, 2, 0, 3]);
  const preview = createFitsImagePreview(pixels, header);
  assert.equal(preview.minimum, 10);
  assert.equal(preview.maximum, 16);
  assert.equal(preview.previewWidth, 2);
  assert.equal(preview.previewHeight, 2);
  assert.deepEqual(Array.from(Buffer.from(preview.grayscaleBase64, 'base64')), [0, 85, 170, 255]);
  assert.equal(preview.bunit, 'MJy/sr');
  assert.equal(preview.wcs.CTYPE1, 'RA---TAN');
});

test('rejects incomplete, non-2D, and unsupported image data', () => {
  assert.throws(() => parseFitsHduHeader(new Uint8Array(80)), /incomplete within/);
  const cube = parseFitsHduHeader(makeHeader([
    'BITPIX  =                  -32',
    'NAXIS   =                    3',
    'NAXIS1  =                    2',
    'NAXIS2  =                    2',
    'NAXIS3  =                    2',
    'END',
  ]));
  assert.throws(() => createFitsImagePreview(new Uint8Array(32), cube), /two-dimensional/);
});
