import type { ParsedFitsHduHeader } from './fits-image';

export const FITS_TABLE_DATA_LIMIT_BYTES = 8 * 1024 * 1024;
export const FITS_TABLE_MAX_ROWS = 200_000;

export interface FitsSpectrumPoint {
  wavelength: number;
  flux: number;
  uncertainty: number | null;
  dataQuality: number | null;
}
export interface FitsSpectrum {
  extensionName: string | null;
  wavelengthUnit: string | null;
  fluxUnit: string | null;
  rowCount: number;
  points: FitsSpectrumPoint[];
  columns: { wavelength: string; flux: string; uncertainty: string | null; dataQuality: string | null };
  qualitySummary: { flaggedRows: number; unflaggedRows: number; missingFlags: number; flagCounts: Record<string, number> };
}

type Column = { name: string; unit: string | null; offset: number; width: number; code: string; scale: number; zero: number };

function columnFormat(value: unknown): { repeat: number; code: string; width: number } {
  if (typeof value !== 'string') throw new Error('FITS table column format is missing.');
  const match = /^(\d*)([BIJKED])$/i.exec(value.trim());
  if (!match) throw new Error('FITS table uses an unsupported column format.');
  const repeat = match[1] ? Number(match[1]) : 1;
  const code = match[2].toUpperCase();
  const bytes: Record<string, number> = { B: 1, I: 2, J: 4, K: 8, E: 4, D: 8 };
  const width = repeat * bytes[code];
  if (!Number.isSafeInteger(repeat) || repeat !== 1) throw new Error('Only scalar FITS spectrum columns are supported.');
  return { repeat, code, width };
}

function readScalar(view: DataView, offset: number, code: string): number {
  switch (code) {
    case 'B': return view.getUint8(offset);
    case 'I': return view.getInt16(offset, false);
    case 'J': return view.getInt32(offset, false);
    case 'K': {
      const value = view.getBigInt64(offset, false);
      const number = Number(value);
      return Number.isSafeInteger(number) ? number : Number.NaN;
    }
    case 'E': return view.getFloat32(offset, false);
    case 'D': return view.getFloat64(offset, false);
    default: return Number.NaN;
  }
}

/** Decode a bounded scalar-column FITS BINTABLE spectrum (e.g. JWST x1d SCI). */
export function parseFitsBinarySpectrum(data: Uint8Array, hdu: ParsedFitsHduHeader): FitsSpectrum {
  const values = hdu.values;
  if (String(values.XTENSION || '').trim().toUpperCase() !== 'BINTABLE' || hdu.naxis !== 2) {
    throw new Error('Selected FITS extension is not a binary table.');
  }
  const rowWidth = Number(values.NAXIS1);
  const rowCount = Number(values.NAXIS2);
  const fieldCount = Number(values.TFIELDS);
  if (!Number.isSafeInteger(rowWidth) || rowWidth < 1 ||
      !Number.isSafeInteger(rowCount) || rowCount < 1 || rowCount > FITS_TABLE_MAX_ROWS ||
      !Number.isSafeInteger(fieldCount) || fieldCount < 1 || fieldCount > 128 ||
      rowWidth * rowCount !== data.byteLength || data.byteLength > FITS_TABLE_DATA_LIMIT_BYTES) {
    throw new Error('FITS binary table dimensions exceed supported bounds or do not match its data.');
  }

  const columns: Column[] = [];
  let offset = 0;
  for (let index = 1; index <= fieldCount; index += 1) {
    const name = String(values[`TTYPE${index}`] || '').trim().toUpperCase();
    const form = columnFormat(values[`TFORM${index}`]);
    const unitValue = values[`TUNIT${index}`];
    const scaleValue = Number(values[`TSCAL${index}`] ?? 1);
    const zeroValue = Number(values[`TZERO${index}`] ?? 0);
    if (!name || !Number.isFinite(scaleValue) || !Number.isFinite(zeroValue)) {
      throw new Error('FITS binary table column metadata is invalid.');
    }
    columns.push({
      name, unit: typeof unitValue === 'string' ? unitValue.trim() : null,
      offset, width: form.width, code: form.code, scale: scaleValue, zero: zeroValue,
    });
    offset += form.width;
  }
  if (offset > rowWidth) throw new Error('FITS binary table column definitions exceed the row width.');

  const find = (names: string[]) => columns.find((column) => names.includes(column.name));
  const wavelength = find(['WAVELENGTH', 'WAVE']);
  const flux = find(['FLUX', 'SURF_BRIGHT']);
  const uncertainty = find(['ERROR', 'FLUX_ERROR', 'ERR']);
  const dataQuality = find(['DQ', 'DATA_QUALITY']);
  if (!wavelength || !flux) throw new Error('FITS spectrum requires WAVELENGTH and FLUX columns.');
  if (!['D', 'E'].includes(wavelength.code) || !['D', 'E'].includes(flux.code)) {
    throw new Error('WAVELENGTH and FLUX must use floating-point FITS columns.');
  }
  if (uncertainty && !['D', 'E'].includes(uncertainty.code)) {
    throw new Error('FITS uncertainty column must use a floating-point format.');
  }
  if (dataQuality && !['B', 'I', 'J', 'K'].includes(dataQuality.code)) {
    throw new Error('FITS data-quality column must use an integer format.');
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const points: FitsSpectrumPoint[] = [];
  const flagCounts: Record<string, number> = {};
  let flaggedRows = 0;
  let unflaggedRows = 0;
  let missingFlags = 0;
  for (let row = 0; row < rowCount; row += 1) {
    const base = row * rowWidth;
    const read = (column: Column) => readScalar(view, base + column.offset, column.code) * column.scale + column.zero;
    const wave = read(wavelength);
    const intensity = read(flux);
    if (!Number.isFinite(wave) || !Number.isFinite(intensity)) continue;
    const error = uncertainty ? read(uncertainty) : Number.NaN;
    const dq = dataQuality ? read(dataQuality) : Number.NaN;
    if (!dataQuality || !Number.isSafeInteger(dq)) missingFlags += 1;
    else {
      const key = String(dq);
      flagCounts[key] = (flagCounts[key] || 0) + 1;
      if (dq === 0) unflaggedRows += 1;
      else flaggedRows += 1;
    }
    points.push({
      wavelength: wave,
      flux: intensity,
      uncertainty: Number.isFinite(error) ? error : null,
      dataQuality: Number.isSafeInteger(dq) ? dq : null,
    });
  }
  if (points.length < 2) throw new Error('FITS spectrum contains fewer than two finite wavelength/flux samples.');
  return {
    extensionName: hdu.extensionName,
    wavelengthUnit: wavelength.unit,
    fluxUnit: flux.unit,
    rowCount: points.length,
    points,
    columns: { wavelength: wavelength.name, flux: flux.name, uncertainty: uncertainty?.name || null, dataQuality: dataQuality?.name || null },
    qualitySummary: { flaggedRows, unflaggedRows, missingFlags, flagCounts },
  };
}
