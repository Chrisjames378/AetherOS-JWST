export interface ObservationInput {
  targetName: string;
  targetId: string;
  category: string;
  notes: string;
  wavelengthBand?: string;
  snrRatio?: string;
}

export type ObservationInputResult =
  | { ok: true; value: ObservationInput }
  | { ok: false; error: string };

function boundedText(value: unknown, maxLength: number, required = false): string | undefined {
  if (value === undefined || value === null) {
    return required ? '' : undefined;
  }
  if (typeof value !== 'string') return undefined;
  const normalized = value.normalize('NFC').trim();
  if (required && normalized.length === 0) return '';
  if (normalized.length > maxLength) return undefined;
  // Permit ordinary whitespace, but reject control characters that can corrupt logs/UI output.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(normalized)) return undefined;
  return normalized;
}

/** Validate and normalize user-authored observation fields before persistence. */
export function parseObservationInput(input: unknown): ObservationInputResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'A JSON object is required.' };
  }

  const record = input as Record<string, unknown>;
  const allowedKeys = new Set(['targetName', 'targetId', 'category', 'notes', 'wavelengthBand', 'snrRatio']);
  if (Object.keys(record).some((key) => !allowedKeys.has(key))) {
    return { ok: false, error: 'The observation contains unsupported fields.' };
  }
  const targetName = boundedText(record.targetName, 120, true);
  const notes = boundedText(record.notes, 8000, true);
  const targetId = record.targetId === undefined ? 'jwst_target' : boundedText(record.targetId, 160);
  const category = record.category === undefined ? 'astronomy' : boundedText(record.category, 40);
  const wavelengthBand = boundedText(record.wavelengthBand, 80);
  const snrRatio = boundedText(record.snrRatio, 40);

  if (targetName === undefined || targetName === '') {
    return { ok: false, error: 'Target name must be a non-empty string of at most 120 characters.' };
  }
  if (notes === undefined || notes === '') {
    return { ok: false, error: 'Notes must be a non-empty string of at most 8,000 characters.' };
  }
  if (targetId === undefined || targetId === '') {
    return { ok: false, error: 'Target ID must be a string of at most 160 characters.' };
  }
  if (category === undefined || category === '') {
    return { ok: false, error: 'Category must be a string of at most 40 characters.' };
  }
  if (record.wavelengthBand !== undefined && wavelengthBand === undefined) {
    return { ok: false, error: 'Wavelength band must be a string of at most 80 characters.' };
  }
  if (record.snrRatio !== undefined && snrRatio === undefined) {
    return { ok: false, error: 'SNR ratio must be a string of at most 40 characters.' };
  }

  return {
    ok: true,
    value: {
      targetName,
      targetId,
      category,
      notes,
      ...(wavelengthBand !== undefined ? { wavelengthBand } : {}),
      ...(snrRatio !== undefined ? { snrRatio } : {}),
    },
  };
}
