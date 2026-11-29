export interface PublicJwstObservation {
  obsid: number | string | null;
  obs_id: string | null;
  target_name: string | null;
  instrument_name: string | null;
  filters: string | null;
  dataproduct_type: string | null;
  t_min: number | null;
  t_max: number | null;
  proposal_id: string | number | null;
  proposal_pi: string | null;
  calib_level: number | null;
  dataRights: string | null;
  s_ra: number | null;
  s_dec: number | null;
}

export interface PublicJwstSearchResult {
  source: 'MAST / Space Telescope Science Institute';
  queriedAt: string;
  target: string;
  canonicalName: string;
  coordinates: { raDeg: number; decDeg: number };
  radiusArcsec: number;
  count: number;
  observations: PublicJwstObservation[];
}

type MastRecord = Record<string, unknown>;

export class MastSearchError extends Error {
  public readonly expose = true;
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'MastSearchError';
  }
}

const MAST_INVOKE_URL = 'https://mast.stsci.edu/api/v0/invoke';
const SEARCH_RADIUS_DEG = 0.02;
const RESULT_LIMIT = 25;

function textOrNull(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeObservation(row: MastRecord): PublicJwstObservation {
  return {
    obsid: textOrNull(row.obsid) ?? numberOrNull(row.obsid),
    obs_id: textOrNull(row.obs_id),
    target_name: textOrNull(row.target_name),
    instrument_name: textOrNull(row.instrument_name),
    filters: textOrNull(row.filters),
    dataproduct_type: textOrNull(row.dataproduct_type),
    t_min: numberOrNull(row.t_min),
    t_max: numberOrNull(row.t_max),
    proposal_id: textOrNull(row.proposal_id) ?? numberOrNull(row.proposal_id),
    proposal_pi: textOrNull(row.proposal_pi),
    calib_level: numberOrNull(row.calib_level),
    dataRights: textOrNull(row.dataRights),
    s_ra: numberOrNull(row.s_ra),
    s_dec: numberOrNull(row.s_dec),
  };
}

async function mastRequest(
  request: Record<string, unknown>,
  fetcher: typeof fetch
): Promise<MastRecord> {
  let response: Response;
  try {
    response = await fetcher(MAST_INVOKE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'User-Agent': 'AetherOS-JWST/0.1 (public MAST archive search)',
      },
      body: new URLSearchParams({ request: JSON.stringify(request) }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new MastSearchError('The MAST archive request timed out. Please try again.', 504);
    }
    throw new MastSearchError('The MAST archive is temporarily unreachable. Please try again.', 502);
  }

  if (!response.ok) {
    throw new MastSearchError('The MAST archive could not complete the search.', 502);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new MastSearchError('The MAST archive returned an unreadable response.', 502);
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new MastSearchError('The MAST archive returned an unexpected response.', 502);
  }

  const record = payload as MastRecord;
  if (String(record.status || '').toUpperCase() === 'ERROR') {
    throw new MastSearchError('The MAST archive rejected the search request.', 502);
  }
  return record;
}

export async function searchPublicJwstObservations(
  targetInput: unknown,
  fetcher: typeof fetch = fetch
): Promise<PublicJwstSearchResult> {
  if (typeof targetInput !== 'string') {
    throw new MastSearchError('Enter an astronomical target name.', 400);
  }
  const target = targetInput.trim().replace(/\s+/g, ' ');
  if (!target || target.length > 100 || /[\u0000-\u001f<>]/.test(target)) {
    throw new MastSearchError('Enter a valid target name (1–100 characters).', 400);
  }

  const resolved = await mastRequest({
    service: 'Mast.Name.Lookup',
    params: { input: target, format: 'json' },
    format: 'json',
    timeout: 15,
  }, fetcher);

  const coordinates = Array.isArray(resolved.resolvedCoordinate)
    ? resolved.resolvedCoordinate as MastRecord[]
    : [];
  const first = coordinates[0];
  const raDeg = numberOrNull(first?.ra);
  const decDeg = numberOrNull(first?.decl);
  if (!first || raDeg === null || decDeg === null || decDeg < -90 || decDeg > 90) {
    throw new MastSearchError('MAST could not resolve that target name. Try a catalogue name such as M31, M42, or NGC 1300.', 404);
  }

  const archive = await mastRequest({
    service: 'Mast.Caom.Filtered.Position',
    params: {
      columns: '*',
      filters: [{ paramName: 'obs_collection', values: ['JWST'] }],
      position: `${raDeg}, ${decDeg}, ${SEARCH_RADIUS_DEG}`,
    },
    format: 'json',
    pagesize: RESULT_LIMIT,
    page: 1,
    removenullcolumns: true,
    timeout: 20,
  }, fetcher);

  const rows = Array.isArray(archive.data) ? archive.data as MastRecord[] : [];
  // Only surface records explicitly marked PUBLIC; never expose exclusive-access rows.
  const publicRows = rows.filter((row) => String(row.dataRights || '').toUpperCase() === 'PUBLIC');
  const observations = publicRows.slice(0, RESULT_LIMIT).map(normalizeObservation);
  return {
    source: 'MAST / Space Telescope Science Institute',
    queriedAt: new Date().toISOString(),
    target,
    canonicalName: textOrNull(first.canonicalName) || target,
    coordinates: { raDeg, decDeg },
    radiusArcsec: SEARCH_RADIUS_DEG * 3600,
    count: observations.length,
    observations,
  };
}

export interface PublicJwstProduct {
  dataURI: string;
  productFilename: string;
  productType: string | null;
  productSubGroupDescription: string | null;
  calib_level: number | null;
  dataRights: 'PUBLIC';
  size: number | null;
}

export interface PublicJwstProductsResult {
  source: 'MAST / Space Telescope Science Institute';
  queriedAt: string;
  obsid: number;
  count: number;
  totalPublic: number;
  truncated: boolean;
  products: PublicJwstProduct[];
}

/** Return only product rows explicitly marked PUBLIC. Files remain hosted by MAST. */
export async function getPublicJwstProducts(
  obsidInput: unknown,
  fetcher: typeof fetch = fetch
): Promise<PublicJwstProductsResult> {
  const raw = typeof obsidInput === 'string' ? obsidInput.trim() : String(obsidInput ?? '');
  if (!/^\d{1,15}$/.test(raw) || Number(raw) <= 0 || !Number.isSafeInteger(Number(raw))) {
    throw new MastSearchError('A valid MAST observation ID is required.', 400);
  }
  const obsid = Number(raw);
  const response = await mastRequest({
    service: 'Mast.Caom.Products',
    params: { obsid },
    format: 'json',
    timeout: 20,
  }, fetcher);
  const rows = Array.isArray(response.data) ? response.data as MastRecord[] : [];
  const publicRows = rows
    .filter((row) => String(row.dataRights || '').toUpperCase() === 'PUBLIC')
    .filter((row) => typeof row.dataURI === 'string' && row.dataURI.length > 0);
  const products = publicRows.slice(0, 100)
    .map((row): PublicJwstProduct => ({
      dataURI: String(row.dataURI),
      productFilename: textOrNull(row.productFilename) || 'MAST product',
      productType: textOrNull(row.productType),
      productSubGroupDescription: textOrNull(row.productSubGroupDescription),
      calib_level: numberOrNull(row.calib_level),
      dataRights: 'PUBLIC',
      size: numberOrNull(row.size),
    }));
  return { source: 'MAST / Space Telescope Science Institute', queriedAt: new Date().toISOString(), obsid, count: products.length, totalPublic: publicRows.length, truncated: publicRows.length > products.length, products };
}

import { parseFitsHeader, FITS_HEADER_PREVIEW_LIMIT_BYTES } from './fits.js';
import { readResponseBytesBounded } from './bounded-response.js';
import { parseFitsHduHeader, createFitsImagePreview, FITS_HDU_HEADER_LIMIT_BYTES, FITS_IMAGE_DATA_LIMIT_BYTES } from './fits-image.js';
import { parseFitsBinarySpectrum, FITS_TABLE_DATA_LIMIT_BYTES, type FitsSpectrum } from './fits-bintable.js';

export interface PublicFitsHeaderResult {
  source: 'MAST / Space Telescope Science Institute';
  obsid: number;
  productFilename: string;
  productType: string | null;
  productSubGroupDescription: string | null;
  calib_level: number | null;
  dataRights: 'PUBLIC';
  preview: ReturnType<typeof parseFitsHeader>;
}

/** Fetch only the first bounded FITS header range for a verified public product. */
export async function getPublicFitsHeaderPreview(
  obsidInput: unknown,
  productIndexInput: unknown,
  fetcher: typeof fetch = fetch
): Promise<PublicFitsHeaderResult> {
  const products = await getPublicJwstProducts(obsidInput, fetcher);
  const rawIndex = typeof productIndexInput === 'string' ? productIndexInput.trim() : String(productIndexInput ?? '');
  if (!/^\d{1,2}$/.test(rawIndex)) throw new MastSearchError('A valid product index is required.', 400);
  const product = products.products[Number(rawIndex)];
  if (!product) throw new MastSearchError('The requested public product was not found.', 404);
  if (!/\.fits$/i.test(product.productFilename)) {
    throw new MastSearchError('Header preview currently supports uncompressed .fits products only. Download compressed products from MAST.', 415);
  }
  const downloadUrl = new URL('https://mast.stsci.edu/api/v0.1/Download/file');
  downloadUrl.searchParams.set('uri', product.dataURI);
  let response: Response;
  try {
    response = await fetcher(downloadUrl, {
      headers: { Range: 'bytes=0-' + (FITS_HEADER_PREVIEW_LIMIT_BYTES - 1), Accept: 'application/fits, application/octet-stream' },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new MastSearchError('The MAST FITS header download is temporarily unavailable.', 502);
  }
  if (response.status !== 206) {
    throw new MastSearchError('MAST did not honour the bounded range request; the full FITS file was not downloaded.', 502);
  }
  const contentRange = response.headers.get('content-range') || '';
  const rangeMatch = /^bytes 0-(\d+)\/(\d+)$/i.exec(contentRange);
  if (!rangeMatch) {
    throw new MastSearchError('MAST returned an invalid FITS byte range.', 502);
  }
  const rangeEnd = Number(rangeMatch[1]);
  const fileSize = Number(rangeMatch[2]);
  if (!Number.isSafeInteger(rangeEnd) || !Number.isSafeInteger(fileSize) ||
      rangeEnd >= FITS_HEADER_PREVIEW_LIMIT_BYTES || fileSize <= rangeEnd) {
    throw new MastSearchError('MAST returned a FITS byte range outside the preview limit.', 502);
  }
  let buffer: Uint8Array;
  try {
    buffer = await readResponseBytesBounded(response, FITS_HEADER_PREVIEW_LIMIT_BYTES);
  } catch {
    throw new MastSearchError('MAST returned an oversized FITS header response.', 502);
  }
  if (buffer.byteLength === 0) {
    throw new MastSearchError('MAST returned an empty FITS header response.', 502);
  }
  try {
    return {
      source: 'MAST / Space Telescope Science Institute',
      obsid: products.obsid,
      productFilename: product.productFilename,
      productType: product.productType,
      productSubGroupDescription: product.productSubGroupDescription,
      calib_level: product.calib_level,
      dataRights: 'PUBLIC',
      preview: parseFitsHeader(buffer),
    };
  } catch {
    throw new MastSearchError('The selected MAST product did not contain a readable FITS header.', 422);
  }
}

export interface PublicFitsImagePreviewResult {
  source: 'MAST / Space Telescope Science Institute';
  obsid: number;
  productFilename: string;
  dataRights: 'PUBLIC';
  displayNotice: string;
  image: ReturnType<typeof createFitsImagePreview>;
}

/** Fetch a public FITS image extension using bounded HTTP byte ranges only. */
export async function getPublicFitsImagePreview(
  obsidInput: unknown,
  productIndexInput: unknown,
  fetcher: typeof fetch = fetch
): Promise<PublicFitsImagePreviewResult> {
  const products = await getPublicJwstProducts(obsidInput, fetcher);
  const rawIndex = typeof productIndexInput === 'string' ? productIndexInput.trim() : String(productIndexInput ?? '');
  if (!/^\d{1,2}$/.test(rawIndex)) throw new MastSearchError('A valid product index is required.', 400);
  const product = products.products[Number(rawIndex)];
  if (!product) throw new MastSearchError('The requested public product was not found.', 404);
  if (!/\.fits$/i.test(product.productFilename)) {
    throw new MastSearchError('Pixel preview currently supports uncompressed .fits products only.', 415);
  }

  const downloadUrl = new URL('https://mast.stsci.edu/api/v0.1/Download/file');
  downloadUrl.searchParams.set('uri', product.dataURI);

  const readRange = async (start: number, maxBytes: number) => {
    if (!Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(maxBytes) || maxBytes < 1) {
      throw new MastSearchError('The requested FITS byte range is invalid.', 400);
    }
    const end = start + maxBytes - 1;
    if (!Number.isSafeInteger(end)) throw new MastSearchError('The requested FITS byte range is too large.', 400);
    let response: Response;
    try {
      response = await fetcher(downloadUrl, {
        headers: { Range: `bytes=${start}-${end}`, Accept: 'application/fits, application/octet-stream' },
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new MastSearchError('The MAST FITS range request is temporarily unavailable.', 502);
    }
    if (response.status !== 206) {
      throw new MastSearchError('MAST did not honour the bounded FITS byte-range request.', 502);
    }
    const match = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range') || '');
    if (!match) throw new MastSearchError('MAST returned an invalid FITS byte range.', 502);
    const rangeStart = Number(match[1]);
    const rangeEnd = Number(match[2]);
    const totalBytes = Number(match[3]);
    if (rangeStart !== start || rangeEnd < rangeStart || rangeEnd > end ||
        !Number.isSafeInteger(totalBytes) || totalBytes <= rangeEnd) {
      throw new MastSearchError('MAST returned a FITS byte range outside the requested bounds.', 502);
    }
    let bytes: Uint8Array;
    try {
      bytes = await readResponseBytesBounded(response, maxBytes);
    } catch {
      throw new MastSearchError('MAST returned an oversized FITS range response.', 502);
    }
    if (bytes.byteLength !== rangeEnd - rangeStart + 1) {
      throw new MastSearchError('MAST returned an incomplete FITS range response.', 502);
    }
    return { bytes, totalBytes };
  };

  type Candidate = { header: ReturnType<typeof parseFitsHduHeader>; dataOffset: number };
  let fallback: Candidate | null = null;
  let selected: Candidate | null = null;
  let offset = 0;
  let fileSize = 0;

  for (let hduIndex = 0; hduIndex < 32; hduIndex += 1) {
    const range = await readRange(offset, FITS_HDU_HEADER_LIMIT_BYTES);
    fileSize = range.totalBytes;
    let header: ReturnType<typeof parseFitsHduHeader>;
    try {
      header = parseFitsHduHeader(range.bytes);
    } catch {
      throw new MastSearchError('The FITS product contains an unreadable or oversized HDU header.', 422);
    }
    if (offset === 0 && header.values.SIMPLE !== true) {
      throw new MastSearchError('The selected product does not begin with a standard FITS primary HDU.', 422);
    }

    const extensionType = String(header.values.XTENSION || '').trim().toUpperCase();
    const isImageHdu = header.naxis === 2 && header.width !== null && header.height !== null &&
      header.width > 0 && header.height > 0 && (!extensionType || extensionType === 'IMAGE');
    const candidate = isImageHdu ? { header, dataOffset: offset + header.headerBytes } : null;
    if (candidate && !fallback) fallback = candidate;
    if (candidate && header.extensionName === 'SCI') {
      selected = candidate;
      break;
    }

    const paddedDataBytes = Math.ceil(header.dataBytes / 2880) * 2880;
    const nextOffset = offset + header.headerBytes + paddedDataBytes;
    if (!Number.isSafeInteger(nextOffset) || nextOffset <= offset || nextOffset >= fileSize) break;
    offset = nextOffset;
  }

  selected ||= fallback;
  if (!selected) throw new MastSearchError('No supported two-dimensional image HDU was found in this FITS product.', 415);
  const { header, dataOffset } = selected;
  if (![8, 16, 32, -32, -64].includes(header.bitpix)) {
    throw new MastSearchError('The selected image uses a BITPIX format that is not supported for preview.', 415);
  }
  if (header.dataBytes < 1 || header.dataBytes > FITS_IMAGE_DATA_LIMIT_BYTES) {
    throw new MastSearchError('The selected image data exceeds the 32 MiB preview limit.', 413);
  }
  if (dataOffset + header.dataBytes > fileSize) {
    throw new MastSearchError('The selected image data extends beyond the MAST product size.', 422);
  }

  const pixelRange = await readRange(dataOffset, header.dataBytes);
  if (pixelRange.bytes.byteLength !== header.dataBytes) {
    throw new MastSearchError('MAST returned incomplete image pixel data.', 502);
  }
  let image: ReturnType<typeof createFitsImagePreview>;
  try {
    image = createFitsImagePreview(pixelRange.bytes, header);
  } catch {
    throw new MastSearchError('The selected FITS image data could not be decoded safely.', 422);
  }

  return {
    source: 'MAST / Space Telescope Science Institute',
    obsid: products.obsid,
    productFilename: product.productFilename,
    dataRights: 'PUBLIC',
    displayNotice: 'Bounded grayscale FITS preview with linear min/max stretch. This is a visual preview, not calibrated scientific analysis.',
    image,
  };
}


export interface PublicFitsSpectrumPreviewResult {
  source: 'MAST / Space Telescope Science Institute';
  obsid: number;
  productFilename: string;
  dataRights: 'PUBLIC';
  displayNotice: string;
  spectrum: FitsSpectrum;
}

/** Extract a calibrated 1D spectrum from a public JWST X1D FITS binary table. */
export async function getPublicFitsSpectrumPreview(
  obsidInput: unknown,
  productIndexInput: unknown,
  fetcher: typeof fetch = fetch
): Promise<PublicFitsSpectrumPreviewResult> {
  const products = await getPublicJwstProducts(obsidInput, fetcher);
  const rawIndex = typeof productIndexInput === 'string' ? productIndexInput.trim() : String(productIndexInput ?? '');
  if (!/^\d{1,2}$/.test(rawIndex)) throw new MastSearchError('A valid product index is required.', 400);
  const product = products.products[Number(rawIndex)];
  if (!product) throw new MastSearchError('The requested public product was not found.', 404);
  if (!/\.fits$/i.test(product.productFilename) || !/x1d/i.test(product.productFilename)) {
    throw new MastSearchError('Spectrum preview currently supports uncompressed JWST X1D .fits products only.', 415);
  }

  const url = new URL('https://mast.stsci.edu/api/v0.1/Download/file');
  url.searchParams.set('uri', product.dataURI);
  const readRange = async (start: number, maxBytes: number) => {
    const end = start + maxBytes - 1;
    let response: Response;
    try {
      response = await fetcher(url, {
        headers: { Range: `bytes=${start}-${end}`, Accept: 'application/fits, application/octet-stream' },
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new MastSearchError('The MAST spectrum download is temporarily unavailable.', 502);
    }
    if (response.status !== 206) throw new MastSearchError('MAST did not honour the bounded spectrum byte-range request.', 502);
    const match = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range') || '');
    if (!match) throw new MastSearchError('MAST returned an invalid spectrum byte range.', 502);
    const rangeStart = Number(match[1]), rangeEnd = Number(match[2]), total = Number(match[3]);
    if (rangeStart !== start || rangeEnd < rangeStart || rangeEnd > end || !Number.isSafeInteger(total) || total <= rangeEnd) {
      throw new MastSearchError('MAST returned a spectrum range outside the requested bounds.', 502);
    }
    let bytes: Uint8Array;
    try { bytes = await readResponseBytesBounded(response, maxBytes); }
    catch { throw new MastSearchError('MAST returned an oversized spectrum range.', 502); }
    if (bytes.byteLength !== rangeEnd - rangeStart + 1) throw new MastSearchError('MAST returned an incomplete spectrum range.', 502);
    return { bytes, total };
  };

  let offset = 0;
  let fileSize = 0;
  let selected: { header: ReturnType<typeof parseFitsHduHeader>; dataOffset: number } | null = null;
  for (let index = 0; index < 32; index += 1) {
    const result = await readRange(offset, FITS_HDU_HEADER_LIMIT_BYTES);
    fileSize = result.total;
    let header: ReturnType<typeof parseFitsHduHeader>;
    try { header = parseFitsHduHeader(result.bytes); }
    catch { throw new MastSearchError('The X1D FITS product contains an unreadable or oversized HDU header.', 422); }
    if (offset === 0 && header.values.SIMPLE !== true) throw new MastSearchError('The selected product is not a standard FITS file.', 422);
    const extension = String(header.values.XTENSION || '').trim().toUpperCase();
    if (extension === 'BINTABLE' && header.extensionName === 'SCI') {
      selected = { header, dataOffset: offset + header.headerBytes };
      break;
    }
    const next = offset + header.headerBytes + Math.ceil(header.dataBytes / 2880) * 2880;
    if (!Number.isSafeInteger(next) || next <= offset || next >= fileSize) break;
    offset = next;
  }
  if (!selected) throw new MastSearchError('No SCI binary-table extension was found in this X1D product.', 415);
  if (selected.header.dataBytes < 1 || selected.header.dataBytes > FITS_TABLE_DATA_LIMIT_BYTES ||
      selected.dataOffset + selected.header.dataBytes > fileSize) {
    throw new MastSearchError('The X1D spectrum table exceeds the 8 MiB preview limit.', 413);
  }
  const data = await readRange(selected.dataOffset, selected.header.dataBytes);
  if (data.bytes.byteLength !== selected.header.dataBytes) throw new MastSearchError('The X1D spectrum table is incomplete.', 502);
  let spectrum: FitsSpectrum;
  try { spectrum = parseFitsBinarySpectrum(data.bytes, selected.header); }
  catch (error) {
    throw new MastSearchError(error instanceof Error ? error.message : 'The X1D spectrum could not be decoded.', 422);
  }
  return {
    source: 'MAST / Space Telescope Science Institute',
    obsid: products.obsid,
    productFilename: product.productFilename,
    dataRights: 'PUBLIC',
    displayNotice: 'Extracted from a public JWST X1D SCI binary table. Flux and wavelength units are preserved from FITS column metadata; DQ flags are retained and must be considered before scientific interpretation.',
    spectrum,
  };
}
