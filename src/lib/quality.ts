/**
 * Orientative print-quality guidance. These are reference bands, not absolute
 * rules: perceived quality also depends on the source, the material, the
 * printing technology and the viewing distance.
 */
export type QualityLevel = 'high' | 'good' | 'limited' | 'low';

export function qualityFor(dpi: number): QualityLevel {
  if (dpi >= 300) return 'high';
  if (dpi >= 200) return 'good';
  if (dpi >= 120) return 'limited';
  return 'low';
}

export interface Scenario {
  id: 'close' | 'general' | 'distance';
  minDpi: number;
}

/** Reference minimum resolutions for typical viewing situations. */
export const SCENARIOS: Scenario[] = [
  { id: 'close', minDpi: 300 },
  { id: 'general', minDpi: 150 },
  { id: 'distance', minDpi: 72 },
];

export const DPI_PRESETS = [72, 96, 150, 200, 300, 600];
export const MIN_DPI = 10;
export const MAX_DPI = 2400;
