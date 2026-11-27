/** Page composition for the image → PDF tool. Pure, millimetres, origin top-left. */
import { orient, type Orientation } from './paper';
import type { Rect } from './layout';

export type PdfFit = 'contain' | 'cover' | 'exact';
export type VAlign = 'center' | 'top' | 'bottom';

export interface PdfLayoutInput {
  images: { width: number; height: number }[];
  paperW: number;
  paperH: number;
  orientation: Orientation | 'auto';
  layout: 'single' | 'grid';
  cols: number;
  rows: number;
  margin: number;
  gap: number;
  fit: PdfFit;
  /** Width in mm for 'exact' fit. Height follows the image ratio. */
  exactW: number;
  align: VAlign;
}

export interface PlacedImage {
  index: number;
  /** Where the (possibly cropped) image is drawn. */
  rect: Rect;
  /** Source crop in pixels (cover mode), otherwise the full image. */
  crop: { x: number; y: number; w: number; h: number };
  overflow: boolean;
}

export interface PdfLayoutPage {
  w: number;
  h: number;
  items: PlacedImage[];
}

export function placeInCell(img: { width: number; height: number }, cell: Rect, fit: PdfFit, exactW: number, align: VAlign): PlacedImage {
  const full = { x: 0, y: 0, w: img.width, h: img.height };
  const vy = (h: number) => (align === 'top' ? cell.y : align === 'bottom' ? cell.y + cell.h - h : cell.y + (cell.h - h) / 2);
  if (fit === 'cover') {
    const s = Math.max(cell.w / img.width, cell.h / img.height);
    const cw = cell.w / s;
    const ch = cell.h / s;
    return { index: -1, rect: { ...cell }, crop: { x: (img.width - cw) / 2, y: (img.height - ch) / 2, w: cw, h: ch }, overflow: false };
  }
  let w: number, h: number;
  if (fit === 'exact') {
    w = exactW;
    h = (exactW * img.height) / img.width;
  } else {
    const s = Math.min(cell.w / img.width, cell.h / img.height);
    w = img.width * s;
    h = img.height * s;
  }
  const overflow = w > cell.w + 1e-6 || h > cell.h + 1e-6;
  return { index: -1, rect: { x: cell.x + (cell.w - w) / 2, y: vy(h), w, h }, crop: full, overflow };
}

export function composePdf(i: PdfLayoutInput): PdfLayoutPage[] {
  const pages: PdfLayoutPage[] = [];
  if (i.layout === 'single') {
    i.images.forEach((img, idx) => {
      const o: Orientation = i.orientation === 'auto' ? (img.width > img.height ? 'landscape' : 'portrait') : i.orientation;
      const s = orient(i.paperW, i.paperH, o);
      const cell = { x: i.margin, y: i.margin, w: s.w - 2 * i.margin, h: s.h - 2 * i.margin };
      pages.push({ w: s.w, h: s.h, items: cell.w > 0 && cell.h > 0 ? [{ ...placeInCell(img, cell, i.fit, i.exactW, i.align), index: idx }] : [] });
    });
    return pages;
  }
  // Automatic orientation in grid mode follows the majority of the images.
  const landscape = i.images.filter((im) => im.width > im.height).length;
  const o: Orientation = i.orientation === 'auto' ? (landscape > i.images.length / 2 ? 'landscape' : 'portrait') : i.orientation;
  const s = orient(i.paperW, i.paperH, o);
  const cols = Math.max(1, Math.floor(i.cols));
  const rows = Math.max(1, Math.floor(i.rows));
  const cw = (s.w - 2 * i.margin - (cols - 1) * i.gap) / cols;
  const ch = (s.h - 2 * i.margin - (rows - 1) * i.gap) / rows;
  const per = cols * rows;
  for (let p = 0; p * per < i.images.length; p++) {
    const items: PlacedImage[] = [];
    for (let k = 0; k < per; k++) {
      const idx = p * per + k;
      if (idx >= i.images.length) break;
      const cell = { x: i.margin + (k % cols) * (cw + i.gap), y: i.margin + Math.floor(k / cols) * (ch + i.gap), w: cw, h: ch };
      if (cw > 0 && ch > 0) items.push({ ...placeInCell(i.images[idx], cell, i.fit, i.exactW, i.align), index: idx });
    }
    pages.push({ w: s.w, h: s.h, items });
  }
  return pages;
}
