export interface FitsHeaderPreview {
  cards: Array<{ key: string; value: string | number | boolean }>;
  metadata: Record<string, string | number | boolean>;
  bytesRead: number;
  truncated: boolean;
}

const BLOCK_SIZE = 2880;
const CARD_SIZE = 80;
const MAX_HEADER_BYTES = 64 * 1024;
const METADATA_KEYS = new Set([
  'SIMPLE', 'XTENSION', 'BITPIX', 'NAXIS', 'NAXIS1', 'NAXIS2', 'NAXIS3', 'NAXIS4', 'EXTEND',
  'BUNIT', 'TELESCOP', 'INSTRUME', 'FILTER', 'DATE-OBS', 'TIME-OBS', 'EXP_TYPE',
  'CAL_VER', 'DATAMODL', 'OBJECT', 'RA_TARG', 'DEC_TARG', 'TARGNAME',
  'CTYPE1', 'CTYPE2', 'CUNIT1', 'CUNIT2', 'CRVAL1', 'CRVAL2', 'CRPIX1', 'CRPIX2',
  'CDELT1', 'CDELT2', 'BMAJ', 'BMIN', 'BPA', 'PHOTFLAM', 'PHOTPLAM', 'BZERO', 'BSCALE'
]);

function parseValue(raw: string): string | number | boolean {
  const value = raw.trim();
  if (value.startsWith("'")) {
    const end = value.indexOf("'", 1);
    return (end >= 0 ? value.slice(1, end) : value.slice(1)).trim();
  }
  if (value === 'T') return true;
  if (value === 'F') return false;
  const numeric = Number(value.replace(/[dD]/, 'E'));
  return value !== '' && Number.isFinite(numeric) ? numeric : value.split('/')[0].trim();
}

/** Parse a bounded FITS primary/extension header block without interpreting image pixels. */
export function parseFitsHeader(input: ArrayBuffer | Uint8Array): FitsHeaderPreview {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_HEADER_BYTES) throw new Error('FITS header response must be between 1 byte and 64 KiB.');
  const decoder = new TextDecoder('ascii');
  const cards: FitsHeaderPreview['cards'] = [];
  const metadata: FitsHeaderPreview['metadata'] = {};
  let foundEnd = false;
  const cardLimit = Math.floor(bytes.byteLength / CARD_SIZE);
  for (let i = 0; i < cardLimit; i += 1) {
    const card = decoder.decode(bytes.subarray(i * CARD_SIZE, (i + 1) * CARD_SIZE));
    const key = card.slice(0, 8).trim();
    if (key === 'END') { foundEnd = true; break; }
    if (!key || card[8] !== '=' || card[9] !== ' ') continue;
    const value = parseValue(card.slice(10));
    cards.push({ key, value });
    if (METADATA_KEYS.has(key)) metadata[key] = value;
  }
  if (!foundEnd) throw new Error('FITS header is incomplete: END card was not found within the 64 KiB preview limit.');
  if (metadata.SIMPLE !== true && metadata.XTENSION === undefined) throw new Error('The downloaded file does not contain a recognised FITS header.');
  return { cards, metadata, bytesRead: bytes.byteLength, truncated: true };
}

export const FITS_HEADER_PREVIEW_LIMIT_BYTES = MAX_HEADER_BYTES;