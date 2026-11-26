/**
 * Deterministic rectangular grid layout for label / sticker sheets.
 * All values are millimetres. Origin is the top-left corner of the sheet.
 *
 * Each slot has:
 *   - a cut rectangle   (the final label size, where the cut is made)
 *   - a bleed rectangle (cut rectangle expanded by `bleed` on every side)
 * Gaps are measured between bleed rectangles, so bleed never overlaps a
 * neighbouring label.
 */

export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface GridInput {
  sheetW: number;
  sheetH: number;
  margins: Margins;
  labelW: number;
  labelH: number;
  gapX: number;
  gapY: number;
  bleed: number;
  allowRotation: boolean;
  /** Center the grid inside the usable area (otherwise top-left aligned). */
  center: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Slot {
  index: number;
  col: number;
  row: number;
  cut: Rect;
  bleed: Rect;
}

export interface CutMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type GridError =
  | 'invalid-values'
  | 'margins-exceed-sheet'
  | 'label-too-large';

export interface GridResult {
  ok: boolean;
  error?: GridError;
  cols: number;
  rows: number;
  perSheet: number;
  /** True when labels are placed rotated 90° relative to the input. */
  rotated: boolean;
  /** Placed label size (after rotation), cut size. */
  placedW: number;
  placedH: number;
  slots: Slot[];
  usable: Rect;
  /** Bounding box of all bleed rectangles. */
  gridBox: Rect;
}

const EPS = 1e-6;

function fitCount(available: number, item: number, gap: number): number {
  if (item <= 0) return 0;
  return Math.max(0, Math.floor((available + gap + EPS) / (item + gap)));
}

function isPositive(n: number) {
  return Number.isFinite(n) && n > 0;
}
function isNonNegative(n: number) {
  return Number.isFinite(n) && n >= 0;
}

export function computeGrid(input: GridInput): GridResult {
  const { sheetW, sheetH, margins, labelW, labelH, gapX, gapY, bleed } = input;
  const empty: GridResult = {
    ok: false,
    cols: 0,
    rows: 0,
    perSheet: 0,
    rotated: false,
    placedW: labelW,
    placedH: labelH,
    slots: [],
    usable: { x: 0, y: 0, w: 0, h: 0 },
    gridBox: { x: 0, y: 0, w: 0, h: 0 },
  };

  if (
    ![sheetW, sheetH, labelW, labelH].every(isPositive) ||
    ![margins.top, margins.right, margins.bottom, margins.left, gapX, gapY, bleed].every(isNonNegative)
  ) {
    return { ...empty, error: 'invalid-values' };
  }

  const usable: Rect = {
    x: margins.left,
    y: margins.top,
    w: sheetW - margins.left - margins.right,
    h: sheetH - margins.top - margins.bottom,
  };
  if (usable.w <= 0 || usable.h <= 0) {
    return { ...empty, usable, error: 'margins-exceed-sheet' };
  }

  const variant = (w: number, h: number) => {
    const fw = w + 2 * bleed;
    const fh = h + 2 * bleed;
    const cols = fitCount(usable.w, fw, gapX);
    const rows = fitCount(usable.h, fh, gapY);
    return { w, h, fw, fh, cols, rows, n: cols * rows };
  };

  const normal = variant(labelW, labelH);
  const turned = input.allowRotation && labelW !== labelH ? variant(labelH, labelW) : null;
  const best = turned && turned.n > normal.n ? turned : normal;
  const rotated = best === turned;

  if (best.n === 0) {
    return { ...empty, usable, error: 'label-too-large' };
  }

  const gridW = best.cols * best.fw + (best.cols - 1) * gapX;
  const gridH = best.rows * best.fh + (best.rows - 1) * gapY;
  const ox = usable.x + (input.center ? (usable.w - gridW) / 2 : 0);
  const oy = usable.y + (input.center ? (usable.h - gridH) / 2 : 0);

  const slots: Slot[] = [];
  for (let row = 0; row < best.rows; row++) {
    for (let col = 0; col < best.cols; col++) {
      const bx = ox + col * (best.fw + gapX);
      const by = oy + row * (best.fh + gapY);
      slots.push({
        index: slots.length,
        col,
        row,
        bleed: { x: bx, y: by, w: best.fw, h: best.fh },
        cut: { x: bx + bleed, y: by + bleed, w: best.w, h: best.h },
      });
    }
  }

  return {
    ok: true,
    cols: best.cols,
    rows: best.rows,
    perSheet: best.n,
    rotated,
    placedW: best.w,
    placedH: best.h,
    slots,
    usable,
    gridBox: { x: ox, y: oy, w: gridW, h: gridH },
  };
}

export interface SheetStats {
  perSheet: number;
  sheets: number;
  total: number;
  lastSheetCount: number;
  /** Area covered by labels (cut size) on a full sheet, mm². */
  usedArea: number;
  sheetArea: number;
  /** usedArea / sheetArea, 0..1 */
  utilization: number;
}

export function sheetStats(grid: GridResult, total: number, sheetW: number, sheetH: number): SheetStats {
  const perSheet = grid.perSheet;
  const sheets = perSheet > 0 && total > 0 ? Math.ceil(total / perSheet) : 0;
  const lastSheetCount = sheets === 0 ? 0 : total - (sheets - 1) * perSheet;
  const sheetArea = sheetW * sheetH;
  const usedArea = perSheet * grid.placedW * grid.placedH;
  return {
    perSheet,
    sheets,
    total,
    lastSheetCount,
    usedArea,
    sheetArea,
    utilization: sheetArea > 0 ? usedArea / sheetArea : 0,
  };
}

/**
 * Crop marks are drawn only in the outer margins, aligned with every cut line
 * of the grid. This guarantees they never cross a neighbouring design.
 * `offset` separates the mark from the bleed edge; `length` is the maximum
 * mark length. Marks are clamped to stay inside the sheet with a 1 mm guard.
 */
export function computeCutMarks(
  grid: GridResult,
  sheetW: number,
  sheetH: number,
  offset = 1.5,
  length = 5,
): { marks: CutMark[]; truncated: boolean } {
  if (!grid.ok) return { marks: [], truncated: false };
  const GUARD = 1;
  const box = grid.gridBox;
  const xs = new Set<number>();
  const ys = new Set<number>();
  for (const s of grid.slots) {
    xs.add(round6(s.cut.x));
    xs.add(round6(s.cut.x + s.cut.w));
    ys.add(round6(s.cut.y));
    ys.add(round6(s.cut.y + s.cut.h));
  }
  const marks: CutMark[] = [];
  let truncated = false;
  const top = box.y - offset;
  const bottom = box.y + box.h + offset;
  const left = box.x - offset;
  const right = box.x + box.w + offset;

  const lenTop = Math.min(length, top - GUARD);
  const lenBottom = Math.min(length, sheetH - GUARD - bottom);
  const lenLeft = Math.min(length, left - GUARD);
  const lenRight = Math.min(length, sheetW - GUARD - right);
  if ([lenTop, lenBottom, lenLeft, lenRight].some((l) => l < length)) truncated = true;

  for (const x of xs) {
    if (lenTop >= 1) marks.push({ x1: x, y1: top, x2: x, y2: top - lenTop });
    if (lenBottom >= 1) marks.push({ x1: x, y1: bottom, x2: x, y2: bottom + lenBottom });
  }
  for (const y of ys) {
    if (lenLeft >= 1) marks.push({ x1: left, y1: y, x2: left - lenLeft, y2: y });
    if (lenRight >= 1) marks.push({ x1: right, y1: y, x2: right + lenRight, y2: y });
  }
  return { marks, truncated };
}

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

/** Expand a list of designs with quantities into the per-page slot assignment. */
export function paginate<T>(items: { item: T; qty: number }[], perSheet: number): T[][] {
  const flat: T[] = [];
  for (const { item, qty } of items) for (let i = 0; i < qty; i++) flat.push(item);
  const pages: T[][] = [];
  if (perSheet <= 0) return pages;
  for (let i = 0; i < flat.length; i += perSheet) pages.push(flat.slice(i, i + perSheet));
  return pages;
}
