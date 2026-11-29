export interface IllustrativeFilter {
  name: string;
  centerUm: number;
  widthUm: number;
  instrument: 'NIRCam' | 'MIRI';
}

export const JWST_FILTERS: Record<string, IllustrativeFilter> = {
  F090W: { name: 'F090W', centerUm: 0.90, widthUm: 0.20, instrument: 'NIRCam' },
  F150W: { name: 'F150W', centerUm: 1.50, widthUm: 0.40, instrument: 'NIRCam' },
  F200W: { name: 'F200W', centerUm: 2.00, widthUm: 0.50, instrument: 'NIRCam' },
  F277W: { name: 'F277W', centerUm: 2.77, widthUm: 0.70, instrument: 'NIRCam' },
  F356W: { name: 'F356W', centerUm: 3.56, widthUm: 0.80, instrument: 'NIRCam' },
  F444W: { name: 'F444W', centerUm: 4.44, widthUm: 1.00, instrument: 'NIRCam' },
  F770W: { name: 'F770W', centerUm: 7.70, widthUm: 2.00, instrument: 'MIRI' },
  F1130W: { name: 'F1130W', centerUm: 11.30, widthUm: 1.50, instrument: 'MIRI' },
  F1500W: { name: 'F1500W', centerUm: 15.00, widthUm: 3.00, instrument: 'MIRI' },
};

export const SPECTRUM_MIN_UM = 0.6;
export const SPECTRUM_MAX_UM = 20;

export function wavelengthToPlotFraction(wavelengthUm: number): number {
  if (!Number.isFinite(wavelengthUm)) throw new Error('Wavelength must be finite.');
  return (wavelengthUm - SPECTRUM_MIN_UM) / (SPECTRUM_MAX_UM - SPECTRUM_MIN_UM);
}

/** A deliberately schematic continuum and absorption profile for teaching only. */
export function illustrativeFluxAt(wavelengthUm: number, contrast = 1): number {
  if (!Number.isFinite(wavelengthUm) || wavelengthUm < SPECTRUM_MIN_UM || wavelengthUm > SPECTRUM_MAX_UM) {
    throw new Error('Wavelength is outside the illustrative spectrum range.');
  }
  if (!Number.isFinite(contrast) || contrast < 0 || contrast > 3) {
    throw new Error('Contrast must be between 0 and 3.');
  }
  const x = wavelengthToPlotFraction(wavelengthUm);
  const continuum = 0.58 + 0.22 * Math.exp(-(((wavelengthUm - 2.2) / 5.8) ** 2));
  const absorption = [
    { center: 1.4, width: 0.18, depth: 0.12 },
    { center: 4.3, width: 0.32, depth: 0.24 },
    { center: 15.0, width: 0.85, depth: 0.20 },
  ].reduce((sum, line) => sum + line.depth * Math.exp(-0.5 * ((wavelengthUm - line.center) / line.width) ** 2), 0);
  return Math.max(0.03, Math.min(0.98, continuum - absorption * contrast * (0.5 + x * 0.5)));
}

export function filterEnvelopeAt(wavelengthUm: number, filterName: string): number {
  const filter = JWST_FILTERS[filterName];
  if (!filter || !Number.isFinite(wavelengthUm)) return 0;
  const sigma = filter.widthUm / 2.355;
  return Math.exp(-0.5 * ((wavelengthUm - filter.centerUm) / sigma) ** 2);
}
