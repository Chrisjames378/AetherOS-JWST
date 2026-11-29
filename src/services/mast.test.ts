import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPublicJwstObservations, getPublicJwstProducts, getPublicFitsHeaderPreview, getPublicFitsImagePreview, getPublicFitsSpectrumPreview, MastSearchError } from './mast.ts';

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
      s_ra: 10.6847,
      s_dec: 41.269,
      secret_field: 'must not be returned',
    }] });
  };

  const result = await searchPublicJwstObservations(' M31 ', fetcher);
  assert.equal(calls, 2);
  assert.equal(result.canonicalName, 'MESSIER 031');
  assert.equal(result.count, 1);
  assert.equal(result.observations[0].obs_id, 'jw01234-o001_t001_nircam_clear-f090w');
  assert.equal(result.observations[0].s_ra, 10.6847);
  assert.equal(result.observations[0].s_dec, 41.269);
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

test('returns only explicitly public MAST products for a valid observation ID', async () => {
  const fetcher: typeof fetch = async (_input, init) => {
    const body = new URLSearchParams(String(init?.body));
    const request = JSON.parse(body.get('request') || '{}');
    assert.equal(request.service, 'Mast.Caom.Products');
    assert.equal(request.params.obsid, 12345);
    return jsonResponse({ data: [
      { dataRights: 'PUBLIC', dataURI: 'mast:JWST/product1', productFilename: 'jw01234_x1.fits', productType: 'SCIENCE', productSubGroupDescription: 'X1D', calib_level: 3, size: 2048 },
      { dataRights: 'EXCLUSIVE', dataURI: 'mast:JWST/private.fits', productFilename: 'private.fits' },
      { dataRights: null, dataURI: 'mast:JWST/unknown.fits', productFilename: 'unknown.fits' },
      { dataRights: 'PUBLIC', productFilename: 'missing-uri.fits' },
    ] });
  };
  const result = await getPublicJwstProducts('12345', fetcher);
  assert.equal(result.obsid, 12345);
  assert.equal(result.count, 1);
  assert.equal(result.products[0].productFilename, 'jw01234_x1.fits');
  assert.equal(result.products[0].dataRights, 'PUBLIC');
  assert.equal(result.products.some((p) => p.productFilename === 'private.fits'), false);
});


test('reports total public products separately when the returned list is capped', async () => {
  const fetcher: typeof fetch = async () => jsonResponse({ data: Array.from({ length: 105 }, (_, index) => ({
    dataRights: 'PUBLIC', dataURI: `mast:JWST/${index}`, productFilename: `product-${index}.fits`,
  })) });
  const result = await getPublicJwstProducts('12345', fetcher);
  assert.equal(result.count, 100);
  assert.equal(result.totalPublic, 105);
  assert.equal(result.truncated, true);
  assert.equal(result.products.length, 100);
});

test('does not count restricted or incomplete rows in the public product total', async () => {
  const fetcher: typeof fetch = async () => jsonResponse({ data: [
    { dataRights: 'PUBLIC', dataURI: 'mast:JWST/public.fits', productFilename: 'public.fits' },
    { dataRights: 'EXCLUSIVE', dataURI: 'mast:JWST/private.fits', productFilename: 'private.fits' },
    { dataRights: 'PUBLIC', productFilename: 'missing-uri.fits' },
  ] });
  const result = await getPublicJwstProducts('12345', fetcher);
  assert.equal(result.totalPublic, 1);
  assert.equal(result.truncated, false);
});

test('rejects malformed MAST observation IDs before making a request', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls += 1; return jsonResponse({ data: [] }); };
  await assert.rejects(() => getPublicJwstProducts('../123', fetcher), MastSearchError);
  await assert.rejects(() => getPublicJwstProducts('0', fetcher), MastSearchError);
  assert.equal(calls, 0);
});

test('fetches a bounded FITS header only after verifying the product is public', async () => {
  let calls = 0;
  const header = new Uint8Array(2880);
  const cards = ["SIMPLE  =                    T", "BITPIX  =                  -32", "NAXIS   =                    2", "NAXIS1  =                 1024", "NAXIS2  =                  512", "TELESCOP= 'JWST'", 'END'];
  cards.forEach((card, index) => header.set(new TextEncoder().encode(card.padEnd(80)), index * 80));
  const fetcher: typeof fetch = async (input, init) => {
    calls += 1;
    if (calls === 1) return jsonResponse({ data: [{ dataRights: 'PUBLIC', dataURI: 'mast:JWST/product1', productFilename: 'jw01234_x1.fits', productType: 'SCIENCE', productSubGroupDescription: 'X1D', calib_level: 3, size: 2880 }] });
    assert.match(String(input), /^https:\/\/mast\.stsci\.edu\/api\/v0\.1\/Download\/file\?/);
    assert.equal(new Headers(init?.headers).get('range'), 'bytes=0-65535');
    return new Response(header, { status: 206, headers: { 'Content-Range': 'bytes 0-2879/2880' } });
  };
  const result = await getPublicFitsHeaderPreview('12345', '0', fetcher);
  assert.equal(result.dataRights, 'PUBLIC');
  assert.equal(result.preview.metadata.TELESCOP, 'JWST');
  assert.equal(calls, 2);
});

test('refuses full-file responses instead of downloading an unbounded FITS file', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls += 1;
    if (calls === 1) return jsonResponse({ data: [{ dataRights: 'PUBLIC', dataURI: 'mast:JWST/product1', productFilename: 'jw01234_x1.fits' }] });
    return new Response(new Uint8Array(10), { status: 200 });
  };
  await assert.rejects(() => getPublicFitsHeaderPreview('12345', '0', fetcher), /bounded range request/);
});
test('rejects a MAST byte range that exceeds the 64 KiB FITS preview ceiling', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls += 1;
    if (calls === 1) return jsonResponse({ data: [{ dataRights: 'PUBLIC', dataURI: 'mast:JWST/product1', productFilename: 'jw01234_x1.fits' }] });
    return new Response(new Uint8Array(1), {
      status: 206,
      headers: { 'Content-Range': 'bytes 0-65536/100000' },
    });
  };
  await assert.rejects(
    () => getPublicFitsHeaderPreview('12345', '0', fetcher),
    (error: unknown) => error instanceof MastSearchError && /outside the preview limit/.test(error.message)
  );
});

test('returns a bounded grayscale preview from a public SCI image extension', async () => {
  const file = new Uint8Array(8640);
  const writeHeader = (offset: number, cards: string[]) => {
    const block = new Uint8Array(2880);
    cards.forEach((card, index) => block.set(new TextEncoder().encode(card.padEnd(80, ' ')), index * 80));
    file.set(block, offset);
  };
  writeHeader(0, [
    'SIMPLE  =                    T',
    'BITPIX  =                    8',
    'NAXIS   =                    0',
    'EXTEND  =                    T',
    'END',
  ]);
  writeHeader(2880, [
    "XTENSION= 'IMAGE   '",
    'BITPIX  =                   16',
    'NAXIS   =                    2',
    'NAXIS1  =                    2',
    'NAXIS2  =                    2',
    'PCOUNT  =                    0',
    'GCOUNT  =                    1',
    "EXTNAME = 'SCI     '",
    "BUNIT   = 'MJy/sr  '",
    'END',
  ]);
  file.set(new Uint8Array([0, 0, 0, 1, 0, 2, 0, 3]), 5760);

  let calls = 0;
  const fetcher: typeof fetch = async (input, init) => {
    calls += 1;
    if (init?.body) {
      return jsonResponse({ data: [{
        dataRights: 'PUBLIC',
        dataURI: 'mast:JWST/science-product',
        productFilename: 'jw01234_nircam_science.fits',
        productType: 'SCIENCE',
        productSubGroupDescription: 'CAL',
        calib_level: 2,
        size: file.byteLength,
      }] });
    }
    const range = new Headers(init?.headers).get('range') || '';
    const match = /^bytes=(\d+)-(\d+)$/.exec(range);
    assert.ok(match, 'a bounded Range header must be sent');
    const start = Number(match[1]);
    const requestedEnd = Number(match[2]);
    const end = Math.min(requestedEnd, file.byteLength - 1);
    const bytes = file.slice(start, end + 1);
    return new Response(bytes, {
      status: 206,
      headers: { 'Content-Range': `bytes ${start}-${end}/${file.byteLength}` },
    });
  };

  const result = await getPublicFitsImagePreview('12345', '0', fetcher);
  assert.equal(calls, 4);
  assert.equal(result.dataRights, 'PUBLIC');
  assert.equal(result.image.extensionName, 'SCI');
  assert.equal(result.image.width, 2);
  assert.equal(result.image.height, 2);
  assert.equal(result.image.minimum, 0);
  assert.equal(result.image.maximum, 3);
  assert.deepEqual(Array.from(Buffer.from(result.image.grayscaleBase64, 'base64')), [0, 85, 170, 255]);
  assert.match(result.displayNotice, /not calibrated scientific analysis/);
});


test('extracts wavelength, flux, uncertainty and DQ from a public JWST X1D SCI table', async () => {
  const file = new Uint8Array(8640);
  const writeHeader = (offset: number, cards: string[]) => {
    const block = new Uint8Array(2880);
    cards.forEach((card, index) => block.set(new TextEncoder().encode(card.padEnd(80, ' ')), index * 80));
    file.set(block, offset);
  };
  writeHeader(0, ['SIMPLE  =                    T', 'BITPIX  =                    8', 'NAXIS   =                    0', 'EXTEND  =                    T', 'END']);
  writeHeader(2880, [
    "XTENSION= 'BINTABLE'", 'BITPIX  =                    8', 'NAXIS   =                    2',
    'NAXIS1  =                   28', 'NAXIS2  =                    2', 'PCOUNT  =                    0',
    'GCOUNT  =                    1', 'TFIELDS =                    4', "EXTNAME = 'SCI'",
    "TTYPE1  = 'WAVELENGTH'", "TFORM1  = '1D'", "TUNIT1  = 'um'",
    "TTYPE2  = 'FLUX'", "TFORM2  = '1D'", "TUNIT2  = 'Jy'",
    "TTYPE3  = 'ERROR'", "TFORM3  = '1D'", "TUNIT3  = 'Jy'",
    "TTYPE4  = 'DQ'", "TFORM4  = '1J'", 'END',
  ]);
  const view = new DataView(file.buffer);
  [[1.25, 10.5, 0.5, 0], [1.5, 12.5, 0.75, 2]].forEach((row, index) => {
    const base = 5760 + index * 28;
    view.setFloat64(base, row[0], false);
    view.setFloat64(base + 8, row[1], false);
    view.setFloat64(base + 16, row[2], false);
    view.setInt32(base + 24, row[3], false);
  });

  const fetcher: typeof fetch = async (input, init) => {
    if (init?.body) return jsonResponse({ data: [{
      dataRights: 'PUBLIC', dataURI: 'mast:JWST/x1d', productFilename: 'jw01234_x1d.fits', size: file.byteLength,
    }] });
    const match = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('range') || '');
    assert.ok(match);
    const start = Number(match[1]);
    const end = Math.min(Number(match[2]), file.byteLength - 1);
    return new Response(file.slice(start, end + 1), {
      status: 206,
      headers: { 'Content-Range': `bytes ${start}-${end}/${file.byteLength}` },
    });
  };
  const result = await getPublicFitsSpectrumPreview('12345', '0', fetcher);
  assert.equal(result.spectrum.rowCount, 2);
  assert.equal(result.spectrum.wavelengthUnit, 'um');
  assert.equal(result.spectrum.fluxUnit, 'Jy');
  assert.deepEqual(result.spectrum.points[0], { wavelength: 1.25, flux: 10.5, uncertainty: 0.5, dataQuality: 0 });
  assert.match(result.displayNotice, /public JWST X1D/);
});

test('rejects non-X1D products for spectrum extraction', async () => {
  const fetcher: typeof fetch = async () => jsonResponse({ data: [{
    dataRights: 'PUBLIC', dataURI: 'mast:JWST/image', productFilename: 'jw01234_image.fits',
  }] });
  await assert.rejects(() => getPublicFitsSpectrumPreview('12345', '0', fetcher), /X1D/);
});
