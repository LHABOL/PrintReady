import { describe, it, expect } from 'vitest';
import { computeTrim, clampCrop } from '@/lib/trim';

function canvas(w: number, h: number, fill: [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fill, i * 4);
  const set = (x: number, y: number, c: [number, number, number, number]) => data.set(c, (y * w + x) * 4);
  const rect = (x0: number, y0: number, x1: number, y1: number, c: [number, number, number, number]) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  return { img: { data, width: w, height: h }, set, rect };
}
const ALL = { top: true, right: true, bottom: true, left: true };
const W: [number, number, number, number] = [255, 255, 255, 255];
const K: [number, number, number, number] = [0, 0, 0, 255];
const T: [number, number, number, number] = [0, 0, 0, 0];

describe('border trim', () => {
  it('removes white margins, keeps interior white', () => {
    const c = canvas(20, 10, W);
    c.rect(5, 2, 14, 7, K);
    c.rect(8, 4, 11, 5, W); // white hole inside content
    const r = computeTrim(c.img, { mode: 'white', tolerance: 10, sides: ALL });
    expect(r.crop).toEqual({ top: 2, right: 5, bottom: 2, left: 5 });
  });
  it('removes transparent margins', () => {
    const c = canvas(10, 10, T);
    c.rect(3, 1, 6, 8, [200, 10, 10, 255]);
    const r = computeTrim(c.img, { mode: 'transparent', tolerance: 0, sides: ALL });
    expect(r.crop).toEqual({ top: 1, right: 3, bottom: 1, left: 3 });
  });
  it('keeps semi-transparent pixels as content', () => {
    const c = canvas(10, 10, T);
    c.set(2, 2, [0, 0, 0, 40]);
    c.set(7, 7, [0, 0, 0, 40]);
    const r = computeTrim(c.img, { mode: 'transparent', tolerance: 10, sides: ALL });
    expect(r.crop).toEqual({ top: 2, right: 2, bottom: 2, left: 2 });
  });
  it('preserves a decorative frame', () => {
    const c = canvas(12, 12, W);
    c.rect(1, 1, 10, 10, [30, 90, 60, 255]); // frame
    c.rect(2, 2, 9, 9, W);                   // white inside frame
    c.set(5, 5, K);
    const r = computeTrim(c.img, { mode: 'white', tolerance: 5, sides: ALL });
    expect(r.crop).toEqual({ top: 1, right: 1, bottom: 1, left: 1 });
  });
  it('respects disabled sides', () => {
    const c = canvas(10, 10, W);
    c.rect(4, 4, 5, 5, K);
    const r = computeTrim(c.img, { mode: 'white', tolerance: 5, sides: { top: true, right: false, bottom: false, left: true } });
    expect(r.crop).toEqual({ top: 4, right: 0, bottom: 0, left: 4 });
  });
  it('tolerance absorbs near-white noise', () => {
    const c = canvas(10, 10, W);
    c.set(0, 0, [245, 248, 250, 255]);
    c.rect(4, 4, 5, 5, K);
    expect(computeTrim(c.img, { mode: 'white', tolerance: 2, sides: ALL }).crop.top).toBe(0);
    expect(computeTrim(c.img, { mode: 'white', tolerance: 12, sides: ALL }).crop.top).toBe(4);
  });
  it('auto mode detects corner colour', () => {
    const c = canvas(10, 10, [10, 120, 200, 255]);
    c.rect(2, 3, 6, 6, W);
    const r = computeTrim(c.img, { mode: 'auto', tolerance: 5, sides: ALL });
    expect(r.crop).toEqual({ top: 3, right: 3, bottom: 3, left: 2 });
  });
  it('empty image is reported, not collapsed', () => {
    const c = canvas(5, 5, W);
    const r = computeTrim(c.img, { mode: 'white', tolerance: 5, sides: ALL });
    expect(r.empty).toBe(true);
    expect(r.crop).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
  it('clampCrop keeps at least 1px', () => {
    expect(clampCrop({ top: 50, right: 50, bottom: 50, left: 50 }, 10, 10)).toEqual({ top: 9, right: 0, bottom: 0, left: 9 });
  });
});
