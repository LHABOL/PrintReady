import { describe, it, expect } from 'vitest';
import { computeGrid, sheetStats, computeCutMarks, paginate, type GridInput } from '@/lib/layout';

const base: GridInput = {
  sheetW: 210, sheetH: 297,
  margins: { top: 5, right: 5, bottom: 5, left: 5 },
  labelW: 60, labelH: 89, gapX: 3, gapY: 3, bleed: 0,
  allowRotation: false, center: true,
};

describe('label grid — spec §12 validation example', () => {
  const g = computeGrid(base);
  const s = sheetStats(g, 30, 210, 297);
  it('3 cols × 3 rows = 9 per sheet', () => {
    expect(g.ok).toBe(true);
    expect(g.cols).toBe(3);
    expect(g.rows).toBe(3);
    expect(g.perSheet).toBe(9);
  });
  it('30 labels → 4 sheets, 3 on the last', () => {
    expect(s.sheets).toBe(4);
    expect(s.lastSheetCount).toBe(3);
  });
  it('pagination matches stats', () => {
    const pages = paginate([{ item: 'a', qty: 30 }], g.perSheet);
    expect(pages.length).toBe(4);
    expect(pages.map((p) => p.length)).toEqual([9, 9, 9, 3]);
  });
  it('every slot stays inside the usable area', () => {
    for (const sl of g.slots) {
      expect(sl.bleed.x).toBeGreaterThanOrEqual(5 - 1e-9);
      expect(sl.bleed.y).toBeGreaterThanOrEqual(5 - 1e-9);
      expect(sl.bleed.x + sl.bleed.w).toBeLessThanOrEqual(205 + 1e-9);
      expect(sl.bleed.y + sl.bleed.h).toBeLessThanOrEqual(292 + 1e-9);
    }
  });
  it('slots never overlap and respect gaps', () => {
    const a = g.slots[0].cut, b = g.slots[1].cut, c = g.slots[3].cut;
    expect(b.x - (a.x + a.w)).toBeCloseTo(3);
    expect(c.y - (a.y + a.h)).toBeCloseTo(3);
  });
  it('grid is centered', () => {
    expect(g.gridBox.x).toBeCloseTo((210 - g.gridBox.w) / 2);
  });
});

describe('edge cases', () => {
  it('exact fit counts (no float loss)', () => {
    const g = computeGrid({ ...base, margins: { top: 0, right: 0, bottom: 0, left: 0 }, labelW: 70, labelH: 99, gapX: 0, gapY: 0 });
    expect(g.cols).toBe(3);
    expect(g.rows).toBe(3);
  });
  it('label too large', () => {
    const g = computeGrid({ ...base, labelW: 250 });
    expect(g.ok).toBe(false);
    expect(g.error).toBe('label-too-large');
  });
  it('margins exceed sheet', () => {
    const g = computeGrid({ ...base, margins: { top: 150, right: 5, bottom: 150, left: 5 } });
    expect(g.error).toBe('margins-exceed-sheet');
  });
  it('invalid values', () => {
    expect(computeGrid({ ...base, labelW: 0 }).error).toBe('invalid-values');
    expect(computeGrid({ ...base, gapX: -1 }).error).toBe('invalid-values');
    expect(computeGrid({ ...base, labelH: NaN }).error).toBe('invalid-values');
  });
  it('single label', () => {
    const g = computeGrid(base);
    const s = sheetStats(g, 1, 210, 297);
    expect(s.sheets).toBe(1);
    expect(s.lastSheetCount).toBe(1);
  });
  it('rotation picks the better orientation', () => {
    // 100×40 on A4 with 0 margins: normal 2×7=14; rotated 40×100 → 5×2=10. Keep normal.
    const g = computeGrid({ ...base, margins: { top: 0, right: 0, bottom: 0, left: 0 }, gapX: 0, gapY: 0, labelW: 100, labelH: 40, allowRotation: true });
    expect(g.perSheet).toBe(14);
    expect(g.rotated).toBe(false);
    // 150×50: normal 1×5=5; rotated 50×150 → 4×1=4. 120×60: normal 1×4=4, rotated 60×120 → 3×2=6
    const r = computeGrid({ ...base, margins: { top: 0, right: 0, bottom: 0, left: 0 }, gapX: 0, gapY: 0, labelW: 120, labelH: 60, allowRotation: true });
    expect(r.rotated).toBe(true);
    expect(r.perSheet).toBe(6);
    expect(r.placedW).toBe(60);
  });
  it('bleed enlarges the footprint and gaps are between bleed boxes', () => {
    const g = computeGrid({ ...base, bleed: 2 });
    // footprint 64×93 + gap 3 → cols floor(203/67)=3, rows floor(290/96)=3
    expect(g.perSheet).toBe(9);
    const a = g.slots[0], b = g.slots[1];
    expect(a.cut.x - a.bleed.x).toBeCloseTo(2);
    expect(b.bleed.x - (a.bleed.x + a.bleed.w)).toBeCloseTo(3);
  });
});

describe('cut marks', () => {
  it('lie outside the grid and inside the sheet', () => {
    const g = computeGrid(base);
    const { marks } = computeCutMarks(g, 210, 297);
    expect(marks.length).toBeGreaterThan(0);
    const box = g.gridBox;
    for (const m of marks) {
      for (const [x, y] of [[m.x1, m.y1], [m.x2, m.y2]]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(210);
        expect(y).toBeLessThanOrEqual(297);
        const inside = x > box.x + 1e-6 && x < box.x + box.w - 1e-6 && y > box.y + 1e-6 && y < box.y + box.h - 1e-6;
        expect(inside).toBe(false);
      }
    }
  });
  it('no room → no marks, flagged truncated', () => {
    const g = computeGrid({ ...base, margins: { top: 0, right: 0, bottom: 0, left: 0 }, labelW: 70, labelH: 99, gapX: 0, gapY: 0 });
    const r = computeCutMarks(g, 210, 297);
    expect(r.marks.length).toBe(0);
    expect(r.truncated).toBe(true);
  });
});
