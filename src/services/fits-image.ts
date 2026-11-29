import { fitsTanPixelToWorld, type FitsSkyCoordinate } from './fits-wcs';

export type FitsCardValue = string | number | boolean;

export interface ParsedFitsHduHeader {
  headerBytes: number;
  values: Record<string, FitsCardValue>;
  dataBytes: number;
  bitpix: number;
  naxis: number;
  width: number | null;
  height: number | null;
  extensionName: string | null;
}

const FITS_BLOCK_BYTES = 2880;
const FITS_CARD_BYTES = 80;
export const FITS_HDU_HEADER_LIMIT_BYTES = 64 * 1024;
export const FITS_IMAGE_DATA_LIMIT_BYTES = 32 * 1024 * 1024;
export const FITS_IMAGE_PREVIEW_MAX_DIMENSION = 512;

function parseCardValue(raw: string): FitsCardValue {
  const value = raw.trim();
  if (value.startsWith("'")) {
    let result = '';
    for (let i = 1; i < value.length; i += 1) {
      if (value[i] === "'") {
        if (value[i + 1] === "'") {
          result += "'";
          i += 1;
          continue;
        }
        break;
      }
      result += value[i];
    }
    return result.trim();
  }
  const token = value.split('/')[0].trim();
  if (token === 'T') return true;
  if (token === 'F') return false;
  const numeric = Number(token.replace(/[dD]/, 'E'));
  return token !== '' && Number.isFinite(numeric) ? numeric : token;
}

/** Parse one FITS HDU header from a bounded byte-range response. */
export function parseFitsHduHeader(input: Uint8Array): ParsedFitsHduHeader {
  if (input.byteLength === 0 || input.byteLength > FITS_HDU_HEADER_LIMIT_BYTES) {
    throw new Error('FITS HDU header must be between 1 byte and 64 KiB.');
  }
  const decoder = new TextDecoder('ascii');
  const values: Record<string, FitsCardValue> = {};
  const cardCount = Math.floor(input.byteLength / FITS_CARD_BYTES);
  let endCard = -1;

  for (let index = 0; index < cardCount; index += 1) {
    const card = decoder.decode(input.subarray(index * FITS_CARD_BYTES, (index + 1) * FITS_CARD_BYTES));
    const key = card.slice(0, 8).trim();
    if (key === 'END') {
      endCard = index;
      break;
    }
    if (key && card[8] === '=' && card[9] === ' ') {
      values[key] = parseCardValue(card.slice(10));
    }
  }

  if (endCard < 0) throw new Error('FITS HDU header is incomplete within the 64 KiB limit.');
  const headerBytes = Math.ceil(((endCard + 1) * FITS_CARD_BYTES) / FITS_BLOCK_BYTES) * FITS_BLOCK_BYTES;
  if (input.byteLength < headerBytes) throw new Error('FITS HDU header padding is incomplete.');

  const bitpix = Number(values.BITPIX);
  const naxis = Number(values.NAXIS);
  if (!Number.isInteger(bitpix) || ![8, 16, 32, 64, -32, -64].includes(bitpix)) {
    throw new Error('FITS HDU has an unsupported BITPIX value.');
  }
  if (!Number.isInteger(naxis) || naxis < 0 || naxis > 9) {
    throw new Error('FITS HDU has an invalid NAXIS value.');
  }

  let elements = naxis === 0 ? 0 : 1;
  for (let axis = 1; axis <= naxis; axis += 1) {
    const length = Number(values[`NAXIS${axis}`]);
    if (!Number.isSafeInteger(length) || length < 0) throw new Error('FITS HDU contains an invalid axis length.');
    elements *= length;
    if (!Number.isSafeInteger(elements)) throw new Error('FITS HDU data size exceeds safe integer limits.');
  }
  const pcount = Number(values.PCOUNT ?? 0);
  const gcount = Number(values.GCOUNT ?? 1);
  if (!Number.isSafeInteger(pcount) || pcount < 0 || !Number.isSafeInteger(gcount) || gcount < 1) {
    throw new Error('FITS HDU contains invalid PCOUNT or GCOUNT values.');
  }
  const dataBytes = (elements + pcount) * gcount * (Math.abs(bitpix) / 8);
  if (!Number.isSafeInteger(dataBytes) || dataBytes < 0) throw new Error('FITS HDU data size is invalid.');

  return {
    headerBytes,
    values,
    dataBytes,
    bitpix,
    naxis,
    width: naxis === 2 ? Number(values.NAXIS1) : null,
    height: naxis === 2 ? Number(values.NAXIS2) : null,
    extensionName: typeof values.EXTNAME === 'string' ? values.EXTNAME.trim().toUpperCase() : null,
  };
}

function readFitsNumber(view: DataView, index: number, bitpix: number): number {
  const offset = index * (Math.abs(bitpix) / 8);
  switch (bitpix) {
    case 8: return view.getUint8(offset);
    case 16: return view.getInt16(offset, false);
    case 32: return view.getInt32(offset, false);
    case -32: return view.getFloat32(offset, false);
    case -64: return view.getFloat64(offset, false);
    default: throw new Error('This FITS BITPIX type is not supported for image previews.');
  }
}

export interface FitsImagePreviewPixels {
  width: number;
  height: number;
  previewWidth: number;
  previewHeight: number;
  bitpix: number;
  bunit: string | null;
  extensionName: string | null;
  minimum: number;
  maximum: number;
  stretch: 'linear-minmax';
  grayscaleBase64: string;
  bytesRead: number;
  wcs: Record<string, FitsCardValue>;
  centerSkyCoordinate: FitsSkyCoordinate | null;
}

/**
 * Create a small 8-bit grayscale preview from a bounded 2D FITS image HDU.
 * Values are scaled using BSCALE/BZERO and linearly stretched for display only.
 */
export function createFitsImagePreview(
  pixelBytes: Uint8Array,
  hdu: ParsedFitsHduHeader
): FitsImagePreviewPixels {
  const { bitpix, width, height, dataBytes, values } = hdu;
  if (hdu.naxis !== 2 || !width || !height || !Number.isSafeInteger(width * height)) {
    throw new Error('Only two-dimensional FITS image HDUs can be previewed.');
  }
  if (![8, 16, 32, -32, -64].includes(bitpix)) {
    throw new Error('This FITS BITPIX type is not supported for image previews.');
  }
  if (dataBytes > FITS_IMAGE_DATA_LIMIT_BYTES || pixelBytes.byteLength !== dataBytes) {
    throw new Error('FITS image data exceeds the bounded preview size or is incomplete.');
  }

  const pixelCount = width * height;
  const bytesPerPixel = Math.abs(bitpix) / 8;
  if (pixelCount * bytesPerPixel !== pixelBytes.byteLength) {
    throw new Error('FITS image dimensions do not match the returned pixel data.');
  }

  const view = new DataView(pixelBytes.buffer, pixelBytes.byteOffset, pixelBytes.byteLength);
  const scale = Number(values.BSCALE ?? 1);
  const zero = Number(values.BZERO ?? 0);
  if (!Number.isFinite(scale) || !Number.isFinite(zero)) throw new Error('FITS image scaling metadata is invalid.');

  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < pixelCount; index += 1) {
    const value = readFitsNumber(view, index, bitpix) * scale + zero;
    if (!Number.isFinite(value)) continue;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) throw new Error('FITS image contains no finite pixel values.');

  const previewWidth = Math.min(FITS_IMAGE_PREVIEW_MAX_DIMENSION, width);
  const previewHeight = Math.min(FITS_IMAGE_PREVIEW_MAX_DIMENSION, height);
  const grayscale = new Uint8Array(previewWidth * previewHeight);
  const span = maximum - minimum || 1;

  for (let y = 0; y < previewHeight; y += 1) {
    const sourceY = Math.min(height - 1, Math.floor((y + 0.5) * height / previewHeight));
    for (let x = 0; x < previewWidth; x += 1) {
      const sourceX = Math.min(width - 1, Math.floor((x + 0.5) * width / previewWidth));
      const sourceIndex = sourceY * width + sourceX;
      const value = readFitsNumber(view, sourceIndex, bitpix) * scale + zero;
      const normalized = Number.isFinite(value) ? (value - minimum) / span : 0;
      grayscale[y * previewWidth + x] = Math.max(0, Math.min(255, Math.round(normalized * 255)));
    }
  }

  const wcsKeys = ['CTYPE1', 'CTYPE2', 'CUNIT1', 'CUNIT2', 'CRVAL1', 'CRVAL2', 'CRPIX1', 'CRPIX2', 'CDELT1', 'CDELT2', 'CD1_1', 'CD1_2', 'CD2_1', 'CD2_2', 'PC1_1', 'PC1_2', 'PC2_1', 'PC2_2'];
  const wcs: Record<string, FitsCardValue> = {};
  for (const key of wcsKeys) if (values[key] !== undefined) wcs[key] = values[key];

  return {
    width,
    height,
    previewWidth,
    previewHeight,
    bitpix,
    bunit: typeof values.BUNIT === 'string' ? values.BUNIT : null,
    extensionName: hdu.extensionName,
    minimum,
    maximum,
    stretch: 'linear-minmax',
    grayscaleBase64: Buffer.from(grayscale).toString('base64'),
    bytesRead: pixelBytes.byteLength,
    wcs,
    centerSkyCoordinate: fitsTanPixelToWorld((width + 1) / 2, (height + 1) / 2, wcs),
  };
}
