/**
 * Physical unit conversions. All internal geometry is expressed in millimetres
 * (floating point). Conversion to pixels happens only at raster time, and to
 * PDF points only at PDF export time.
 *
 *   px  = mm / 25.4 × dpi
 *   mm  = px / dpi × 25.4
 *   pt  = mm / 25.4 × 72     (1 in = 72 PDF points)
 */

export type Unit = 'mm' | 'cm' | 'in' | 'px';
export type PhysicalUnit = Exclude<Unit, 'px'>;

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;

const MM_PER_UNIT: Record<PhysicalUnit, number> = { mm: 1, cm: 10, in: MM_PER_INCH };

export function toMm(value: number, unit: PhysicalUnit): number {
  return value * MM_PER_UNIT[unit];
}

export function fromMm(mm: number, unit: PhysicalUnit): number {
  return mm / MM_PER_UNIT[unit];
}

/** Exact (unrounded) pixel count for a physical length at a given resolution. */
export function mmToPxExact(mm: number, dpi: number): number {
  return (mm / MM_PER_INCH) * dpi;
}

/** Integer pixel count. Rounds to nearest, never below 1. */
export function mmToPx(mm: number, dpi: number): number {
  return Math.max(1, Math.round(mmToPxExact(mm, dpi)));
}

export function pxToMm(px: number, dpi: number): number {
  return (px / dpi) * MM_PER_INCH;
}

export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * PT_PER_INCH;
}

/** Convert a length in any unit to any other. Pixel conversions need a dpi. */
export function convert(value: number, from: Unit, to: Unit, dpi: number): number {
  if (from === to) return value;
  const mm = from === 'px' ? pxToMm(value, dpi) : toMm(value, from);
  return to === 'px' ? mmToPxExact(mm, dpi) : fromMm(mm, to);
}

/** Effective print resolution when `px` pixels are printed across `mm` millimetres. */
export function effectiveDpi(px: number, mm: number): number {
  return px / (mm / MM_PER_INCH);
}

/** Decimal places that make sense when displaying a unit. */
export function unitPrecision(unit: Unit): number {
  switch (unit) {
    case 'px':
      return 0;
    case 'mm':
      return 1;
    case 'cm':
      return 2;
    case 'in':
      return 3;
  }
}

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/**
 * Parse a user-typed decimal. Accepts both "," and "." as decimal separator
 * (users in es-MX/en-US use ".", es-ES uses ","). Returns NaN for invalid input.
 */
export function parseDecimal(input: string): number {
  const s = input.trim().replace(/\s/g, '');
  if (s === '') return NaN;
  // If both separators appear, the last one is the decimal separator.
  let normalized = s;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) normalized = s.replace(/\./g, '').replace(',', '.');
    else normalized = s.replace(/,/g, '');
  } else if (lastComma > -1) {
    normalized = s.replace(',', '.');
  }
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(normalized)) return NaN;
  return Number(normalized);
}
