import { describe, it, expect } from 'vitest';
import { composePdf, placeInCell } from '@/lib/pdfLayout';

const base = { paperW: 210, paperH: 297, orientation: 'portrait' as const, layout: 'single' as const, cols: 2, rows: 2, margin: 10, gap: 5, fit: 'contain' as const, exactW: 100, align: 'center' as const };

describe('image → PDF layout', () => {
  it('one image per page, contain, centered without distortion', () => {
    const pages = composePdf({ ...base, images: [{ width: 2000, height: 1000 }] });
    expect(pages).toHaveLength(1);
    const r = pages[0].items[0].rect;
    expect(r.w).toBeCloseTo(190);
    expect(r.h).toBeCloseTo(95);
    expect(r.w / r.h).toBeCloseTo(2);
    expect(r.y).toBeCloseTo((297 - 95) / 2);
  });
  it('auto orientation follows each image', () => {
    const pages = composePdf({ ...base, orientation: 'auto', images: [{ width: 2000, height: 1000 }, { width: 1000, height: 2000 }] });
    expect([pages[0].w, pages[0].h]).toEqual([297, 210]);
    expect([pages[1].w, pages[1].h]).toEqual([210, 297]);
  });
  it('grid paginates', () => {
    const imgs = Array.from({ length: 5 }, () => ({ width: 100, height: 100 }));
    const pages = composePdf({ ...base, layout: 'grid', images: imgs });
    expect(pages.map((p) => p.items.length)).toEqual([4, 1]);
    const [a, b] = pages[0].items;
    expect(b.rect.x - a.rect.x).toBeCloseTo((190 - 5) / 2 + 5);
  });
  it('grid auto orientation follows most images', () => {
    const wide = Array.from({ length: 3 }, () => ({ width: 300, height: 200 }));
    expect(composePdf({ ...base, layout: 'grid', orientation: 'auto', images: wide })[0].w).toBe(297);
    expect(composePdf({ ...base, layout: 'grid', orientation: 'auto', images: [{ width: 100, height: 300 }] })[0].w).toBe(210);
  });
  it('exact size flags overflow', () => {
    const ok = placeInCell({ width: 100, height: 50 }, { x: 0, y: 0, w: 190, h: 277 }, 'exact', 100, 'top');
    expect(ok.rect).toEqual({ x: 45, y: 0, w: 100, h: 50 });
    expect(ok.overflow).toBe(false);
    expect(placeInCell({ width: 100, height: 50 }, { x: 0, y: 0, w: 190, h: 277 }, 'exact', 200, 'top').overflow).toBe(true);
  });
  it('cover crops the source to the cell ratio', () => {
    const p = placeInCell({ width: 1000, height: 1000 }, { x: 0, y: 0, w: 200, h: 100 }, 'cover', 0, 'center');
    expect(p.crop.w).toBeCloseTo(1000);
    expect(p.crop.h).toBeCloseTo(500);
    expect(p.crop.y).toBeCloseTo(250);
  });
});
