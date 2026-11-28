const HAPTIC_STORAGE_KEY = 'aetheros_haptics_enabled';

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = window.localStorage.getItem(HAPTIC_STORAGE_KEY);
    return stored === null ? true : stored === 'true';
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAPTIC_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage quota or privacy restrictions
  }
}

function triggerVibration(pattern: number | number[]): void {
  if (!isHapticsSupported() || !isHapticsEnabled()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore blocked vibrate calls prior to user gesture
  }
}

export const haptics = {
  /** Subtle single pulse for general touch UI controls */
  tap: () => triggerVibration(12),

  /** Crisp micro-detent for sliders, hex segments, and scrubber ticks */
  detent: () => triggerVibration(8),

  /** Distinct double pulse when selecting or flying to a celestial target */
  selectTarget: () => triggerVibration([14, 24, 18]),

  /** Ascending telemetry confirmation when initiating JWST slewing */
  slewStart: () => triggerVibration([18, 28, 26, 28, 40]),

  /** Locked confirmation pulse when slew or mirror phasing completes */
  slewComplete: () => triggerVibration([32, 22, 16]),

  /** Immersive transition pulse when entering/exiting WebXR */
  xrTransition: () => triggerVibration([20, 30, 35]),
};
