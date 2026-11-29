export interface FitsSkyCoordinate {
  raDeg: number;
  decDeg: number;
  projection: 'TAN';
}

/**
 * Convert FITS one-based pixel coordinates to ICRS-like RA/Dec for the
 * common RA---TAN / DEC--TAN WCS form. Returns null for unsupported or
 * incomplete WCS metadata rather than guessing a coordinate solution.
 */
export function fitsTanPixelToWorld(
  xPixel: number,
  yPixel: number,
  wcs: Record<string, string | number | boolean>,
): FitsSkyCoordinate | null {
  const ctype1 = wcs.CTYPE1;
  const ctype2 = wcs.CTYPE2;
  if (typeof ctype1 !== 'string' || typeof ctype2 !== 'string' ||
      !ctype1.toUpperCase().startsWith('RA---TAN') ||
      !ctype2.toUpperCase().startsWith('DEC--TAN')) return null;

  const numeric = (key: string): number | null => {
    const value = wcs[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  };
  const crpix1 = numeric('CRPIX1');
  const crpix2 = numeric('CRPIX2');
  const crval1 = numeric('CRVAL1');
  const crval2 = numeric('CRVAL2');
  if ([crpix1, crpix2, crval1, crval2].some((value) => value === null) ||
      crval2! < -90 || crval2! > 90) return null;

  let cd11 = numeric('CD1_1');
  let cd12 = numeric('CD1_2');
  let cd21 = numeric('CD2_1');
  let cd22 = numeric('CD2_2');

  if (cd11 === null && cd12 === null && cd21 === null && cd22 === null) {
    const cdelt1 = numeric('CDELT1');
    const cdelt2 = numeric('CDELT2');
    if (cdelt1 === null || cdelt2 === null) return null;
    const pc11 = numeric('PC1_1') ?? 1;
    const pc12 = numeric('PC1_2') ?? 0;
    const pc21 = numeric('PC2_1') ?? 0;
    const pc22 = numeric('PC2_2') ?? 1;
    cd11 = cdelt1 * pc11;
    cd12 = cdelt1 * pc12;
    cd21 = cdelt2 * pc21;
    cd22 = cdelt2 * pc22;
  } else if ([cd11, cd12, cd21, cd22].some((value) => value === null)) {
    return null;
  }

  const determinant = cd11! * cd22! - cd12! * cd21!;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-20) return null;

  const dx = xPixel - crpix1!;
  const dy = yPixel - crpix2!;
  const xi = (cd11! * dx + cd12! * dy) * Math.PI / 180;
  const eta = (cd21! * dx + cd22! * dy) * Math.PI / 180;
  const ra0 = crval1! * Math.PI / 180;
  const dec0 = crval2! * Math.PI / 180;
  const denominator = Math.cos(dec0) - eta * Math.sin(dec0);
  const ra = ra0 + Math.atan2(xi, denominator);
  const dec = Math.atan2(
    Math.sin(dec0) + eta * Math.cos(dec0),
    Math.sqrt(denominator * denominator + xi * xi),
  );
  const raDeg = ((ra * 180 / Math.PI) % 360 + 360) % 360;
  const decDeg = dec * 180 / Math.PI;
  if (!Number.isFinite(raDeg) || !Number.isFinite(decDeg) || decDeg < -90 || decDeg > 90) return null;
  return { raDeg, decDeg, projection: 'TAN' };
}
