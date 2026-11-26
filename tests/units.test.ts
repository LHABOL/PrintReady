import { describe, it, expect } from 'vitest';
import { mmToPx, mmToPxExact, convert, parseDecimal, mmToPt, effectiveDpi, toMm } from '@/lib/units';

describe('physical → pixel conversions (spec §28)', () => {
  const cases: [number, number, number, number][] = [
    [4, 7, 472, 827],
    [6, 8.9, 709, 1051],
    [6, 12, 709, 1417],
  ];
  for (const [wcm, hcm, pw, ph] of cases) {
    it(`${wcm}×${hcm} cm @300 DPI = ${pw}×${ph} px`, () => {
      expect(mmToPx(toMm(wcm, 'cm'), 300)).toBe(pw);
      expect(mmToPx(toMm(hcm, 'cm'), 300)).toBe(ph);
    });
  }
  it('exact values before rounding', () => {
    expect(mmToPxExact(40, 300)).toBeCloseTo(472.4409, 3);
    expect(mmToPxExact(89, 300)).toBeCloseTo(1051.1811, 3);
  });
  it('inches and mm', () => {
    expect(convert(2, 'in', 'px', 300)).toBe(600);
    expect(convert(25.4, 'mm', 'px', 150)).toBeCloseTo(150);
    expect(convert(600, 'px', 'cm', 300)).toBeCloseTo(5.08);
    expect(convert(1, 'in', 'cm', 300)).toBeCloseTo(2.54);
  });
  it('PDF points', () => {
    expect(mmToPt(25.4)).toBeCloseTo(72);
    expect(mmToPt(210)).toBeCloseTo(595.2756, 3);
    expect(mmToPt(297)).toBeCloseTo(841.8898, 3);
  });
  it('effective dpi', () => {
    expect(effectiveDpi(3000, 254)).toBeCloseTo(300);
  });
});

describe('parseDecimal', () => {
  it('accepts dot and comma', () => {
    expect(parseDecimal('8.9')).toBe(8.9);
    expect(parseDecimal('8,9')).toBe(8.9);
    expect(parseDecimal('1.234,5')).toBe(1234.5);
    expect(parseDecimal('1,234.5')).toBe(1234.5);
    expect(parseDecimal(' 12 ')).toBe(12);
  });
  it('rejects garbage', () => {
    expect(parseDecimal('')).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal('1.2.3x')).toBeNaN();
  });
});
